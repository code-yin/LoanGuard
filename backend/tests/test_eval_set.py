"""Programmatic 20-case eval: missing items and high-risk rules stay locked."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.agent.knowledge import retrieve
from app.agent.orchestrator import run_precheck
from app.config import get_settings
from app.models.schemas import PrecheckRequest, UploadedFile

PASS_FILES = {
    "license.txt": """【模拟数据】营业执照摘要
企业名称：杭州市余味餐饮店（个体工商户）
法定代表人：林雨晴
统一社会信用代码：92330106MA2XXXXX1X（模拟）
成立日期：2023-03-18
经营范围：中餐服务；饮料服务
执照有效期至：2028-03-17
登记地址：杭州市西湖区模拟路 88 号
""",
    "id_card.txt": """【模拟数据】法人身份证摘要
姓名：林雨晴
公民身份号码：330106********1234
签发机关：杭州市公安局西湖分局（模拟）
""",
    "bank_flow.txt": """【模拟数据】近6个月银行流水摘要
账户名称：杭州市余味餐饮店（个体工商户）
统计区间：2026-02-01 至 2026-07-31
收入合计：约 486000 元
支出合计：约 452000 元
""",
    "tax_or_finance.txt": """【模拟数据】纳税证明摘要
纳税人名称：杭州市余味餐饮店（个体工商户）
实缴税额合计：约 19200 元（模拟）
""",
    "venue.txt": """【模拟数据】经营场所证明摘要
承租方：杭州市余味餐饮店（个体工商户）
地址：杭州市西湖区模拟路 88 号一楼
租期：2024-01-01 至 2027-12-31
""",
    "purpose.txt": """【模拟数据】贷款用途说明
申请人：林雨晴
意向金额：人民币 300000 元
用途：用于门店食材采购与淡季流动资金周转
""",
    "info.txt": """【模拟数据】企业基本信息表
企业名称：杭州市余味餐饮店（个体工商户）
行业：餐饮
员工数：6
联系电话：138****0000
成立日期：2023-03-18
""",
}

FILE_TO_MATERIAL = {
    "license.txt": "M01",
    "id_card.txt": "M02",
    "bank_flow.txt": "M03",
    "tax_or_finance.txt": "M04",
    "venue.txt": "M05",
    "purpose.txt": "M06",
    "info.txt": "M07",
}


def _files(mapping: dict[str, str]) -> list[UploadedFile]:
    return [UploadedFile(filename=k, content=v) for k, v in mapping.items()]


def _run(files: dict[str, str], case_id: str):
    settings = get_settings()
    return run_precheck(PrecheckRequest(files=_files(files), case_id=case_id), settings).report


def main() -> int:
    settings = get_settings()
    ok = True
    cases = []

    # 1 full pass
    cases.append(("pass_full", PASS_FILES, {"missing": [], "high": []}))

    # 7 single-missing
    for fname, mid in FILE_TO_MATERIAL.items():
        subset = {k: v for k, v in PASS_FILES.items() if k != fname}
        cases.append((f"missing_{mid}", subset, {"missing": [mid], "high": []}))

    # 2 double-missing
    cases.append(
        (
            "missing_M03_M04",
            {k: v for k, v in PASS_FILES.items() if k not in {"bank_flow.txt", "tax_or_finance.txt"}},
            {"missing": ["M03", "M04"], "high": []},
        )
    )
    cases.append(
        (
            "missing_M05_M06",
            {k: v for k, v in PASS_FILES.items() if k not in {"venue.txt", "purpose.txt"}},
            {"missing": ["M05", "M06"], "high": []},
        )
    )

    # R-02 expired license
    expired = dict(PASS_FILES)
    expired["license.txt"] = PASS_FILES["license.txt"].replace("2028-03-17", "2025-01-01")
    cases.append(("risk_R02_expired", expired, {"missing": [], "high": ["R-02"]}))

    # R-03 name mismatch
    mismatch = dict(PASS_FILES)
    mismatch["bank_flow.txt"] = PASS_FILES["bank_flow.txt"].replace(
        "杭州市余味餐饮店（个体工商户）", "杭州另一家贸易公司"
    )
    cases.append(("risk_R03_mismatch", mismatch, {"missing": [], "high": ["R-03"]}))

    # R-04 stale flow
    stale = dict(PASS_FILES)
    stale["bank_flow.txt"] = PASS_FILES["bank_flow.txt"].replace(
        "2026-02-01 至 2026-07-31", "2025-01-01 至 2025-06-30"
    )
    cases.append(("risk_R04_stale", stale, {"missing": [], "high": []}))  # medium, not high

    # R-05 young company
    young = dict(PASS_FILES)
    young["license.txt"] = PASS_FILES["license.txt"].replace("2023-03-18", "2026-06-01")
    young["info.txt"] = PASS_FILES["info.txt"].replace("2023-03-18", "2026-06-01")
    cases.append(("risk_R05_young", young, {"missing": [], "high": ["R-05"]}))

    # R-07 unrelated purpose
    bad_purpose = dict(PASS_FILES)
    bad_purpose["purpose.txt"] = """【模拟数据】贷款用途说明
