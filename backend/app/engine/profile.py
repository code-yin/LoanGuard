from __future__ import annotations

from app.engine.matcher import ExtractedFacts
from app.models.schemas import ProfileCard


def build_profile(
    facts: ExtractedFacts,
    found_count: int,
    total: int = 7,
) -> ProfileCard:
    cashflow_range = "未提供"
    if facts.flow_start and facts.flow_end:
        cashflow_range = f"{facts.flow_start} 至 {facts.flow_end}"

    cashflow_scale = "未提供"
    if facts.income_total or facts.expense_total:
        parts = []
        if facts.income_total:
            parts.append(f"收入 {facts.income_total}")
        if facts.expense_total:
            parts.append(f"支出 {facts.expense_total}")
        cashflow_scale = "；".join(parts)

    return ProfileCard(
        company_name=facts.company_name or "未提供",
        legal_person=facts.legal_person or "未提供",
        founded_date=facts.founded_date or "未提供",
        business_scope=facts.business_scope or "未提供",
        industry=facts.industry or "未提供",
        venue=facts.venue or "未提供",
        cashflow_range=cashflow_range,
        cashflow_scale=cashflow_scale,
        purpose=facts.purpose or "未提供",
        intended_amount=facts.intended_amount or "未提供",
        material_completeness=f"{found_count}/{total}",
    )
