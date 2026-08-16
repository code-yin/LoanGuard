from __future__ import annotations

import re
from dataclasses import dataclass

from app.config import Settings
from app.models.schemas import KnowledgeHit


@dataclass
class Chunk:
    section: str
    text: str


def load_chunks(settings: Settings) -> list[Chunk]:
    path = settings.data_dir / "rules" / "product_sme_loan.md"
    if not path.exists():
        return []
    raw = path.read_text(encoding="utf-8")
    chunks: list[Chunk] = []
    title = "前言"
    lines: list[str] = []
    for line in raw.splitlines():
        if line.startswith("## "):
            body = "\n".join(lines).strip()
            if body:
                chunks.append(Chunk(title, body))
            title = line[3:].strip()
            lines = [line]
        else:
            lines.append(line)
    body = "\n".join(lines).strip()
    if body:
        chunks.append(Chunk(title, body))
    return chunks


def _grams(text: str) -> set[str]:
    compact = re.sub(r"\s+", "", text.lower())
    grams = {compact[i : i + 2] for i in range(max(0, len(compact) - 1))}
    grams.update(re.findall(r"[a-z0-9]{2,}|m0\d|r-0\d", compact))
    return grams


def retrieve(query: str, settings: Settings, top_k: int = 4) -> list[KnowledgeHit]:
    q = (query or "").strip()
    if not q:
        return []
    q_grams = _grams(q)
    hits: list[KnowledgeHit] = []
    for chunk in load_chunks(settings):
        blob = f"{chunk.section}\n{chunk.text}"
        overlap = len(q_grams & _grams(blob))
        bonus = 0
        for token in re.findall(r"M0\d|R-0\d", q, flags=re.I):
            if token.upper().replace("R-0", "R-0") in blob.upper() or token.upper() in blob.upper():
                bonus += 8
            if token.upper() in blob.upper():
                bonus += 8
        score = overlap + bonus
        if score <= 0:
            continue
        snippet = re.sub(r"\s+", " ", chunk.text).strip()
        if len(snippet) > 320:
            snippet = snippet[:317] + "…"
        hits.append(KnowledgeHit(section=chunk.section, snippet=snippet, score=float(score)))
    hits.sort(key=lambda h: h.score, reverse=True)
    return hits[:top_k]
