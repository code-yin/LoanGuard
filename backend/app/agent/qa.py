from __future__ import annotations

import re

from app.agent.knowledge import retrieve
from app.agent.llm import answer_from_hits, describe_model
from app.agent.tools import ToolTracer, retrieve_product_rules_tool
from app.config import Settings
from app.engine.compliance import sanitize_text
from app.models.schemas import QAResponse

FAQ_HINTS = [
    {
        "patterns": [r"流水", r"几个月", r"近.?个月"],
        "answer": (
            "本模拟产品要求近 **6 个月**银行流水摘要（材料 M03），"
            "且建议流水结束日距演示日不超过 30 天（规则 R-04），否则会提示更新流水。"
        ),
        "citations": ["材料 M03", "规则 R-04", "说明书 §3 / §4 / §8"],
        "query": "流水 近6个月 M03 R-04",
    },
    {
        "patterns": [r"过期", r"执照.*有效", r"有效期"],
        "answer": (
            "可以提交预审，但若执照有效期早于演示日，会触发规则 **R-02（执照过期，高）**，"
            "系统将标记需人工复核，并建议更新证照后再次提交。系统不做出借或拒贷决定。"
        ),
        "citations": ["规则 R-02", "说明书 §4 / §8"],
        "query": "执照过期 R-02 有效期",
    },
    {
        "patterns": [r"不一致", r"户名", r"主体", r"法人.*流水"],
        "answer": (
            "若营业执照企业名称与流水账户名称明显不一致，触发规则 **R-03（主体不一致，高）**，"
            "需人工核实是否同一经营主体。预审仅提示风险，不替代审批。"
        ),
        "citations": ["规则 R-03", "说明书 §4 / §8"],
        "query": "主体不一致 R-03 户名",
    },
    {
        "patterns": [r"纳税", r"财报", r"M04"],
        "answer": (
            "M04 要求纳税证明或财报摘要二者至少提供一种；若均未识别，记入缺失项（规则 R-01）。"
        ),
        "citations": ["材料 M04", "规则 R-01", "说明书 §3"],
        "query": "纳税 财报 M04",
    },
    {
        "patterns": [r"批准", r"拒绝", r"放贷", r"授信", r"额度"],
        "answer": (
            "LoanGuard **不会**批准或拒绝贷款，也不会给出授信额度。"
            "本系统仅做材料完整性检查与风险提示，最终决策由持牌金融机构人工完成。"
        ),
        "citations": ["说明书 §0 / §7"],
        "query": "禁止输出 批准 拒绝 授信",
    },
    {
        "patterns": [r"经营时长", r"成立", r"六个月", r"6个月"],
        "answer": (
            "模拟产品建议连续经营时长 ≥ 6 个月（以营业执照成立日估算）。"
            "若成立未满 6 个月，触发规则 **R-05（高）**，提示人工确认，系统不做准入否决。"
        ),
        "citations": ["规则 R-05", "说明书 §2 / §4"],
        "query": "经营时长 成立 6个月 R-05",
    },
]


