from __future__ import annotations

import json
from pathlib import Path

from app.config import Settings
from app.engine.matcher import REQUIRED_MATERIALS
from app.models.schemas import (
    MaterialMeta,
    ProductInfo,
    SampleCaseDetail,
    SampleCaseInfo,
    UploadedFile,
)

CASE_META = {
    "case_missing": {
        "name": "缺件案",
        "product_name": "小微企业经营贷（缺件演示）",
        "description": "缺流水、纳税/财报、场所证明——演示补件闭环的最佳起点",
    },
    "case_risk": {
        "name": "风险案",
        "product_name": "小微企业经营贷（风险演示）",
        "description": "材料看似齐全，但执照企业名与流水户名不一致（触发 R-03）",
    },
    "case_pass": {
        "name": "齐全案",
        "product_name": "小微企业经营贷（齐全演示）",
        "description": "七项材料基本齐全、主体一致，适合作为补件后复检对照",
    },
}


def list_samples(settings: Settings) -> list[SampleCaseInfo]:
    samples_dir = settings.data_dir / "samples"
    result: list[SampleCaseInfo] = []
    for case_id, meta in CASE_META.items():
        case_dir = samples_dir / case_id
        files = list(case_dir.glob("*.txt")) if case_dir.exists() else []
        expected = {}
        expected_path = case_dir / "expected.json"
        if expected_path.exists():
            expected = json.loads(expected_path.read_text(encoding="utf-8"))
        result.append(
            SampleCaseInfo(
                id=case_id,
                name=meta["name"],
                product_name=meta["product_name"],
                description=meta["description"],
                file_count=len(files),
                expected=expected,
            )
        )
    return result


def load_sample(case_id: str, settings: Settings) -> SampleCaseDetail:
    if case_id not in CASE_META:
        raise ValueError(f"未知样例：{case_id}")
    case_dir = settings.data_dir / "samples" / case_id
    if not case_dir.exists():
        raise FileNotFoundError(f"样例目录不存在：{case_dir}")

    files: list[UploadedFile] = []
    for path in sorted(case_dir.glob("*.txt")):
        files.append(
            UploadedFile(filename=path.name, content=path.read_text(encoding="utf-8"))
        )

    expected = {}
    expected_path = case_dir / "expected.json"
    if expected_path.exists():
        expected = json.loads(expected_path.read_text(encoding="utf-8"))

    meta = CASE_META[case_id]
    return SampleCaseDetail(
        id=case_id,
        name=meta["name"],
        product_name=meta["product_name"],
        description=meta["description"],
        files=files,
        expected=expected,
    )


def get_product_info(settings: Settings) -> ProductInfo:
    rule_path = settings.data_dir / "rules" / "product_sme_loan.md"
    rule_doc = rule_path.read_text(encoding="utf-8") if rule_path.exists() else ""
    materials = [
        MaterialMeta(
            id=mid,
            name=meta["name"],
            requirement=meta["requirement"],
            how_to_fix=meta["how_to_fix"],
        )
        for mid, meta in REQUIRED_MATERIALS.items()
    ]
    return ProductInfo(
        id="sme_loan_v1",
        name="小微企业经营贷（模拟）",
        version="V1.0",
        materials=materials,
        rule_doc=rule_doc,
    )


def read_upload_bytes(filename: str, data: bytes) -> str:
    name = filename.lower()
    if any(name.endswith(ext) for ext in (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff")):
        raise ValueError("图片材料当前未启用 OCR，请改用 txt/md 或带文字层的 PDF")
    if name.endswith(".pdf"):
        try:
            from pypdf import PdfReader
            from io import BytesIO

            reader = PdfReader(BytesIO(data))
            pages = []
            for page in reader.pages:
                pages.append(page.extract_text() or "")
            text = "\n".join(pages).strip()
            if not text:
                raise ValueError("PDF 未能提取到文本，请改用 txt/md 或粘贴文本")
            return text
        except Exception as exc:  # noqa: BLE001
            raise ValueError(f"PDF 解析失败：{exc}") from exc
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        return data.decode("gbk", errors="ignore")
