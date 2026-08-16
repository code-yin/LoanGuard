from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

from app.config import Settings
from app.engine.matcher import REQUIRED_MATERIALS, extract_facts, match_documents
from app.engine.risk import check_missing, check_risks, compute_score
from app.models.schemas import KnowledgeHit, ToolCallRecord, ToolSpec, UploadedFile

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff"}

TOOL_CATALOG: list[ToolSpec] = [
    ToolSpec(
        name="parse_documents",
        title="解析材料文本",
        description="合并上传文件。支持 txt/md 与 PDF 文字层；图片走 OCR 占位并记入异常，不参与判定。",
        input_schema="files[]: {filename, content}",
        output_schema="{text, file_count, parsed_count, chars, notes[]}",
    ),
    ToolSpec(
        name="match_materials",
        title="识别材料类型",
        description="对照 M01–M07 关键词阈值，判断已提供/缺失的材料类别。",
        input_schema="{text}",
        output_schema="{found, found_ids[], missing_ids[]}",
    ),
    ToolSpec(
        name="extract_fields",
        title="抽取经营字段",
        description="从材料文本抽取企业名、法人、日期、流水、用途等字段，供画像与规则使用。",
        input_schema="{text}",
        output_schema="ExtractedFacts",
    ),
    ToolSpec(
        name="run_risk_rules",
        title="执行风险规则",
        description="硬匹配缺失项与 R-01–R-09，计算完整性得分。模型不得改写本工具结论。",
        input_schema="{text, found, facts, demo_today}",
        output_schema="{missing[], risks[], score, high_risk_ids[]}",
    ),
    ToolSpec(
        name="retrieve_product_rules",
        title="检索产品说明书",
        description="按章节切块检索模拟产品说明书，返回带章节号的原文片段。",
        input_schema="{query, top_k}",
        output_schema="KnowledgeHit[]",
    ),
    ToolSpec(
        name="ocr_image",
        title="图片 OCR（占位）",
        description="检测到图片材料时记录异常。当前演示未启用 OCR 引擎，需改用文本或 PDF 文字层。",
        input_schema="{filename}",
        output_schema="{skipped: true, reason}",
    ),
    ToolSpec(
        name="explain_findings",
        title="解释生成（可选模型）",
        description="仅润色补件建议与高风险解释用语。不得增删缺失项、风险 ID 或改分数。无 Key 时跳过。",
        input_schema="{missing[], risks[], explains[]}",
        output_schema="{rewritten suggestions} | skipped",
    ),
]


class ToolTracer:
    def __init__(self) -> None:
        self.calls: list[ToolCallRecord] = []

    def call(
        self,
        name: str,
        title: str,
        input_summary: str,
        fn: Callable[[], Any],
        summarize: Callable[[Any], str],
        warn_if: Callable[[Any], bool] | None = None,
    ) -> Any:
        started = time.perf_counter()
        try:
            result = fn()
            elapsed = int((time.perf_counter() - started) * 1000)
            status = "warn" if warn_if and warn_if(result) else "ok"
            self.calls.append(
                ToolCallRecord(
                    name=name,
                    title=title,
                    input_summary=input_summary,
                    output_summary=summarize(result),
                    status=status,
                    elapsed_ms=elapsed,
                )
            )
            return result
        except Exception as exc:  # noqa: BLE001
            elapsed = int((time.perf_counter() - started) * 1000)
            self.calls.append(
                ToolCallRecord(
                    name=name,
                    title=title,
                    input_summary=input_summary,
                    output_summary=str(exc),
                    status="error",
                    elapsed_ms=elapsed,
                )
            )
            raise


def _is_image(filename: str) -> bool:
    name = filename.lower()
    return any(name.endswith(ext) for ext in IMAGE_EXTS)


def parse_documents(files: list[UploadedFile]) -> dict[str, Any]:
    notes: list[str] = []
    chunks: list[str] = []
    parsed = 0
    image_names: list[str] = []

    for f in files:
        if _is_image(f.filename):
            image_names.append(f.filename)
            notes.append(f"{f.filename}：图片材料，OCR 未启用，已跳过")
            continue
        text = (f.content or "").strip()
        if not text:
            notes.append(f"{f.filename}：内容为空，已跳过")
            continue
        chunks.append(f"===== FILE: {f.filename} =====\n{text}")
        parsed += 1

    combined = "\n\n".join(chunks)
    if not combined.strip():
        raise ValueError(
            "未解析到可用文本。请上传 txt / md，或带文字层的 PDF。"
            "当前演示未对扫描件/图片启用 OCR。"
        )
    return {
        "text": combined,
        "file_count": len(files),
        "parsed_count": parsed,
        "chars": len(combined),
        "notes": notes,
        "image_names": image_names,
    }


def ocr_image_placeholder(filenames: list[str]) -> dict[str, Any]:
    return {
        "skipped": True,
        "reason": "演示环境未启用 OCR 引擎，图片不参与预审判定。请改用 txt/md 或 PDF 文字层。",
        "filenames": filenames,
    }


def match_materials_tool(text: str) -> dict[str, Any]:
    found = match_documents(text)
    found_ids = [mid for mid, ok in found.items() if ok]
    missing_ids = [mid for mid, ok in found.items() if not ok]
    return {
        "found": found,
        "found_ids": found_ids,
        "missing_ids": missing_ids,
        "total": len(REQUIRED_MATERIALS),
    }


def extract_fields_tool(text: str):
    return extract_facts(text)


def run_risk_rules_tool(text: str, found: dict[str, bool], facts, demo_today) -> dict[str, Any]:
    missing = check_missing(found)
    risks = check_risks(text, found, facts, demo_today)
    high_ids = [r.rule_id for r in risks if r.level == "高"]
    score = compute_score(len(missing), len(high_ids))
    return {
        "missing": missing,
        "risks": risks,
        "score": score,
        "high_risk_ids": high_ids,
    }


def retrieve_product_rules_tool(
    query: str,
    settings: Settings,
    top_k: int = 4,
) -> list[KnowledgeHit]:
    from app.agent.knowledge import retrieve

    return retrieve(query, settings, top_k=top_k)
