from __future__ import annotations

import uuid

from app.agent import memory
from app.agent.llm import describe_model, rewrite_explanations
from app.agent.tools import (
    ToolTracer,
    extract_fields_tool,
    match_materials_tool,
    ocr_image_placeholder,
    parse_documents,
    retrieve_product_rules_tool,
    run_risk_rules_tool,
)
from app.config import Settings
from app.engine.compare import compare_reports
from app.engine.compliance import (
    DISCLAIMER,
    build_high_risk_explains,
    build_next_actions,
    sanitize_text,
)
from app.engine.matcher import REQUIRED_MATERIALS
from app.engine.profile import build_profile
from app.models.schemas import (
    AgentStep,
    ChecklistItem,
    HighRiskExplain,
    PrecheckReport,
    PrecheckRequest,
    PrecheckResponse,
)


def run_precheck(req: PrecheckRequest, settings: Settings) -> PrecheckResponse:
    tracer = ToolTracer()
    exceptions: list[str] = []
    steps: list[AgentStep] = [
        AgentStep(id="s1", title="解析材料文本", status="running", tool_name="parse_documents"),
        AgentStep(id="s2", title="识别已提供材料类型", status="pending", tool_name="match_materials"),
        AgentStep(id="s3", title="对照必备清单硬匹配", status="pending", tool_name="run_risk_rules"),
        AgentStep(id="s4", title="执行风险规则", status="pending", tool_name="run_risk_rules"),
        AgentStep(id="s5", title="检索规则并生成解释", status="pending", tool_name="retrieve_product_rules"),
        AgentStep(id="s6", title="标记是否需人工复核", status="pending"),
    ]

    if not req.files:
        raise ValueError("未收到任何材料，请上传文件或加载演示样例")

    parsed = tracer.call(
        "parse_documents",
        "解析材料文本",
        f"{len(req.files)} 个文件：{', '.join(f.filename for f in req.files)}",
        lambda: parse_documents(req.files),
        lambda r: f"解析 {r['parsed_count']}/{r['file_count']} 个文件，{r['chars']} 字符"
        + (f"；备注 {len(r['notes'])} 条" if r["notes"] else ""),
        warn_if=lambda r: bool(r.get("notes")),
    )
    exceptions.extend(parsed["notes"])
    if parsed["image_names"]:
        tracer.call(
            "ocr_image",
            "图片 OCR（占位）",
            ", ".join(parsed["image_names"]),
            lambda: ocr_image_placeholder(parsed["image_names"]),
            lambda r: r["reason"],
            warn_if=lambda _r: True,
        )

    steps[0].status = "warn" if parsed["notes"] else "done"
    steps[0].detail = f"已解析 {parsed['parsed_count']}/{parsed['file_count']} 个文件，共 {parsed['chars']} 字符"
    if parsed["notes"]:
        steps[0].detail += "。" + "；".join(parsed["notes"])

    text = parsed["text"]
    steps[1].status = "running"

    matched = tracer.call(
        "match_materials",
        "识别材料类型",
        f"对照 {len(REQUIRED_MATERIALS)} 类必备材料",
        lambda: match_materials_tool(text),
        lambda r: f"识别到 {len(r['found_ids'])}/{r['total']}：{', '.join(r['found_ids']) or '无'}",
        warn_if=lambda r: bool(r["missing_ids"]),
    )
    found = matched["found"]
    found_ids = matched["found_ids"]
    steps[1].status = "warn" if matched["missing_ids"] else "done"
    steps[1].detail = f"识别到 {len(found_ids)}/{len(REQUIRED_MATERIALS)} 类材料：{', '.join(found_ids) or '无'}"

    facts = tracer.call(
        "extract_fields",
        "抽取经营字段",
        "企业名/法人/流水/用途等关键字段",
        lambda: extract_fields_tool(text),
        lambda f: f"企业={f.company_name or '未提供'}；流水户名={f.account_name or '未提供'}；用途={f.purpose or '未提供'}",
        warn_if=lambda f: not f.company_name,
    )
    steps[2].status = "running"

    ruled = tracer.call(
        "run_risk_rules",
        "执行风险规则",
        "缺失检查 + R-01–R-09 + 完整性得分",
        lambda: run_risk_rules_tool(text, found, facts, settings.demo_today),
        lambda r: f"缺失 {len(r['missing'])} 项，触发 {len(r['risks'])} 条规则，得分 {r['score']}",
        warn_if=lambda r: bool(r["missing"] or r["risks"]),
    )
    missing = ruled["missing"]
    risks = ruled["risks"]
    for r in risks:
        r.description = sanitize_text(r.description)
        r.suggestion = sanitize_text(r.suggestion)

    checklist = [
        ChecklistItem(
            material_id=mid,
            name=meta["name"],
            found=found.get(mid, False),
            note="已识别" if found.get(mid) else "缺失",
        )
        for mid, meta in REQUIRED_MATERIALS.items()
    ]
    steps[2].status = "warn" if missing else "done"
    steps[2].detail = f"缺失 {len(missing)} 项"
    high_risks = [r for r in risks if r.level == "高"]
    if high_risks:
        steps[3].status = "error"
    elif risks:
        steps[3].status = "warn"
    else:
        steps[3].status = "done"
    steps[3].detail = f"触发 {len(risks)} 条规则，其中高风险 {len(high_risks)} 条"

    steps[4].status = "running"
    query_parts = [*(m.material_id for m in missing), *(r.rule_id for r in risks)]
    query = " ".join(query_parts) if query_parts else "必备材料清单 预审边界"
    hits = tracer.call(
        "retrieve_product_rules",
        "检索产品说明书",
        query,
        lambda: retrieve_product_rules_tool(query, settings, top_k=4),
        lambda rows: "；".join(h.section for h in rows) or "未命中章节",
        warn_if=lambda rows: not rows,
    )

    score = ruled["score"]
    profile = build_profile(facts, len(found_ids))
    explains = [HighRiskExplain(**e) for e in build_high_risk_explains(risks)]

    llm_used = False

    def _explain():
        nonlocal missing, risks, explains, llm_used
        missing, risks, explains, llm_used = rewrite_explanations(settings, missing, risks, explains)
        return {"used": llm_used, "rewritten": llm_used}

    tracer.call(
        "explain_findings",
        "解释生成（可选模型）",
        "只润色建议用语，不改规则结论",
        _explain,
        lambda r: "已用模型润色补件建议" if r["used"] else "未配置 LLM Key，使用规则模板解释",
    )

    uncertain = any(r.rule_id == "R-09" for r in risks)
    needs_review = bool(high_risks) or uncertain
    if uncertain:
        exceptions.append("关键字段抽取不确定，已标记需人工核对原始文本（R-09）")

    review_suggestions: list[str] = []
    for r in high_risks:
        review_suggestions.append(f"[{r.rule_id}] {r.suggestion}")
    if uncertain:
        review_suggestions.append("关键字段抽取不确定，请人工核对原始文本")

    next_actions = build_next_actions(len(missing), len(high_risks), needs_review)
    steps[4].status = "done"
    steps[4].detail = (
        "已检索说明书并生成补件建议"
        + ("（模型仅润色用语）" if llm_used else "（规则模板）")
    )
    steps[5].status = "error" if needs_review else "done"
    steps[5].detail = "需人工复核" if needs_review else "当前未见高风险强制复核项"

    version = 1
    if req.previous_report:
        version = req.previous_report.version + 1

    model_info = describe_model(
        settings,
        enabled=llm_used,
        used_for="润色补件建议与高风险解释用语" if llm_used else "未调用在线模型。解释使用规则模板。",
    )

    report = PrecheckReport(
        case_id=req.case_id or f"case-{uuid.uuid4().hex[:8]}",
        completeness_score=score,
        found_materials=found_ids,
        checklist=checklist,
        missing_items=missing,
        risks=risks,
        profile=profile,
        needs_human_review=needs_review,
        review_suggestions=review_suggestions,
        next_actions=next_actions,
        agent_steps=steps,
        tool_calls=tracer.calls,
        knowledge_hits=hits,
        exceptions=exceptions,
        model_info=model_info,
        high_risk_explains=explains,
        disclaimer=DISCLAIMER,
        version=version,
        raw_text_preview=text[:1200],
    )
    memory.remember(report.case_id, report)

    compare = None
    if req.previous_report:
        compare = compare_reports(req.previous_report, report)

    return PrecheckResponse(report=report, compare=compare)
