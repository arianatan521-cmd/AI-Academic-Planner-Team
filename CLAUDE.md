# CLAUDE.md — 项目开发与协作说明（面向 AI 助手）

> 本文档面向在本仓库工作的 AI 编码助手（Claude Code 或其他 Coding Agent），语言通用、不依赖特定工具。人类读者请优先看 `README.md`（项目与启动）和 `app/使用说明.md`（怎么用）。

## 1. 项目是什么

AI Academic Planner：面向商科（经济/金融/管理/会计）本科生的研究生申请智能规划工具。中山大学岭南学院《经济金融 AI 智能体设计与开源》2026 秋期末项目，多人协作，当前处于「最终交付打磨」阶段。

核心交付在 `app/`：**纯前端单文件应用** + 静态 JSON 数据。**没有数据库、没有账号体系、没有云端同步、没有后端服务**，用户数据存在浏览器 localStorage。

> `app/server.py`、`app/requirements.txt`、`.env.example` 是**初版遗留的本地服务**，已被团队弃用，保留仅作历史参考。**不要依赖它们，也不要把功能退回成「需要 server.py」。**

## 2. 架构与模块关系（纯前端）

```
app/index.html（单文件前端，内联 CSS/JS，无构建，唯一入口）
   │
   ├─ 数据：http/https 下 fetch data/programs.json + data/resources_v2.json；
   │        file:// 双击 / 无网络时用内嵌 <script> 兜底副本（294 项目 + 101 资源）
   │
   ├─ 简历/成绩单解析：浏览器内 pdf.js / jszip（app/vendor/ 优先，回退 CDN）
   ├─ 项目库导入导出：SheetJS（xlsx / csv / json，纯前端）
   ├─ AI 顾问：直连厂商（BYOK，Key 存 localStorage pathfinder_v4_ai_key_local）
   └─ 画像/匹配/对比/竞争力/行动规划：纯前端本地计算
```

- **前端**：`app/index.html`（约 2.98 万行 / 2.5MB），单文件、无构建、无第三方前端框架。匹配引擎在 `MATCH-ENGINE-START`/`MATCH-ENGINE-END` 标记之间。
- **数据**：静态 JSON。硕士项目库 `app/data/programs.json`（294 条，150 条录取条件）；拓展资源库 `app/data/resources_v2.json`（101 条）。另有 `data/` 按分类拆分的子包（v4.2.0-submission-v2）。
- **存储**：浏览器 localStorage（画像/收藏/对比/筛选/待办/任务 + AI Key）。

## 3. 关键文件与目录

| 路径 | 作用 | 改动注意 |
|---|---|---|
| `app/index.html` | 前端唯一入口 | 匹配引擎在 `MATCH-ENGINE-START/END` 标记之间；项目库旧字段（截止日期/学费/先修课等）展示与逻辑已全链路清理，资源库截止日期逻辑独立保留 |
| `app/data/programs.json` | 294 硕士项目 | 顶层 `{_meta, programs}`。字段以「本地核查版 3.0」表为准：`tuition`/`notes`/`prerequisites`/`application_deadline` 已按表外信息移除；`description` 只含表内信息（境外=地区·层次·学院，国内=再加 2026 复试线与三科单科线）；`official_url` 与核查链接同值，国内 8 条另带官网二级页链接；ID 按分区连续编号、行序与 3.0 表一致 |
| `app/data/resources_v2.json` | 101 拓展资源 | 顶层 `{_meta, records}` |
| `app/tests/match-engine.test.js` | 匹配算法 v3.0 单测（20 项） | 从 index.html 抽取引擎代码 |
| `app/tests/match-v4.test.js` | v4.0 第三层单测（15 项） | 同上 |
| `app/tests/match-v5.test.js` | v5.0 第二轴单测（13 项） | 同上 |
| `app/tests/match-score-status.test.js` | 成绩状态（正式/预期）单测（12 项） | 同上 |
| `MATCH-V4-DESIGN.md` / `MATCH-V5-DESIGN.md` | v4.0 / v5.0 设计说明 | 算法公式与参数权威来源 |
| `MATCH-V4-VALIDATION.md` / `MATCH-V5-VALIDATION.md` | v4.0 / v5.0 验证文档 | 回归、敏感性、人工抽检 |
| `app/vendor/` | 离线 JS 库（jszip / pdf.js） | 浏览器内解析 PDF/DOCX 用 |
| `app/server.py` | **历史遗留，已弃用** | 勿依赖、勿维护 |
| `data/<分类>/数据/` | 各分类资源子包 | 字段**只增不改**（见 §6） |
| `DATA.md` | 字段字典 + 质量陷阱 + D1–D17 决策 | 数据事实的权威来源 |
| `Pathfinder_AI_修改版_WorkBuddy/` | **历史 v3 原型**（7 个演示项目） | 不要以它为准；主应用是 `app/` |
| `archive/` | 归档（15 个 HTML 原型 + 旧 server） | 只移放、不删除 |

