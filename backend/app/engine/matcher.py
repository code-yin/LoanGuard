from __future__ import annotations

import re
from dataclasses import dataclass


REQUIRED_MATERIALS = {
    "M01": {
        "name": "营业执照摘要",
        "requirement": "有企业名、法人、成立日、经营范围、有效期",
        "how_to_fix": "上传含企业名称、法定代表人、成立日期、经营范围、执照有效期的营业执照摘要文本",
        "keywords": ["营业执照", "统一社会信用代码", "经营范围", "执照有效期"],
    },
    "M02": {
        "name": "法人身份证摘要",
        "requirement": "有姓名；号码可脱敏",
        "how_to_fix": "上传含姓名与脱敏身份证号的法人身份证摘要",
        "keywords": ["身份证", "公民身份号码", "签发机关"],
    },
    "M03": {
        "name": "近6个月银行流水摘要",
        "requirement": "有账户名、起止日期、收入合计、支出合计",
        "how_to_fix": "上传含账户名称、统计区间、收入合计、支出合计的近6个月流水摘要",
        "keywords": ["流水", "收入合计", "支出合计", "账户名称", "统计区间"],
    },
    "M04": {
        "name": "纳税证明或财报摘要",
        "requirement": "纳税证明或财报二者至少提供一种",
        "how_to_fix": "上传纳税证明摘要或简易财报摘要（含纳税人名称/利润等关键字段）",
        "keywords": ["纳税", "完税", "财报", "利润", "实缴税额"],
    },
    "M05": {
        "name": "经营场所证明摘要",
        "requirement": "租赁合同或产权证明的关键信息",
        "how_to_fix": "上传租赁合同摘要或产权证明摘要，含地址与租期/权属信息",
        "keywords": ["租赁", "经营场所", "产权", "承租方", "租期"],
    },
    "M06": {
        "name": "贷款用途说明",
        "requirement": "说明借钱干什么、大概金额意向",
        "how_to_fix": "上传用途说明，写明用途、意向金额与计划使用周期",
        "keywords": ["用途", "意向金额", "贷款用途"],
    },
    "M07": {
        "name": "企业基本信息表",
        "requirement": "行业、员工数、联系方式、成立信息等",
        "how_to_fix": "上传企业基本信息表，含行业、员工数、联系电话等",
        "keywords": ["基本信息", "员工数", "联系电话", "行业"],
    },
}


def extract_field(text: str, labels: list[str]) -> str | None:
    for label in labels:
        pattern = rf"{re.escape(label)}\s*[:：]\s*(.+)"
        match = re.search(pattern, text)
        if match:
            value = match.group(1).strip()
            value = re.split(r"[\n\r]", value)[0].strip()
            if value:
                return value
    return None


def match_documents(text: str) -> dict[str, bool]:
    found: dict[str, bool] = {}
    for mid, meta in REQUIRED_MATERIALS.items():
        hits = sum(1 for kw in meta["keywords"] if kw in text)
        # Need at least 2 keyword hits, or 1 strong unique hit for short docs
        threshold = 2 if len(meta["keywords"]) >= 3 else 1
        found[mid] = hits >= threshold
    return found


def parse_date_like(value: str | None):
    if not value:
        return None
    value = value.strip()
    # Normalize common separators
    value = value.replace(".", "-").replace("/", "-")
    m = re.search(r"(20\d{2})-(\d{1,2})-(\d{1,2})", value)
    if not m:
        return None
    from datetime import date

    try:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


@dataclass
class ExtractedFacts:
    company_name: str | None = None
    legal_person: str | None = None
    founded_date: str | None = None
    license_expiry: str | None = None
    business_scope: str | None = None
    industry: str | None = None
    venue: str | None = None
    account_name: str | None = None
    flow_start: str | None = None
    flow_end: str | None = None
    income_total: str | None = None
    expense_total: str | None = None
    purpose: str | None = None
    intended_amount: str | None = None
    staff_count: str | None = None


def extract_facts(text: str) -> ExtractedFacts:
    flow_range = extract_field(text, ["统计区间"])
    flow_start = flow_end = None
    if flow_range:
        parts = re.split(r"\s*至\s*", flow_range)
        if len(parts) == 2:
            flow_start, flow_end = parts[0].strip(), parts[1].strip()

    return ExtractedFacts(
        company_name=extract_field(text, ["企业名称", "纳税人名称", "承租方"]),
        legal_person=extract_field(text, ["法定代表人", "姓名", "申请人"]),
        founded_date=extract_field(text, ["成立日期"]),
        license_expiry=extract_field(text, ["执照有效期至", "有效期至"]),
        business_scope=extract_field(text, ["经营范围"]),
        industry=extract_field(text, ["行业"]),
        venue=extract_field(text, ["地址", "登记地址"]),
        account_name=extract_field(text, ["账户名称"]),
        flow_start=flow_start,
        flow_end=flow_end,
        income_total=extract_field(text, ["收入合计"]),
        expense_total=extract_field(text, ["支出合计"]),
        purpose=extract_field(text, ["用途"]),
        intended_amount=extract_field(text, ["意向金额"]),
        staff_count=extract_field(text, ["员工数"]),
    )


def names_inconsistent(company: str | None, account: str | None) -> bool:
    if not company or not account:
        return False
    c = re.sub(r"\s+", "", company)
    a = re.sub(r"\s+", "", account)
    if c in a or a in c:
        return False
    # strip common suffixes for soft match
    def normalize(s: str) -> str:
        for token in ["（个体工商户）", "(个体工商户)", "有限公司", "有限责任公司"]:
            s = s.replace(token, "")
        return s

    cn, an = normalize(c), normalize(a)
    if cn and an and (cn in an or an in cn):
        return False
    return True


PURPOSE_SCOPE_KEYWORDS = {
    "餐饮": ["食材", "餐饮", "门店", "堂食", "外卖", "厨房"],
    "中餐": ["食材", "餐饮", "门店", "堂食", "外卖"],
    "贸易": ["进货", "库存", "贸易", "货款"],
    "零售": ["进货", "库存", "门店", "零售"],
}


def purpose_mismatch(scope: str | None, purpose: str | None) -> bool:
    if not scope or not purpose:
        return False
    # If purpose mentions clearly unrelated domains
    unrelated = ["购房", "炒股", "理财", "个人消费", "旅游", "买车"]
    if any(u in purpose for u in unrelated):
        return True
    # Soft check: if scope is catering and purpose has catering keywords, OK
    for key, kws in PURPOSE_SCOPE_KEYWORDS.items():
        if key in scope:
            if any(k in purpose for k in kws):
                return False
            # Only flag if purpose has some content but no overlap
            return len(purpose) > 4 and not any(k in purpose for k in kws)
    return False
