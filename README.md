# LoanGuard 信贷材料预审 Agent

> GOAI 赛道二 · 无界应用 Boundless Agents · AI+金融  
> 帮小微经营者与初审助理，在正式审批前自动检查贷款材料是否齐全、有无明显风险，并生成可追溯的补件清单与预审报告。

**明确边界：仅材料预审辅助，不替代持牌机构授信审批。**

开源协议：[MIT License](./LICENSE)  
开源范围：代码、模拟产品说明书、三套演示样例与评测脚本。不含真实客户数据，不含必须付费的模型 Key。

---

## 功能一览

| 模块 | 说明 |
|------|------|
| 主干闭环 | 上传 → Agent 编排调用工具 → 结构化报告 → 补件复检 |
| 工具层 | 解析 / 材料匹配 / 字段抽取 / 风险规则 / 说明书检索 / 可选解释 |
| 清单 UX | 7 项必备材料勾选进度 |
| 经营画像摘要 | 从材料抽取经营信息卡（非信用评分） |
| 补件对比 | 预审 v1 / v2 得分与缺失项变化追踪 |
| 规则问答 | 说明书切块检索，回答带章节/规则 ID |
| 数据与隐私 | 可点开的用户协议、隐私政策；默认不发送第三方模型 |

---

## 技术架构

```text
React 工作台  ──REST──▶  FastAPI Agent 编排
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                ▼
         工具层            规则引擎         说明书知识库
    parse/match/extract   M01–M07 / R-01–R-09  章节检索
    risk/retrieve/explain
                              │
                     可选 LLM（仅润色解释/问答）
                     无 Key 时完整降级
```

设计原则：**规则引擎判定「缺不缺、触不触发」；Agent 负责编排与工具调用；模型可选，只负责把结果说清楚。**

- **前端**：React 19 + TypeScript + Vite
- **后端**：FastAPI。工具接口见 `GET /api/agent/tools`
- **数据**：100% 模拟材料与模拟产品说明书

---

## 快速启动

### 1. 后端

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

自测：

```bash
python tests/test_cases.py      # 三套官方演示案
python tests/test_eval_set.py   # 约 20 个合成评测案 + 检索
```

API 文档：http://127.0.0.1:8000/docs

### 2. 前端

```bash
cd frontend
npm install
npm run dev
```

打开：http://127.0.0.1:5173  
评委可点「评委演示通道（一键进入）」，无需自行注册。

可选：在仓库根目录 `.env` 配置 `LLM_API_KEY` 后，解释层与未命中 FAQ 的问答会调用 OpenAI 兼容接口。不配置也能完整演示。

---

## 演示脚本（约 3 分钟）

1. 登录页点「评委演示通道」  
2. 进入「预审」→ 加载 **缺件案** → 开始预审  
3. 展示工具调用记录、清单 4/7、缺失三项  
4. 加载 **齐全案** → 点「补件后复检」  
5. 「对比」页看分数上升  
6. 「规则」问：流水要几个月？看章节引用  
7. 「合规」打开隐私政策，强调不审批、数据为模拟  

---

## 目录结构

```text
LoanGuard/
├── LICENSE
├── backend/          # FastAPI + Agent 工具/编排/检索
├── frontend/         # React
├── data/
│   ├── rules/        # 模拟产品说明书
│   └── samples/      # 缺件 / 风险 / 齐全
└── docs/
    ├── legal/        # 用户协议、隐私政策
    ├── submission_brief.md
    ├── compliance.md
    └── demo_script.md
```

---

## 数据授权与隐私摘要

- 演示数据均为自编模拟，含【模拟数据】标识  
- 上传材料仅用于当次预审，默认不落盘、不训练、不送第三方模型  
- 配置 LLM 时，报告会写明模型名称与用途；硬规则结论不被模型改写  
- 不查询征信、不定额、不批准/拒绝贷款  
- 全文：`docs/legal/privacy.md`、`docs/legal/terms.md`

---

## 初赛提交材料

方案 PPT 随官网 zip 提交，不纳入本仓库。

| 材料 | 路径 |
|------|------|
| 作品简介 | [`docs/submission_brief.md`](docs/submission_brief.md) |
| 合规说明 | [`docs/compliance.md`](docs/compliance.md) |
| 演示脚本 | [`docs/demo_script.md`](docs/demo_script.md) |