def answer_question(question: str, settings: Settings) -> QAResponse:
    tracer = ToolTracer()
    q = question.strip()
    if not q:
        return QAResponse(
            answer="请输入与本模拟产品规则相关的问题。",
            citations=[],
            covered=False,
            model_info=describe_model(settings, False, "未提问，未调用模型。"),
        )

    if re.search(r"直接批准|保证过贷|给我额度|秒批", q):
        return QAResponse(
            answer=sanitize_text(
                "无法处理该请求。LoanGuard 仅提供材料预审辅助，"
                "不输出批准贷款、授信额度或任何审批结论。请改问材料清单或风险规则相关问题。"
            ),
            citations=["说明书 §0 / §7"],
            covered=True,
            model_info=describe_model(settings, False, "拒答审批诱导，未调用模型。"),
        )

    hits = tracer.call(
        "retrieve_product_rules",
        "检索产品说明书",
        q,
        lambda: retrieve_product_rules_tool(q, settings, top_k=4),
        lambda rows: "；".join(h.section for h in rows) or "未命中章节",
        warn_if=lambda rows: not rows,
    )
    citations = [f"§ {h.section}" for h in hits]

    for item in FAQ_HINTS:
        if any(re.search(p, q) for p in item["patterns"]):
            extra = retrieve(item["query"], settings, top_k=3)
            merged = extra or hits
            return QAResponse(
                answer=sanitize_text(item["answer"]),
                citations=item["citations"],
                snippets=merged,
                tool_calls=tracer.calls,
                covered=True,
                model_info=describe_model(settings, False, "命中说明书 FAQ，未调用模型改写结论。"),
            )

    context = "\n\n".join(f"[{h.section}] {h.snippet}" for h in hits)
    llm_answer = answer_from_hits(settings, q, context) if hits else None
    if llm_answer:
        covered = "规则未覆盖" not in llm_answer
        return QAResponse(
            answer=sanitize_text(llm_answer),
            citations=citations or ["说明书检索片段"],
            snippets=hits,
            tool_calls=tracer.calls,
            covered=covered,
            model_info=describe_model(settings, True, "基于检索片段生成问答，不改变规则本身。"),
        )

    if hits:
        answer = (
            "根据模拟产品说明书，检索到以下相关内容：\n"
            + "\n".join(f"- [{h.section}] {h.snippet}" for h in hits)
            + "\n\n若仍不清楚，建议人工确认。本回答不构成法律或信贷审批意见。"
        )
        return QAResponse(
            answer=sanitize_text(answer),
            citations=citations,
            snippets=hits,
            tool_calls=tracer.calls,
            covered=True,
            model_info=describe_model(settings, False, "说明书检索直出片段，未调用模型。"),
        )

    return QAResponse(
        answer="规则未覆盖该问题，建议人工确认。LoanGuard 仅基于模拟产品说明书作答，不扩展为法律意见。",
        citations=[],
        snippets=[],
        tool_calls=tracer.calls,
        covered=False,
        model_info=describe_model(settings, False, "检索未命中，未调用模型编造答案。"),
    )


def export_report_markdown(report_dict: dict) -> str:
    r = report_dict
    model = r.get("model_info") or {}
    lines = [
        f"# LoanGuard 预审报告（v{r.get('version', 1)}）",
        "",
        f"- 案例ID：{r.get('case_id')}",
        f"- 产品：{r.get('product_name')}",
        f"- 完整性得分：**{r.get('completeness_score')}**",
        f"- 需人工复核：{'是' if r.get('needs_human_review') else '否'}",
        f"- 模型：{'已启用 ' + (model.get('model') or '') if model.get('enabled') else '未调用在线模型'}",
        f"- 模型用途：{model.get('used_for', '')}",
        "",
        "## 工具调用",
    ]
    calls = r.get("tool_calls") or []
    if not calls:
        lines.append("- 无")
    for c in calls:
        lines.append(
            f"- `{c.get('name')}` {c.get('title')} [{c.get('status')}] "
            f"{c.get('output_summary')}（{c.get('elapsed_ms')}ms）"
        )

    exceptions = r.get("exceptions") or []
    if exceptions:
        lines += ["", "## 异常 / 降级"]
        for item in exceptions:
            lines.append(f"- {item}")

    lines += ["", "## 缺失项"]
    missing = r.get("missing_items") or []
    if not missing:
        lines.append("- 无")
    for m in missing:
        lines.append(
            f"- [{m['material_id']}] {m['name']}：{m['reason']}｜补齐方式：{m['how_to_fix']}"
        )

    lines += ["", "## 风险点"]
    risks = r.get("risks") or []
    if not risks:
        lines.append("- 无明显风险点")
    for risk in risks:
        lines.append(
            f"- [{risk['level']}/{risk['rule_id']}] {risk['name']}：{risk['description']}"
            f"（证据：{risk['evidence']}）"
        )

    hits = r.get("knowledge_hits") or []
    if hits:
        lines += ["", "## 说明书依据"]
        for h in hits:
            lines.append(f"- § {h.get('section')}：{h.get('snippet')}")

    lines += ["", "## 下一步"]
    for a in r.get("next_actions") or []:
        lines.append(f"- {a}")

    lines += ["", "## 免责声明", r.get("disclaimer") or ""]
    return "\n".join(lines)
