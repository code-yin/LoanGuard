from __future__ import annotations

DISCLAIMER = (
    "【重要声明】本报告由 LoanGuard 自动生成，仅用于「贷款申请材料预审」辅助参考。"
    "系统不提供贷款审批结论、授信额度决定、担保方案决定或任何形式的金融服务承诺。"
    "材料真实性、合法性及最终信贷决策，均由申请人与持牌金融机构通过人工流程确认。"
    "演示数据均为模拟数据。模型输出可能存在错误或遗漏，关键事项请人工复核。"
)

FORBIDDEN_PATTERNS = [
    "批准贷款",
    "通过审批",
    "拒绝贷款",
    "不予授信",
    "保证下款",
    "征信优良",
    "客户优质",
    "风险评级AAA",
    "建议放款",
    "秒批",
    "可贷",
]


def sanitize_text(text: str) -> str:
    cleaned = text
    hit = False
    for word in FORBIDDEN_PATTERNS:
        if word in cleaned:
            cleaned = cleaned.replace(word, "【已屏蔽疑似越权表述】")
            hit = True
    if hit:
        cleaned += "\n（系统已拦截疑似审批结论类表述，LoanGuard 仅做预审辅助。）"
    return cleaned


def build_next_actions(
    missing_count: int,
    high_risk_count: int,
    needs_review: bool,
) -> list[str]:
    actions: list[str] = []
    if missing_count:
        actions.append(f"按补件清单上传缺失的 {missing_count} 项材料后再次预审")
    if high_risk_count:
        actions.append("针对高风险提示准备说明材料，并提交人工复核")
    if needs_review:
        actions.append("将本报告与原始材料一并交给银行/助贷初审助理核实")
    if not actions:
        actions.append("材料预审未见明显缺件与高风险，可进入人工初审流程（非审批通过）")
    actions.append("请注意：本系统不决定是否放贷，最终以持牌机构人工决策为准")
    return actions


def build_high_risk_explains(risks) -> list[dict]:
    explains = []
    for r in risks:
        if r.level != "高":
            continue
        explains.append(
            {
                "rule_id": r.rule_id,
                "what": r.description,
                "triggered_rule": f"{r.rule_id} {r.name}",
                "applicant_action": r.suggestion,
                "officer_action": f"请核实证据：{r.evidence}",
                "boundary": "本解释仅用于预审辅助，不构成拒贷或授信决定。",
            }
        )
    return explains
