"""CLI self-test for three demo cases."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.agent.orchestrator import run_precheck
from app.agent.samples import load_sample
from app.config import get_settings
from app.models.schemas import PrecheckRequest


def main() -> int:
    settings = get_settings()
    ok = True
    for case_id in ["case_missing", "case_risk", "case_pass"]:
        sample = load_sample(case_id, settings)
        resp = run_precheck(PrecheckRequest(files=sample.files, case_id=case_id), settings)
        report = resp.report
        expected = sample.expected
        missing_ids = {m.material_id for m in report.missing_items}
        high_ids = {r.rule_id for r in report.risks if r.level == "高"}

        print("=" * 60)
        print(f"{case_id} score={report.completeness_score} review={report.needs_human_review}")
        print(f"  missing={sorted(missing_ids)}")
        print(f"  high_risks={sorted(high_ids)}")

        for mid in expected.get("missing_should_include", []):
            if mid not in missing_ids:
                print(f"  FAIL: expected missing {mid}")
                ok = False
        for rid in expected.get("high_risk_should_include", []):
            if rid not in high_ids:
                print(f"  FAIL: expected high risk {rid}")
                ok = False
        if "needs_human_review" in expected and expected["needs_human_review"] != report.needs_human_review:
            print("  FAIL: needs_human_review mismatch")
            ok = False
        if "completeness_score_min" in expected and report.completeness_score < expected["completeness_score_min"]:
            print("  FAIL: score too low")
            ok = False
        else:
            print("  PASS checks")

    # compare demo
    miss = load_sample("case_missing", settings)
    first = run_precheck(PrecheckRequest(files=miss.files, case_id="demo"), settings)
    full = load_sample("case_pass", settings)
    second = run_precheck(
        PrecheckRequest(files=full.files, case_id="demo", previous_report=first.report),
        settings,
    )
    print("=" * 60)
    print("compare:", second.compare.summary if second.compare else None)
    print("ALL OK" if ok else "SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