## 4. 数据加载（改前端前必读）

1. **项目库**：http/https 下 `fetch('data/programs.json')` → 成功用文件；失败或 file:// 时回退 localStorage 导入数据，再回退 `BUILTIN_DB`（`<script id="programs-data">` 内嵌副本，294 条）。
2. **资源库**：http/https 下 `fetch('data/resources_v2.json')` → 成功用文件；失败或 file:// 时回退 `EMBEDDED_RESOURCES`（`<script id="resources-data">` 内嵌副本，101 条）。

**结论**：index.html 内嵌了完整的 294 + 101 兜底副本，所以双击 `file://` 也能浏览/匹配；http 模式优先读独立 JSON 文件。

**更新数据时的坑**：`data/programs.json` 与 `data/resources_v2.json` 既被 `fetch` 加载，又各有一份内嵌副本在 index.html 里。**改了 JSON 文件必须同步更新 index.html 里的 `<script id="programs-data">` / `<script id="resources-data">` 副本**，否则 http 模式与 file:// 模式数据不一致。

## 5. 运行 / 测试 / 调试

```bash
# 使用：双击 app/index.html，或部署到 GitHub Pages（.github/workflows/pages.yml 部署 app/）
# 开发：跑匹配算法单测（仓库根目录，需要 Node.js）
node app/tests/match-engine.test.js   # v3.0（20 项）
node app/tests/match-v4.test.js       # v4.0（15 项）
node app/tests/match-v5.test.js       # v5.0（13 项）
node app/tests/match-score-status.test.js  # 成绩状态（12 项）
```

- 无构建步骤，改完 `index.html` 刷新浏览器即可。
- 简历解析依赖的 pdf.js/jszip 优先读 `app/vendor/`，读不到回退 CDN；完全离线可运行。

## 6. 重要业务逻辑与约定

- **匹配引擎 v5.0（三层 + 第二轴）**：第一层 A/B/C/X 适配性判断（要素化，不以分数为主）；第二层五维竞争力评分（S + Coverage，仅在同一适配等级内排序）；第三层推荐决策（v4.0：标准化差异 z、相对要求优势 D_i、名额冲刺 5/匹配 8/保底 5 上限 18、候选池、帕累托实验）；第二轴项目严格度（v5.0：同体系分位、二维象限优选/稳妥/匹配/冲刺，匹配名额内优先优选象限）。代码在 `app/index.html` 的 `MATCH-ENGINE-START/END` 标记之间；四套单测都用 `new Function` 从 index.html 抽取这段做纯规则回归（v3.0 20 项 / v4.0 15 项 / v5.0 13 项 / 成绩状态 12 项；前三套另做 294 条全量扫描）。设计见 `MATCH-V4-DESIGN.md` / `MATCH-V5-DESIGN.md`，验证见 `MATCH-V4-VALIDATION.md` / `MATCH-V5-VALIDATION.md`。**改引擎必须同步改测试并全部 `node` 跑通**。
- **简历解析（浏览器内）**：`extractTextLocal` 支持 PDF（pdf.js）/ DOCX（jszip）/ TXT；**旧 `.doc` 不支持**，会提示另存 `.docx`/TXT。字段匹配在 `matchFieldsLocal`，成绩单课程提取在 `extractCoursesLocal`。
- **数据字段「只增不改」**：原始字段保留，新增规范化字段（`target_majors_normalized`、`country`、`degree_level`、`gpa_rules`、`skill_requirements` 等，见 `DATA.md` §8 D1–D17）只追加、不覆盖原字段（`target_majors`、`region`、`fee`、`skills_requirement` 等 deprecated 兼容字段仍保留）。
- **项目库导入（SheetJS）**：Excel 需两个工作表 `项目基本信息` 与 `录取条件`（第二个可无）；必需列 `id/university/program_name/region/degree/field/verification_status`；地区枚举 `UK/US/SG/HK/CN/EU/CA/AU/KR/MO`；核验状态 `Verified/Pending/Outdated`；条件类型 `gpa/english/major/quant/gre`。CSV 单表，条件放 `conditions_json` 列。
- **国内项目展示口径**：详情页「官方招生要求」只显示复试线（总分）＋政治/外语/业务课单科线＋学制，不显示 GPA/语言/GRE/学术背景；头部副标题为「层次 · 地区 · 学院 · 学位」；匹配卡片信息行为「地区（表内城市）· 学位 · 学制 · 复试线 · 达线比」（未填四科预估分时按默认 354 分并标注）；匹配分析里国内走专属「达线分析（国内统考）」块（`domAnalysisHtml`：达线比拆解 + 单科线对照 + 可评分维度），海外五维/严格度块对国内不渲染；管理类联考（复试线 < 250）按表原样展示单科线并加注说明。相关解析函数：`domLineOf` / `domSubjectLines` / `domProfileParts`。
- **项目库旧字段全链路清理（2026-12-22）**：国内与境外项目库均不得出现 `application_deadline` / `tuition` / `notes` / `prerequisites` 等表外字段；前端推荐卡「截止 / Deadline」行与标签、详情页「申请截止日期」行、更多筛选「截止月份」及过滤逻辑、对照组与导出对比表「学费 / 先修课程 / 截止日期」行、项目库导出列与数据适配层相关引用、背景判定对 `prerequisites` 的依赖均已移除。**拓展资源库（101 条）自身的 `deadline` 逻辑属另一套数据，独立保留，勿一并删除。** 清理明细见 `DATA.md` §11.7。
- **localStorage 持久化**：画像/经历/课程/收藏/对比/筛选/任务勾选/近期行动都存在浏览器本地；「导出全部数据」得到不含 API Key 的 JSON，可换电脑恢复。

