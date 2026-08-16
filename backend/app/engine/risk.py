from __future__ import annotations

from datetime import date, timedelta

from app.engine.matcher import (
    REQUIRED_MATERIALS,
    ExtractedFacts,
    names_inconsistent,
    parse_date_like,
    purpose_mismatch,
)
from app.models.schemas import MissingItem, RiskItem


def _months_between(start: date, end: date) -> int:
    return (end.year - start.year) * 12 + (end.month - start.month) - (1 if end.day < start.day else 0)


def check_missing(found: dict[str, bool]) -> list[MissingItem]:
    missing: list[MissingItem] = []
    for mid, meta in REQUIRED_MATERIALS.items():
        if not found.get(mid):
            missing.append(
                MissingItem(
                    material_id=mid,
                    name=meta["name"],
                    reason=f"未识别到【{meta['name']}】，{meta['requirement']}",
                    how_to_fix=meta["how_to_fix"],
                )
            )
    return missing


def check_risks(
    text: str,
    found: dict[str, bool],
    facts: ExtractedFacts,
    demo_today: date,
) -> list[RiskItem]:
    risks: list[RiskItem] = []

    # R-01 material missing (summary risk, medium)
    missing_ids = [mid for mid, ok in found.items() if not ok]
    if missing_ids:
        names = "、".join(REQUIRED_MATERIALS[m]["name"] for m in missing_ids)
        risks.append(
            RiskItem(
                rule_id="R-01",
                name="材料缺失",
                level="中",
                description=f"必备材料未全部识别：{names}",
                evidence=f"缺失材料ID：{', '.join(missing_ids)}",
                suggestion="请按补件清单上传缺失材料后再次预审",
            )
        )

    # R-02 license expired
    expiry = parse_date_like(facts.license_expiry)
    if found.get("M01") and expiry and expiry < demo_today:
        risks.append(
            RiskItem(
                rule_id="R-02",
                name="执照过期",
                level="高",
                description="检测到执照有效期可能早于演示日，建议更新证照后提交，并交由人工复核",
                evidence=f"执照有效期至：{facts.license_expiry}；演示日：{demo_today.isoformat()}",
                suggestion="请更新有效营业执照摘要后复检，并交由人工核实证照状态",
            )
        )

    # R-03 subject inconsistency
    if found.get("M01") and found.get("M03") and names_inconsistent(facts.company_name, facts.account_name):
        risks.append(
            RiskItem(
                rule_id="R-03",
                name="主体不一致",
                level="高",
                description="执照企业名称与流水账户名称不一致，存在主体一致性风险，需人工核实",
                evidence=f"执照企业名称={facts.company_name}；流水账户名称={facts.account_name}",
                suggestion="请人工核实是否同一经营主体，或更换与执照一致的流水账户摘要",
            )
        )

    # R-04 stale bank flow
    flow_end = parse_date_like(facts.flow_end)
    if found.get("M03") and flow_end:
        if demo_today - flow_end > timedelta(days=30):
            risks.append(
                RiskItem(
                    rule_id="R-04",
                    name="流水过旧",
                    level="中",
                    description="流水结束日距演示日超过 30 天，建议更新更近期流水",
                    evidence=f"流水结束日：{facts.flow_end}；演示日：{demo_today.isoformat()}",
                    suggestion="请补充截止日更接近申请日的近6个月流水摘要",
                )
            )

    # R-05 operating duration < 6 months
    founded = parse_date_like(facts.founded_date)
    if found.get("M01") and founded:
        if _months_between(founded, demo_today) < 6:
            risks.append(
                RiskItem(
                    rule_id="R-05",
                    name="经营时长不足",
                    level="高",
                    description="成立未满 6 个月，可能不符模拟产品准入建议，需人工确认",
                    evidence=f"成立日期：{facts.founded_date}；演示日：{demo_today.isoformat()}",
                    suggestion="请人工确认经营时长是否满足产品要求，系统不做准入否决",
                )
            )

    # R-06 purpose missing — covered by M06 missing, but keep explicit if purpose field empty while M06 found weakly
    if not found.get("M06"):
        risks.append(
            RiskItem(
                rule_id="R-06",
                name="用途缺失",
                level="中",
                description="未识别到贷款用途说明",
                evidence="材料中未匹配到用途/意向金额相关内容",
                suggestion="请补充用途说明：借钱做什么、意向金额、计划周期",
            )
        )

    # R-07 purpose vs scope
    if found.get("M01") and found.get("M06") and purpose_mismatch(facts.business_scope, facts.purpose):
        risks.append(
            RiskItem(
                rule_id="R-07",
                name="用途与范围不符",
                level="中",
                description="用途描述与经营范围关联不明显，建议补充说明或人工确认",
                evidence=f"经营范围={facts.business_scope}；用途={facts.purpose}",
                suggestion="请补充用途与主业关联说明，交由人工确认",
            )
        )

    # R-08 incomplete bank flow fields
    if found.get("M03"):
        incomplete = []
        if not facts.account_name:
            incomplete.append("账户名称")
        if not facts.flow_start or not facts.flow_end:
            incomplete.append("统计区间")
        if not facts.income_total:
            incomplete.append("收入合计")
        if not facts.expense_total:
            incomplete.append("支出合计")
        if incomplete:
            risks.append(
                RiskItem(
                    rule_id="R-08",
                    name="流水字段不全",
                    level="中",
                    description="流水摘要缺少关键字段，建议补全后复检",
                    evidence=f"缺失字段：{'、'.join(incomplete)}",
                    suggestion="请补全账户名、起止日期、收入合计、支出合计",
                )
            )

    # R-09 hard to recognize — if license found but company name missing
    if found.get("M01") and not facts.company_name:
        risks.append(
            RiskItem(
                rule_id="R-09",
                name="关键字段难辨认",
                level="中",
                description="关键字段置信不足，已标记需人工确认，系统不进行推断填补",
                evidence="已识别营业执照类材料，但未能稳定抽取企业名称",
                suggestion="请上传字段更完整的执照摘要文本，并交由人工确认",
            )
        )

    return risks


def compute_score(missing_count: int, high_risk_count: int) -> int:
    score = 100 - missing_count * 12 - high_risk_count * 10
    return max(0, min(100, score))
