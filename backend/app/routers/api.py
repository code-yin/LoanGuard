from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.agent import memory
from app.agent.orchestrator import run_precheck
from app.agent.qa import answer_question, export_report_markdown
from app.agent.samples import get_product_info, list_samples, load_sample, read_upload_bytes
from app.agent.tools import TOOL_CATALOG
from app.config import Settings, get_settings
from app.models.schemas import (
    LegalDoc,
    ParsedUpload,
    PrecheckReport,
    PrecheckRequest,
    PrecheckResponse,
    ProductInfo,
    QARequest,
    QAResponse,
    SampleCaseDetail,
    SampleCaseInfo,
    ToolSpec,
    UploadedFile,
)

router = APIRouter()


def _settings() -> Settings:
    return get_settings()


@router.get("/health")
def health():
    return {"status": "ok", "service": "LoanGuard"}


@router.get("/product", response_model=ProductInfo)
def product():
    return get_product_info(_settings())


@router.get("/agent/tools", response_model=list[ToolSpec])
def agent_tools():
    return TOOL_CATALOG


@router.get("/samples", response_model=list[SampleCaseInfo])
def samples():
    return list_samples(_settings())


@router.get("/samples/{case_id}", response_model=SampleCaseDetail)
def sample_detail(case_id: str):
    try:
        return load_sample(case_id, _settings())
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/cases/{case_id}/history", response_model=list[PrecheckReport])
def case_history(case_id: str):
    return memory.history(case_id)


@router.post("/precheck", response_model=PrecheckResponse)
def precheck(payload: PrecheckRequest):
    try:
        return run_precheck(payload, _settings())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/files/parse", response_model=ParsedUpload)
async def parse_files(files: list[UploadFile] = File(...)):
    uploaded: list[UploadedFile] = []
    notes: list[str] = []
    for f in files:
        raw = await f.read()
        filename = f.filename or "upload.txt"
        try:
            content = read_upload_bytes(filename, raw)
            uploaded.append(UploadedFile(filename=filename, content=content))
        except ValueError as exc:
            notes.append(f"{filename}：{exc}")
            uploaded.append(UploadedFile(filename=filename, content=""))
    return ParsedUpload(files=uploaded, notes=notes)


@router.post("/precheck/upload", response_model=PrecheckResponse)
async def precheck_upload(
    files: list[UploadFile] = File(...),
    case_id: str | None = None,
):
    uploaded: list[UploadedFile] = []
    for f in files:
        raw = await f.read()
        try:
            content = read_upload_bytes(f.filename or "upload.txt", raw)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        uploaded.append(UploadedFile(filename=f.filename or "upload.txt", content=content))

    try:
        return run_precheck(
            PrecheckRequest(files=uploaded, case_id=case_id),
            _settings(),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/qa", response_model=QAResponse)
def qa(payload: QARequest):
    return answer_question(payload.question, _settings())


@router.post("/report/markdown")
def report_markdown(payload: PrecheckResponse):
    md = export_report_markdown(payload.report.model_dump())
    return {"markdown": md}


@router.get("/legal/{doc_id}", response_model=LegalDoc)
def legal_doc(doc_id: str):
    if doc_id not in {"privacy", "terms"}:
        raise HTTPException(status_code=404, detail="未知法律文档")
    root = _settings().data_dir.parent
    path = root / "docs" / "legal" / f"{doc_id}.md"
    if not path.exists():
        raise HTTPException(status_code=404, detail="文档不存在")
    title = "隐私政策" if doc_id == "privacy" else "用户协议"
    return LegalDoc(id=doc_id, title=title, markdown=path.read_text(encoding="utf-8"))