## 7. 改代码的约束

1. **改匹配引擎** → 同步更新对应单测（`match-engine.test.js` / `match-v4.test.js` / `match-v5.test.js` / `match-score-status.test.js`），并跑全部四套确认全绿。
2. **改数据 JSON** → 同步更新 index.html 内嵌副本（`<script id="programs-data">` / `<script id="resources-data">`，见 §4），并更新对应 `manifest.json`/`schema.json` 与 `DATA.md`。
   - 项目库（294 条）另有一条硬口径：**以「本地核查版 3.0」表为唯一标准**，逐条逐字段对齐；表内没有的信息不得入库，也不得回填已删除的字段（`tuition` / `notes` / `prerequisites` / `application_deadline`、描述里的招生计划/学费等），前端展示/筛选/导出/对比与数据适配层也不得残留旧字段引用；ID 按分区连续编号、行序与 3.0 表一致（增删记录须同步重编）；改完同步 `_meta.source`、`_meta.sourceFile`、`_meta.lastUpdated`。
   - 两条数据源不一致时（`programs.json` vs index.html 内嵌副本），以文件 JSON 为准重刷内嵌副本，避免 http 模式与 file:// 模式看到不同数据。
3. **不要**引入构建步骤、第三方前端框架、npm 依赖、数据库、账号体系或后端服务——会破坏「单文件无构建、纯前端即用」。
4. **不要**把规划中/占位功能描述成已实现；`Pathfinder_AI_修改版_WorkBuddy/`、`app/server.py` 都是历史遗留，不要以它们的行为为准，也不要重新引入 server.py。
5. **commit 格式**：`[成员N] 简述做了什么 YYYY-MM-DD`（详见 `CONTRIBUTING.md`）。

## 8. 安全红线

- ❌ 严禁在代码里硬编码 API Key（`sk-` 开头字符串）。
- ✅ AI Key 只存在**用户自己的浏览器 localStorage**（BYOK，AI 直连厂商），不进仓库、不进日志、不随备份导出。
- ⚠️ 换浏览器/隐私模式 localStorage 会丢，属预期；不要把这把 key 写进任何日志或导出文件。

## 9. 协作约定

- 分工与个人工作区见 `members/成员3/README.md`（成员 3）、`members/成员1/`。
- 提交规范、数据入库流程、PR/审核约定见 `CONTRIBUTING.md`。
- AI 交互日志归档规则见 `members/成员3/过程记录/AI交互记录/_索引.md`（阶段化归档，勿覆盖旧文件）。
