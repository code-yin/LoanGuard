from __future__ import annotations

import json
import re

import httpx

from app.config import Settings
from app.engine.compliance import sanitize_text
from app.models.schemas import HighRiskExplain, MissingItem, ModelInfo, RiskItem


SYSTEM_BOUNDARY = (
    "你是 LoanGuard 的解释助手，只把已经判定好的预审结果说清楚。"
    "禁止批准/拒绝贷款、禁止给出额度、禁止评价信用好坏。"
    "禁止增删缺失项或风险规则 ID，禁止改完整性得分。"
    "规则未覆盖时必须说建议人工确认。"
)


def describe_model(settings: Settings, enabled: bool, used_for: str) -> ModelInfo:
    if not enabled:
        return ModelInfo(
            enabled=False,
            provider="none",
            model="",
            used_for=used_for or "未调用在线模型。解释使用规则模板，问答使用说明书检索。",
            not_used_for="材料是否缺失、风险是否触发、完整性得分、是否需人工复核",
        )
    return ModelInfo(
        enabled=True,
        provider="openai-compatible",
        model=settings.llm_model,
        used_for=used_for,
        not_used_for="材料是否缺失、风险是否触发、完整性得分、是否需人工复核",
    )


def complete(settings: Settings, user_prompt: str) -> str | None:
    if not settings.llm_api_key:
        return None
    url = settings.llm_base_url.rstrip("/") + "/v1/chat/completions"
    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                url,
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                json={
                    "model": settings.llm_model,
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": SYSTEM_BOUNDARY},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            return sanitize_text(content or "")
    except Exception:  # noqa: BLE001
        return None


def rewrite_explanations(
    settings: Settings,
    missing: list[MissingItem],
    risks: list[RiskItem],
    explains: list[HighRiskExplain],
) -> tuple[list[MissingItem], list[RiskItem], list[HighRiskExplain], bool]:
    """Rewrite wording only. IDs / scores / presence of items stay locked."""
    if not settings.llm_api_key or (not missing and not risks):
        return missing, risks, explains, False

    payload = {
        "missing": [{"material_id": m.material_id, "how_to_fix": m.how_to_fix} for m in missing],
        "risks": [{"rule_id": r.rule_id, "suggestion": r.suggestion} for r in risks],
        "explains": [
            {
                "rule_id": e.rule_id,
                "applicant_action": e.applicant_action,
                "officer_action": e.officer_action,
            }
            for e in explains
        ],
    }
    prompt = (
        "下面是规则引擎已经判定的结果。请只改写 how_to_fix / suggestion / applicant_action / officer_action，"
        "使其更便于申请人执行。保持 JSON 结构与 ID 完全不变，不要新增键。\n"
        + json.dumps(payload, ensure_ascii=False)
    )
    raw = complete(settings, prompt)
    if not raw:
        return missing, risks, explains, False

    match = re.search(r"\{.*\}", raw, flags=re.S)
    if not match:
        return missing, risks, explains, False
    try:
        data = json.loads(match.group(0))
    except json.JSONDecodeError:
        return missing, risks, explains, False

    how_map = {
        item.get("material_id"): sanitize_text(item.get("how_to_fix") or "")
        for item in data.get("missing") or []
        if item.get("material_id")
    }
    sug_map = {
        item.get("rule_id"): sanitize_text(item.get("suggestion") or "")
        for item in data.get("risks") or []
        if item.get("rule_id")
    }
    exp_map = {
        item.get("rule_id"): item
        for item in data.get("explains") or []
        if item.get("rule_id")
    }

    for m in missing:
        if how_map.get(m.material_id):
            m.how_to_fix = how_map[m.material_id]
    for r in risks:
        if sug_map.get(r.rule_id):
            r.suggestion = sug_map[r.rule_id]
    for e in explains:
        item = exp_map.get(e.rule_id) or {}
        if item.get("applicant_action"):
            e.applicant_action = sanitize_text(item["applicant_action"])
        if item.get("officer_action"):
            e.officer_action = sanitize_text(item["officer_action"])
    return missing, risks, explains, True


def answer_from_hits(settings: Settings, question: str, context: str) -> str | None:
    prompt = (
        "根据下列模拟产品说明书片段回答用户问题。"
        "必须引用章节或规则 ID；不要编造未出现的规则。"
        "若片段不足以回答，只说「规则未覆盖，建议人工确认」。\n\n"
        f"说明书片段：\n{context}\n\n用户问题：{question}"
    )
    return complete(settings, prompt)