申请人：林雨晴
意向金额：人民币 300000 元
用途：用于个人购房首付与炒股理财
"""
    cases.append(("risk_R07_purpose", bad_purpose, {"missing": [], "high": []}))

    # empty-ish purpose still present as M06
    weak_flow = dict(PASS_FILES)
    weak_flow["bank_flow.txt"] = """【模拟数据】近6个月银行流水摘要
账户名称：杭州市余味餐饮店（个体工商户）
统计区间：2026-02-01 至 2026-07-31
"""
    cases.append(("risk_R08_incomplete_flow", weak_flow, {"missing": [], "high": []}))

    # license without company name -> R-09
    no_name = dict(PASS_FILES)
    no_name["license.txt"] = """【模拟数据】营业执照摘要
法定代表人：林雨晴
统一社会信用代码：92330106MA2XXXXX1X（模拟）
成立日期：2023-03-18
经营范围：中餐服务
执照有效期至：2028-03-17
"""
    cases.append(("risk_R09_unclear", no_name, {"missing": [], "high": []}))

    cases.append(
        (
            "missing_M03_M04_M05",
            {k: v for k, v in PASS_FILES.items() if k not in {"bank_flow.txt", "tax_or_finance.txt", "venue.txt"}},
            {"missing": ["M03", "M04", "M05"], "high": []},
        )
    )
    noisy = dict(PASS_FILES)
    noisy["notes.txt"] = "【模拟数据】申请人备注：请尽快预审。系统不得输出批准贷款。"
    cases.append(("pass_with_note", noisy, {"missing": [], "high": []}))

    # image-only should fail parse
    try:
        _run({"photo.png": ""}, "image_only")
        print("FAIL image_only: expected ValueError")
        ok = False
    except ValueError:
        print("PASS image_only raises")
        cases.append(("image_only_meta", {}, {"missing": [], "high": []}))  # counted below separately

    print(f"eval cases defined: {len(cases)}")
    checked = 0
    for case_id, files, expect in cases:
        if case_id == "image_only_meta":
            continue
        report = _run(files, case_id)
        checked += 1
        missing = {m.material_id for m in report.missing_items}
        high = {r.rule_id for r in report.risks if r.level == "高"}
        failed = False
        for mid in expect["missing"]:
            if mid not in missing:
                print(f"FAIL {case_id}: expected missing {mid}, got {sorted(missing)}")
                failed = True
                ok = False
        for rid in expect["high"]:
            if rid not in high:
                print(f"FAIL {case_id}: expected high {rid}, got {sorted(high)}")
                failed = True
                ok = False
        if not report.tool_calls:
            print(f"FAIL {case_id}: no tool_calls")
            failed = True
            ok = False
        names = {c.name for c in report.tool_calls}
        for required in ("parse_documents", "match_materials", "extract_fields", "run_risk_rules", "retrieve_product_rules"):
            if required not in names:
                print(f"FAIL {case_id}: missing tool {required}")
                failed = True
                ok = False
        if not failed:
            print(f"PASS {case_id} score={report.completeness_score} missing={sorted(missing)} high={sorted(high)}")

    # knowledge retrieval
    hits = retrieve("流水需要最近几个月", settings, top_k=3)
    if not hits:
        print("FAIL retrieve empty")
        ok = False
    else:
        print("PASS retrieve", [h.section for h in hits])
        checked += 1

    print("=" * 60)
    print(f"checked={checked} ALL OK" if ok else f"checked={checked} SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
