from __future__ import annotations

from app.models.schemas import CompareResult, CompareSnapshot, PrecheckReport


def snapshot_from_report(report: PrecheckReport) -> CompareSnapshot:
    high_ids = [r.rule_id for r in report.risks if r.level == "高"]
    missing_ids = [m.material_id for m in report.missing_items]
    return CompareSnapshot(
        version=report.version,
        completeness_score=report.completeness_score,
        missing_count=len(missing_ids),
        high_risk_count=len(high_ids),
        needs_human_review=report.needs_human_review,
        missing_ids=missing_ids,
        high_risk_ids=high_ids,
    )


def compare_reports(before: PrecheckReport, after: PrecheckReport) -> CompareResult:
    b = snapshot_from_report(before)
    a = snapshot_from_report(after)
    score_delta = a.completeness_score - b.completeness_score
    missing_delta = a.missing_count - b.missing_count
    high_delta = a.high_risk_count - b.high_risk_count

    parts = [
        f"完整性：{b.completeness_score} → {a.completeness_score}（{'+' if score_delta >= 0 else ''}{score_delta}）",
        f"缺失项：{b.missing_count} → {a.missing_count}",
        f"高风险：{b.high_risk_count} → {a.high_risk_count}",
    ]
    if b.needs_human_review and not a.needs_human_review:
        parts.append("人工复核：是 → 否（已解除）")
    elif b.needs_human_review and a.needs_human_review:
        parts.append("人工复核：仍需（请关注剩余高风险）")
    else:
        parts.append(f"人工复核：{'是' if a.needs_human_review else '否'}")

    return CompareResult(
        before=b,
        after=a,
        score_delta=score_delta,
        missing_delta=missing_delta,
        high_risk_delta=high_delta,
        summary="；".join(parts),
    )
