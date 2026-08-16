from __future__ import annotations

from collections import defaultdict

from app.models.schemas import PrecheckReport

_HISTORY: dict[str, list[PrecheckReport]] = defaultdict(list)
_MAX = 10


def remember(case_id: str, report: PrecheckReport) -> None:
    if not case_id:
        return
    bucket = _HISTORY[case_id]
    bucket.append(report)
    _HISTORY[case_id] = bucket[-_MAX:]


def history(case_id: str) -> list[PrecheckReport]:
    return list(_HISTORY.get(case_id, []))
