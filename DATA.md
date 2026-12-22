# DATA.md — AI Academic Planner 数据索引与质量核查

> 核查日期：2026-12-05  
> 详细核查底稿：`...\history-resources\AI_Academic_Planner_Final_Accepted`（过程文件）  
> 正式提交版（D2）：`...\AI_Academic_Planner_Final_Submission`；完整母版：`...\history-resources\final_master`  
> 核查方式：逐文件读取 JSON / CSV / Schema / Provenance / 变更日志；只读，未修改任何原始数据。  
> 标记约定：**[实测]** = 直接从文件读取或统计得到；**[推断]** = 基于字段值按规则推导；**[待确认]** = 现有数据无法确认，需人工决策或外部核验。

> **本仓库路径对照（2026-12-16 更新）**：本文档的字段字典（§4）、数据质量陷阱（§5）、人工决策记录（§8 D1–D17）与验证声明（§10）仍是权威，继续适用。但 §1/§2 中提到的 `AI_Academic_Planner_Final_Submission`、`history-resources/final_master`、`AI_Academic_Planner_Final_Accepted`、`data/master` 等路径是**核查时的飞书导出工作目录，不在本仓库内**。本仓库实际数据位于 `data/<分类>/数据/`（业务数据，v4.2.0-submission-v2）与 `data/<分类>/数据来源/`（溯源与快照）。下文 `version_basis` 即 v4.1.0-submission，规范化产出即 v4.2.0-submission-v2。

> **2026-12-22 更新（硕士项目库）**：本文 §1–§10 的对象是「拓展资源库（101 条）」。另一套数据「硕士项目库（`app/data/programs.json`，294 条）」已于 2026-12-22 按本地核查版 **xlsx 3.0** 完成逐条对齐（表内字段 0 处差异），并删除全部表外派生信息（学费、备注、初试科目、申请截止日期、描述里的招生计划/学费等叙述），同时清理前端展示/筛选/导出/对比层的旧字段引用、重编连续 ID 与行序。字段对照、删除清单、保留字段与二次审核记录见 **§11 附录**，本节以下内容不涉及项目库。

> **2026-12-05 已拍板（摘要）**：D1 数据集定位为科研/竞赛/实习/语言考试的拓展性数据库；D2 正式提交版为 `AI_Academic_Planner_Final_Submission`（4 个独立子包，v4.1.0-submission），`history-resources/final_master` 为完整母版；`AI_Academic_Planner_Final_Accepted`、`data/master` 等为过程文件。Accepted 与 Submission 仅 `LANG-004` 的 `fee`/`fee_currency`/`verification_notes` 不同。完整决策见 §8。

---

## 目录

- [0. 先看结论（TL;DR）](#0-先看结论tldr)
- [1. 路径、版本与核查边界](#1-路径版本与核查边界)
- [2. 文件与表总览](#2-文件与表总览)
- [3. 主键与表间关联](#3-主键与表间关联)
- [4. 字段字典](#4-字段字典)
- [5. 数据质量陷阱](#5-数据质量陷阱)
- [6. 字段与项目核心功能](#6-字段与项目核心功能)
- [7. 七项覆盖度自检](#7-七项覆盖度自检)
- [8. 人工决策记录（2026-12-05）](#8-人工决策记录2026-12-05)
- [9. 清单之外值得关注的问题](#9-清单之外值得关注的问题)
- [10. 验证声明](#10-验证声明)
- [11. 附录：硕士项目库（294 条）字段口径与 3.0 对齐记录](#11-附录硕士项目库294-条字段口径与-30-对齐记录)

---

## 0. 先看结论（TL;DR）

1. **[实测]** 本版共 **101 条记录**：科研 31、竞赛 22、实习 37、语言/标准化考试 11；`id` 唯一，四类分类文件与 `all_resources.json` 的记录集合完全一致（0 条差异）。
2. **[实测]** 101 条全部是“**资源/机会**”记录，不是“**商科硕士项目**”记录。`schema.json` 中没有院校、硕士项目、招生要求、录取结果、用户画像等实体。
3. **[实测]** 仅 **63/101** 条同时具备 `target_majors`、`target_years`、`academic_requirements`、`graduate_application_value`、`preparation_suggestions` 这 5 个匹配相关字段；**phase1/phase2 的 30 条记录对 9 个扩展字段全部为空（清单见 §5.3）**。
4. **[实测]** 数据中没有录取结果、录取概率、录取者背景分布等监督学习标签。`status_code` 是“资源开放状态”，`availability` 是“资源推荐可用性”，`quality_grade` 是“数据质量等级”，三者都不能当作录取预测标签。
5. **[实测]** 发现 2 类 Schema 违规：`INT-204.source_type` 使用了枚举外的值；`INT-309`、`INT-310` 的 `requirements` 为 `null`，违反 `array + minItems=1`。
6. **[推断]** 按 `target_majors` 显式出现的商科专业词统计：**47/101** 条明确覆盖商科方向；**30/101** 条没有任何 `target_majors`，无法判断；其余 **24/101** 条显式标注为非商科方向。

**一句话定位（D1 已拍板）：这是一套面向商科的“科研/竞赛/实习/语言考试拓展性资源数据库”，不是“商科硕士项目库”。** 它能支持资源推荐与准备建议，但不能单独完成“硕士项目匹配、录取竞争力评估”。

---

## 1. 路径、版本与核查边界

### 1.1 实际路径

| 角色 | 路径 | 说明 |
|---|---|---|
| **本仓库实际数据（v4.2.0-submission-v2）** | `data/<科研\|竞赛\|实习\|语言考试>/数据/` | 业务数据：`all_resources.json`/`all_resources.csv`、分类 JSON、`schema.json`、`manifest.json`；`数据来源/` 为 `provenance.json` 与快照。上表其余为核查时的外部工作目录，不在本仓库内 |
| **正式提交版（D2）** | `...\AI_Academic_Planner_Final_Submission\` | v4.1.0-submission；4 个独立子包：科研 31、竞赛 22、实习 37、语言考试 11；每包可单独上传 |
| **完整母版** | `...\history-resources\final_master\` | v4.1.0-submission；101 条全量；与 Submission 四包并集逐条相同 [实测] |
| 本次核查对象 / 过程文件 | `...\history-resources\AI_Academic_Planner_Final_Accepted\` | v4.0.0-accepted；与 Submission 仅 `LANG-004` 的 3 个字段不同 [实测] |
| 旧版主数据 | `...\history-resources\data\master\` | v1.0.0，2026-12-02，101 条；与 Accepted 的 63/101 条记录不同 |
| Dataset 副本 | `...\history-resources\AI_Academic_Planner_Dataset\data\master\` | 其 `all_resources.json` 与 `data/master/all_resources.json` 逐对象比较相同 [实测] |

> **D2 版本对照 [实测]**：`AI_Academic_Planner_Final_Submission` 与 `Accepted` 的 101 个 `id` 完全相同，**100/101 条记录完全一致**，只有 `LANG-004` 不同：Submission 的 `fee`、`fee_currency` 为 `null`，`verification_notes` 改为“不保留具体当前费用；275 USD 仅为历史第三方口径”。因此本文档除 `fee`/`fee_currency` 非空数从 **14 变为 13** 外，其余计数与关系对 Submission 同样适用。
>
> **路径更正 [实测]**：任务说明中提到的 `data/schema.json`、`data/master/manifest.json`、`data/master/all_resources.json` **不在** `AI_Academic_Planner_Final_Accepted/` 内；该目录是扁平包，只有根级 `schema.json`、`manifest.json`、`all_resources.json` 等。`data/master/*` 实际位于 `history-resources/data/master/`，是旧版 v1.0.0；正式提交请使用 Submission 或 `final_master`。

### 1.2 版本谱系（不要混用）

```
AI_Academic_Planner_资源数据库_第一批/
├─ AI_Academic_Planner_Final_Submission/  ← 正式提交版 v4.1.0-submission；4 个独立子包
└─ history-resources/
   ├─ final_master/                       ← 完整母版 v4.1.0-submission；101 条；与 Submission 并集 0 差异 [实测]
   ├─ AI_Academic_Planner_Final_Accepted/ ← 本次核查对象/过程文件 v4.0.0-accepted；与 Submission 仅 LANG-004 不同
   ├─ data/                               ← 旧版 v1.0.0；2026-12-02；101 条；与 Accepted 63 条不同
   │  ├─ schema.json                      ← 与 Accepted/Submission 的 schema.json SHA256 完全相同 [实测]
   │  └─ master/{all_resources,manifest,provenance,...}.json
   ├─ AI_Academic_Planner_Dataset/data/   ← 同一套 data/master 结构；all_resources 与 data/master 相同 [实测]
   ├─ AI_Academic_Planner_Final/          ← 历史版本
   ├─ AI_Academic_Planner_Final_Round2/   ← 历史版本
   ├─ AI_Academic_Planner_Final_Round3/   ← 历史版本
   └─ AI_Academic_Planner_Final_Release/  ← Accepted 的上游版本
```

**[实测] 版本差异证据**：`data/master/all_resources.json`（v1.0.0）与 Accepted 的 `all_resources.json` 相比：

- 101 个 `id` 完全相同，无新增/删除记录；
- **63/101 条记录至少有一个字段不同**；
- 差异涉及 **33 个字段**，高频字段：`verification_notes` 63、`verified_at` 41、`status` 31、`status_code` 22、`deadline` 17、`description` 16、`eligibility` 15、`fee` 12、`availability` 12。
- `schema.json` 两份 SHA256 相同；可以共享 Schema，**但不能共享记录**。

> **使用规则（D2）**：正式提交/上传用 `AI_Academic_Planner_Final_Submission/` 的四个子包；需要 101 条全量视图用 `history-resources/final_master/all_resources.json`。`Accepted` 与 `data/master` 只作过程/历史对照；不要把 `data/master/all_resources.json` 与 Accepted 的 `provenance.json`、`acceptance_change_log.json` 拼在一起用。

### 1.3 本次实际读取的文件

`AI_Academic_Planner_Final_Accepted/` 下 11 个文件全部读取：

| 文件 | 读取方式 | 用途 |
|---|---|---|
| `all_resources.json` | `json.load` | 全量 101 条；顶层 `{meta, records}` |
| `research.json` | `json.load` | 31 条；裸数组 |
| `competitions.json` | `json.load` | 22 条；裸数组 |
| `internships.json` | `json.load` | 37 条；裸数组 |
| `language_tests.json` | `json.load` | 11 条；裸数组 |
| `all_resources.csv` | `csv.DictReader` | 101 数据行 × 67 列；UTF-8 BOM |
| `provenance.json` | `json.load` | 101 条溯源；顶层 `{meta, records}` |
| `acceptance_change_log.json` | `json.load` | 48 条字段级变更动作 |
| `schema.json` | `json.load` | 64 个属性、20 个必填字段 |
| `manifest.json` | `json.load` | 19 个顶层键的文件索引与统计 |
| `README.md` | 文本读取 | 验收说明；其数字已与数据核对（见 §9.7） |

> **D2 补充读取 [实测]**：为确认正式提交版，另行读取了 `AI_Academic_Planner_Final_Submission/科研|竞赛|实习|语言考试` 四组 `all_resources.json`、分类 JSON、`manifest.json`、`schema.json`、`provenance.json`，以及 `history-resources/final_master/all_resources.json`。结论见 §1.1 与 §8 D2。

---

## 2. 文件与表总览

### 2.1 总览表

下表为 **Accepted（过程文件）** 的 11 个文件；正式提交版 Submission 的结构见本节末说明。除 `LANG-004` 外，两者记录相同。

| 文件/表 | 结构 | 记录数 | 字段数 | 观测单位 | 主键 | 时间范围 |
|---|---|---:|---:|---|---|---|
| `all_resources.json` | `{meta, records}` | 101 | 64 个可能字段；单条 28–42 个 | 1 条资源/机会 | `id` | 核验 2026-12-02/03；截止日 2026-02-13 ~ 2027-04-23 |
| `research.json` | 裸数组 | 31 | 40 个可能字段；单条 28–40 个 | 1 个科研机会/项目 | `id` | 核验 2026-12-02/03；`deadline` 19 条有值 |
| `competitions.json` | 裸数组 | 22 | 42 个可能字段；单条 30–41 个 | 1 个竞赛（年度/届次） | `id` | 报名/比赛日期 2026-03-01 ~ 2027-10-21；`deadline` 10 条有值 |
| `internships.json` | 裸数组 | 37 | 44 个可能字段；单条 32–41 个 | 1 个实习机会；含机构级与岗位级 | `id` | 核验 2026-12-02/03；`deadline` 9 条有值 |
| `language_tests.json` | 裸数组 | 11 | 43 个可能字段；单条 32–42 个 | 1 种考试 | `id` | `deadline` 0 条有值；费用生效日 6 条有值 |
| `all_resources.csv` | 表格 | 101 数据行 + 表头 | 67 列 | 1 行 = 1 条资源 | `id` | 与 `all_resources.json` 同行序 |
| `provenance.json` | `{meta, records}` | 101 | 13 | 1 条资源溯源 | `id` | `generated_at` 2026-12-02；`last_modified_at` 2026-12-03 |
| `acceptance_change_log.json` | 数组 | 48 | 9 | 1 个字段的 1 次修改动作 | 无单列主键；`(record_id, field_name)` 唯一 | 全部 `2026-12-03T00:00:00+08:00` |
| `manifest.json` | 单个对象 | — | 19 个顶层键 | 数据集元数据 | 无 | 2026-12-03 |
| `schema.json` | JSON Schema 对象 | — | 64 个属性、20 个 required | 字段结构定义 | 无 | 未标日期 |
| `README.md` | 文档 | — | — | 说明文档；非数据表 | 无 | 审计基准日 2026-12-03 |

> **正式提交版的结构 [实测]**：`AI_Academic_Planner_Final_Submission` 不是单一扁平平包，而是 4 个独立子包（科研/竞赛/实习/语言考试）。每个子包都含自己的 `all_resources.json`（`{meta, records}`）、`all_resources.csv`、分类 JSON/CSV、`schema.json`、`manifest.json`、`provenance.json`、`README.md`。子包记录数分别为 31/22/37/11；四包并集与 `final_master/all_resources.json` 逐条相同（0 差异）。除 `LANG-004` 外，记录内容与上表 Accepted 相同。

### 2.2 观测单位与“行数”注意事项

- **1 条记录 = 1 个资源/机会**，不是 1 所高校、1 个硕士项目、1 个用户。科研 = 1 个科研机会；竞赛 = 1 个年度/届次竞赛；实习 = 1 个实习机会；语言考试 = 1 种考试。
- **实习记录粒度不统一 [实测]**：既有机构级招聘入口（如 `INT-306`“中信证券总部 2026 日常实习生招聘（机构级入口）”），也有岗位级记录（如 `INT-309`、`INT-310`）。不能按 `organization` 或 `official_url` 去重，否则会丢失岗位级记录。
- **JSON 不是固定列宽 [实测]**：四个分类 JSON 的每条记录字段数不同（例如 `research.json` 单条 28–40 个字段，4 种键集合；`internships.json` 单条 32–41 个字段，3 种键集合）。CSV 才是固定 67 列。
- **`all_resources.json` 的顺序不是按类别分组 [实测]**：实际顺序是按来源阶段分块，再按类别排列：phase1（科研 5、竞赛 5、实习 4、语言 4）→ phase2（3/2/5/2）→ phase3（14/11/18/5）→ phase4（9/4/10/0）。CSV 与其行序一致。需要按类别展示时请显式排序。
- **`all_resources.json` 的 `meta` 不是记录 [实测]**：`meta` 有 14 个键；`records` 才是 101 条记录。`provenance.json` 同理，`meta` 有 5 个键。

---

## 3. 主键与表间关联

### 3.1 主键定义

| 表 | 主键 | 唯一性 | 说明 |
|---|---|---|---|
| 四个分类 JSON | `id` | 101/101 唯一，无重复 [实测] | 格式为 `RES/COM/INT/LANG` 前缀 + 3 位数字，全部通过 |
| `all_resources.json` | `id` | 101/101 唯一 [实测] | 四类合并后仍唯一 |
| `all_resources.csv` | `id` | 101/101 唯一；与 JSON ID 集合一致 [实测] | 每行一条资源 |
| `provenance.json` | `id` | 101/101 唯一；与主数据 ID 集合一致 [实测] | 1:1 溯源 |
| `acceptance_change_log.json` | 复合键 `(record_id, field_name)` | 48 条中无重复 [实测] | 不是资源表；`record_id` 是外键 |
| `manifest.json` / `schema.json` | 无 | — | 元数据/结构定义，不是观测表 |

### 3.2 关联图

```
research.json ─────┐
competitions.json ─┤
internships.json ──┼── 按 id 并集 ──→ all_resources.json ──→ all_resources.csv
language_tests.json┘                       │
                                           ├── 1:1  by id ──→ provenance.json
                                           └── 1:N  by record_id ──→ acceptance_change_log.json
```

### 3.3 关联键与粒度

| 关系 | 连接键 | 基数 | 粒度/说明 |
|---|---|---|---|
| 分类 JSON ↔ `all_resources.json` | `id` | 1:1 | 四个分类文件的记录与 `all_resources.records` 逐对象完全相等（0 条差异）[实测] |
| `all_resources.json` ↔ CSV | `id` | 1:1 | CSV 的 101 个 ID 集合与顺序均与 JSON 一致；CSV 额外带 `source_phase`、`original_file`、`original_id` 三列 [实测] |
| `all_resources.json` ↔ `provenance.json` | `id` | 1:1 | 101 个 ID 完全匹配；`official_url`、`source_urls`、`verified_at`、`quality_grade`、`availability`、`status_code` 六项与主数据 **0 差异** [实测] |
| `all_resources.json` ↔ `acceptance_change_log.json` | `record_id` → `id` | N:1 | 48 条动作覆盖 8 条记录；同一 `(record_id, field_name)` 无重复 [实测] |
| `provenance.archive_file` → 归档文件 | 文件路径 | N:1 | 15 个不同路径，全部在 `history-resources/data/archive/...` 下存在（0 缺失）[实测]；但均不在 `Final_Accepted/` 包内 |

### 3.4 不能用于关联的字段

- `organization`：同一机构有多条记录（如中金、广发、招商证券），不是唯一键。
- `official_url`：**不唯一 [实测]**。`https://job.gf.com.cn/` 对应 3 条记录；`https://wecruit.hotjob.cn/SU629dbc0c0dcad452299bc0f7/pb/school.html` 对应 2 条记录。按 URL 去重会把岗位级记录误删。
- `name`：101 条无完全重名 [实测]，但名称是自由文本，不能替代 `id`。
- `target_majors`、`region`、`target_years`：均为自由文本/数组，值不唯一且口径不统一，不能当连接键。

---

## 4. 字段字典

> 下表覆盖 `schema.json` 的全部 **64 个属性**。`非空/101` 是 101 条记录中该字段非 `null`、非空字符串、非空数组的计数；不是“字段存在”计数。

### 4.1 通用必填字段（20 个，所有记录都有）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `id` | 资源唯一编号 | string，`RES/COM/INT/LANG` + 3 位数字 | 101 | 主键；前缀对应四类 |
| `category` | 资源类别 | enum：`research` / `competition` / `internship` / `language_test` | 101 | 只有 4 类，没有“硕士项目”类 |
| `name` | 资源名称 | string | 101 | 竞赛含年度/届次；实习含岗位名 |
| `organization` | 主办/招聘机构 | string | 101 | 非唯一；同机构多条 |
| `description` | 资源说明 | string | 101 | 自由文本 |
| `target_audience` | 目标人群 | string | 101 | 自由文本，常与学历/年级混写 |
| `eligibility` | 资格条件 | array<string>，minItems=1 | 101 | 全部非空；但含投递方式等非资格信息（约 20 条，README 自述） |
| `requirements` | 申请材料/要求 | array<string>，minItems=1 | 99 | **INT-309、INT-310 为 `null`，Schema 违规** |
| `application_method` | 申请方式 | string | 101 | 自由文本 |
| `deadline` | 截止日期 | string(nullable)，`YYYY-MM-DD` | 38 | 63 条为 null；格式全部合法 |
| `status` | 状态说明 | string | 101 | **自由文本，97 种不同取值**；只用于展示，不要用于筛选 |
| `status_code` | 机读状态 | enum：`open` / `upcoming` / `closed` / `rolling` / `unknown` | 101 | 筛选应使用此字段 |
| `official_url` | 官方链接 | string(uri) | 101 | 全部为 http(s) 前缀；未做完整 RFC3986 校验 |
| `source_urls` | 来源链接 | array<string(uri)>，minItems=1 | 101 | 全部非空 |
| `source_type` | 来源类型 | enum：`官方` / `权威机构` / `辅助` | 101 | **INT-204 越界**：`官方转载（高校就业指导中心代发官方简章）` |
| `verified_at` | 核验日期 | string，`YYYY-MM-DD` | 101 | 全部为 2026-12-02 或 2026-12-03 |
| `verification_notes` | 核验说明 | string | 101 | 长文本，记录来源页面与不确定项 |
| `applicability` | 适用性说明 | string | 101 | 101 种不同文本；是判断“适合谁”的主要文本依据 |
| `quality_grade` | 数据质量等级 | enum：`A` / `B` / `C` | 101 | 本版 A 66、B 35、C 0；**D12 已定义标准为“来源可靠度”**，但当前 A/B 与 `source_type` 不完全一致（见 §8.8） |
| `availability` | 推荐可用性 | enum：`可直接推荐` / `有条件推荐` / `仅供参考` | 101 | 本版 15/26/60；不是“用户匹配度” |

### 4.2 通用可选字段（3 个）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `region` | 地区 | string | 101 | **53 种不同取值**，粒度混杂：`中国`、`中国北京`、`中国（北京、上海、深圳等）`、`全球/中国大陆` |
| `language` | 项目/岗位语言 | string | 101 | **15 种取值**；`中文/英语`、`中文/英文`、`英语/中文` 同义不同写 |
| `undergraduate_eligible` | 是否本科生可申请 | boolean\|null | 31 | **只有科研记录有值，且 31 条全为 true**；与实习的 `accepts_undergraduate` 重复 |

### 4.3 第三/四阶段扩展字段（10 个）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `target_majors` | 目标专业 | array<string> | 71 | **69 种取值**；`数学` / `数学与统计` / `统计学` / `数学与应用数学` 等未归一；30 条缺失 |
| `target_years` | 目标年级/届别 | string\|null | 70 | **51 种自由文本**；`2027届毕业生`、`本科生为主`、`大二至大四、研究生` 等不可直接比较 |
| `academic_requirements` | 学术要求 | string\|null | 63 | 44 种取值；大量为“以岗位为准”“无明确GPA门槛” |
| `skill_requirements` | 技能要求（数组版） | array<string> | 70 | 127 种取值；与实习的 `skills_requirement` 重复 |
| `experience_requirements` | 经历要求 | string\|null | 69 | 自由文本 |
| `nationality_restrictions` | 国籍/身份限制 | string\|null | 25 | 仅部分记录明确 |
| `financial_support` | 资助情况 | string\|null | 66 | 自由文本；与 `fee` 不是同一概念 |
| `preparation_suggestions` | 准备建议 | array<string> | 71 | 适合 LLM 生成规划，但非结构化 |
| `graduate_application_value` | 升学价值说明 | string | 71 | 定性判断，不是录取概率/标签 |
| `job_type` | 岗位类型 | string\|null | 28 | 仅实习使用 |

### 4.4 科研专属字段（5 个）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `research_field` | 研究领域 | array<string> | 31 | 仅科研；值如经济学、金融学、数据科学、计算机科学 |
| `duration` | 时长 | string\|null | 39 | 科研 30 + 实习 9；**同名跨类，单位/含义不同** |
| `funding` | 资助情况 | string\|null | 28 | 自由文本；与 `financial_support` 部分重叠 |
| `gpa_requirement` | GPA 要求 | string\|null | 11 | 其中 9 条含数字，但量表不一：4.0/5.0、4.0 制、百分制、排名 |
| `language_requirement` | 语言要求 | string\|null | 24 | 科研 23 + 实习 1；仅 2 条含具体分数（IELTS/TOEFL） |

### 4.5 竞赛专属字段（8 个）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `field` | 学科/领域 | array<string> | 31 | **竞赛 22 + 实习 9**；同名跨类，竞赛是学科、实习是行业/职能 |
| `team_size` | 队伍规模 | string\|null | 22 | 自由文本，可能含“3人/队” |
| `format` | 比赛形式 | string\|null | 22 | 线上/线下/混合等自由文本 |
| `registration_time` | 报名时间 | string\|null | 20 | **不是日期字段**；含“2026 年 7–9 月”“由本地 CFA Society 组织”等 |
| `competition_start` | 比赛开始 | string\|null | 14 | 值可为 `2026-05`、`2027-10-18` 等不完整日期 |
| `competition_end` | 比赛结束 | string\|null | 9 | 同上，格式不统一 |
| `awards` | 奖项设置 | string\|null | 20 | 自由文本 |
| `official_registration_url` | 报名链接 | string\|null | 28 | **竞赛 22 + 语言考试 6**；跨类复用 |

### 4.6 实习专属字段（7 个）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `job_title` | 岗位名称 | string | 37 | 机构级记录可能是通用岗位名 |
| `work_location` | 工作地点 | string | 37 | 自由文本，可能多城市 |
| `education_requirement` | 学历要求 | string | 37 | 28 种取值；大量“以具体岗位为准” |
| `major_requirement` | 专业要求 | string\|null | 32 | 29 种取值；常写“以岗位页面为准” |
| `skills_requirement` | 技能要求（字符串版） | string\|null | 34 | **与 `skill_requirements` 重复**；27 条两者同时有值 |
| `accepts_undergraduate` | 是否接受本科生 | boolean\|null | 26 | 实习 24 + 科研 1 + 竞赛 1；25 true、1 false |
| `application_open` | 是否开放申请 | boolean\|null | 31 | 17 true、14 false；与 `status_code` 不是同一维度 |

### 4.7 语言/标准化考试专属字段（11 个）

| 字段 | 中文含义 | 类型 | 非空/101 | 关键说明 |
|---|---|---|---:|---|
| `test_type` | 考试类型 | enum：`language_proficiency` / `graduate_admission` | 11 | 8 个语言类、3 个研究生入学类（GRE General、GMAT、GRE Subject） |
| `is_language_test` | 是否语言考试 | boolean | 11 | **8 true、3 false**；字段名与类别名不完全一致 |
| `test_format` | 考试形式 | string | 11 | 机考/纸笔/线上等 |
| `score_scale` | 分数体系 | string\|null | 11 | 自由文本；如 IELTS 1–9、TOEFL 1–6/0–120、GMAT 205–805 |
| `score_validity_years` | 成绩有效期（年） | number\|null | 8 | 5 条 2 年、3 条 5 年；3 条 null |
| `score_validity_note` | 有效期说明 | string | 6 | 自由文本 |
| `fee` | 费用 | string\|null | 14 / 13 | Accepted 14（语言 9 + 竞赛 3 + 科研 2）；Submission 13（语言 8 + 竞赛 3 + 科研 2，`LANG-004` 为 null）；**含资助金额，不是纯报名费** |
| `fee_currency` | 费用币种 | string\|null | 14 / 13 | Accepted 14；Submission 13（`LANG-004` 为 null）。CNY / USD / CHF / GBP |
| `fee_effective_date` | 费用生效日 | string | 6 | 日期格式；Schema 未限定 pattern |
| `official_score_url` | 成绩/官方说明链接 | string\|null | 11 | 仅语言考试 |
| `preparation_note` | 备考说明 | string\|null | 11 | 自由文本 |

### 4.8 辅助文件字段

**`provenance.json`（13 个字段，101 条）**

| 字段 | 中文含义 | 类型 | 说明 |
|---|---|---|---|
| `id` | 资源 ID | string | 主键，与主数据 1:1 |
| `source_phase` | 来源阶段 | string | `phase1` 18、`phase2` 12、`phase3` 48、`phase4` 23 [实测] |
| `original_file` | 原始文件路径 | string | 如 `data/research.json`、`phase3/data/internships.json` |
| `original_id` | 原始 ID | string | 101 条均与 `id` 相同 [实测] |
| `official_url` | 官方链接 | string | 与主数据 0 差异 |
| `source_urls` | 来源链接 | array<string> | 与主数据 0 差异 |
| `verified_at` | 核验日期 | string | 与主数据 0 差异 |
| `quality_grade` | 数据质量等级 | string | 与主数据 0 差异 |
| `availability` | 推荐可用性 | string | 与主数据 0 差异 |
| `status_code` | 机读状态 | string | 与主数据 0 差异 |
| `archive_file` | 归档副本路径 | string | 15 个不同路径；均在 `history-resources/data/archive/...` 下存在 |
| `last_change_round` | 最近修改轮次 | string | 101 条均为 `R3/final` |
| `last_modified_at` | 最近修改日期 | string | 101 条均为 `2026-12-03` |

**`acceptance_change_log.json`（9 个字段，48 条）**

| 字段 | 中文含义 | 说明 |
|---|---|---|
| `record_id` | 资源 ID | 外键；覆盖 8 条记录 |
| `field_name` | 被修改字段 | 22 个不同字段 |
| `old_value` | 修改前值 | 字符串或 null |
| `new_value` | 修改后值 | 字符串或 null |
| `action_type` | 动作类型 | `update` 43、`clear` 5；无 `delete_record` |
| `deletion_reason` | 修改/清空理由 | 48 条全部非空 [实测] |
| `evidence` | 证据 | 48 条全部非空 [实测] |
| `audit_issue_id` | 审计问题编号 | 48 条全部非空 [实测] |
| `timestamp` | 时间戳 | 全部 `2026-12-03T00:00:00+08:00` |

**`manifest.json`（19 个顶层键）**

| 键 | 含义 |
|---|---|
| `dataset` | 数据集名称 |
| `version` | `4.0.0-accepted` |
| `generated_at` | 2026-12-03 |
| `record_count` | 101 |
| `category_counts` | research 31 / competition 22 / internship 37 / language_test 11 |
| `quality_counts` | A 66 / B 35 / C 0 |
| `availability_counts` | 可直接推荐 15 / 有条件推荐 26 / 仅供参考 60 |
| `status_counts` | open 29 / upcoming 7 / closed 37 / rolling 17 / unknown 11 |
| `files` | 10 个文件的用途与计数（不含 manifest 自身） |
| `relationships` | 四个 JSON/CSV/provenance/change log 的关系声明 |
| `entry_points` | 全量、分类、CSV、Schema、Provenance 入口 |
| `status_code_semantics` | 5 个状态码的中文语义 |
| `availability_semantics` | 3 个推荐级别的中文语义 |
| `notes` | 费用、provenance 同步、语言考试语义说明 |
| `repair_note` | 第一轮修复来源 |
| `round2_note` | 第二轮修复说明 |
| `round3_note` | 第三轮修复说明 |
| `derived_from` | 上游 `AI_Academic_Planner_Final_Release (4.0.0-release)` |
| `acceptance` | 验收结论、审计日期、P1=0、修改字段数、条件、未测试项 |

**`schema.json`**：JSON Schema Draft-07；64 个 `properties`，20 个 `required`；`$id` 为 `https://ai-academic-planner.local/schema/resource-record.schema.json`。它只定义“资源记录”结构，不定义用户、院校、硕士项目、录取结果。

---

## 5. 数据质量陷阱

### 5.1 结构与版本陷阱

1. **顶层结构不一致 [实测]**
   - `all_resources.json`、`provenance.json` 是 `{meta, records}`；
   - 四个分类 JSON 是**裸数组**；
   - `acceptance_change_log.json` 是裸数组；
   - `manifest.json` / `schema.json` 是单个对象。
   - 读取时必须先判断类型，不能统一按 `data["records"]` 取。

2. **`AI_Academic_Planner_Final_Accepted/all_resources.json` 的 `meta` 版本是旧值 [实测]**
   - `meta.version = "4.0.0-release"`；
   - `meta.package = "AI_Academic_Planner_Final"`；
   - 而同一目录 `manifest.json` 的 `version = "4.0.0-accepted"`。
   - **影响**：按 `meta.version` 判断版本会把 Accepted 误判为 Release。以 `manifest.json` 和目录名为准。

3. **`data/master` 是旧版 v1.0.0 [实测]**
   - 与 Accepted 的 63/101 条记录不同，差异涉及 33 个字段；
   - Schema 相同，但记录不能混用。
   - **影响**：用 `data/master/all_resources.json` + Accepted 的 `provenance.json` 会得到“记录与溯源不一致”的假象。

4. **JSON 稀疏、CSV 固定 [实测]**
   - JSON 单条记录字段数 28–42 不等，16 种键集合；
   - CSV 固定 67 列，所有 JSON 字段都有列。
   - **影响**：按“列”理解 JSON 会误判缺失；按 JSON 的字段集合做表结构映射会遗漏。

5. **`all_resources.json` 按来源阶段分块，不按类别 [实测]**
   - 顺序为 phase1 → phase2 → phase3 → phase4，每段内再按科研/竞赛/实习/语言排列；
   - **影响**：直接 `head` 或分页会看到混合类别；需要显式按 `category` 排序。

### 5.2 说明行 / 元数据行陷阱

- **没有 CSV 说明行 [实测]**：`all_resources.csv` 共 102 行 = 1 行表头 + 101 行数据，没有“备注行”“合计行”。不需要跳过任何数据行。
- **`meta` 不是记录 [实测]**：`all_resources.json` 的 `meta`（14 键）和 `provenance.json` 的 `meta`（5 键）都是元数据，不是资源记录。统计行数时只数 `records`。
- **`status` 是“说明”而非状态码 [实测]**：101 条有 97 种不同文本，例如“2027 年度申请开放；官网截止日仅写 February 22（未标年份）……”。它是给人看的说明，不是可枚举状态。
- **`verification_notes`、`applicability` 是长文本说明 [实测]**：`applicability` 101 条 101 种文本，平均 59 字；不能当结构化标签。
- **`acceptance_change_log.json` 是审计日志 [实测]**：48 条是“字段修改动作”，不是 48 条资源；不要与资源表按行合并。

### 5.3 缺失陷阱

| 字段 | 非空/101 | 缺失/101 | 主要影响 |
|---|---:|---:|---|
| `deadline` | 38 | 63 | 63 条无法按截止日期排序/提醒 |
| `target_majors` | 71 | 30 | 30 条无法做专业匹配 |
| `target_years` | 70 | 31 | 31 条无法做年级/届别匹配 |
| `academic_requirements` | 63 | 38 | 38 条无法做学术门槛差距分析 |
| `gpa_requirement` | 11 | 90 | 仅 11 条有 GPA 口径，其中 9 条含数字 |
| `language_requirement` | 24 | 77 | 仅 24 条有语言口径，其中 2 条含具体分数 |
| `accepts_undergraduate` | 26 | 75 | 75 条未明确是否接受本科生 |
| `undergraduate_eligible` | 31 | 70 | 只有科研记录有值，且全为 true |
| `fee` | 14 / 13 | 87 / 88 | Accepted 14；Submission 13（`LANG-004` 为 null） |
| `score_validity_years` | 8 | 93 | 3 个语言考试未填有效期 |
| `requirements` | 99 | 2 | `INT-309`、`INT-310` 为 `null`，Schema 违规 |
| `official_registration_url` | 28 | 73 | 73 条没有单独报名链接，需回 `official_url` 找 |

**30 条“扩展字段全缺”的记录 [实测]**：

- phase1（18 条）：`RES-001`~`RES-005`、`COM-001`~`COM-005`、`INT-001`~`INT-004`、`LANG-001`~`LANG-004`；
- phase2（12 条）：`RES-101`~`RES-103`、`COM-101`~`COM-102`、`INT-101`~`INT-105`、`LANG-101`~`LANG-102`。

这 30 条对 `target_majors`、`target_years`、`academic_requirements`、`skill_requirements`、`experience_requirements`、`nationality_restrictions`、`financial_support`、`preparation_suggestions`、`graduate_application_value` **全部为空**。其中包含 Caltech SURF、Goldman Sachs、Bain、腾讯等常见资源，**不是随机缺失**。

### 5.4 单位 / 口径不一致

1. **GPA 口径不统一 [实测]**
   - 例：`RES-001` 2.0/4.0 与 2.5/4.0；`RES-205` 3.50/4.0 或专业前 10%；`RES-208` CAP 3.2（计算机学院 3.8）；`RES-306` 2.1/3.0；`RES-003` 专业/年级前 20%；`RES-101` 85%（中国申请者）。
   - 存在 4.0 制、5.0 制、百分制、排名制、等级制（B+）、“无明确门槛”混合。
   - **不能直接数值比较**，必须先做量表归一。

2. **语言口径不统一 [实测]**
   - 多数只写“英语”“中英文流利”“英语工作能力（无强制成绩）”；
   - 仅 `RES-101`（IELTS 6.5 / TOEFL 95）和 `RES-102`（TOEFL 72 / IELTS 5.5）含具体分数；
   - 语言考试记录本身有 `score_scale`，但与项目要求不是同一字段。

3. **费用口径不统一 [实测]**
   - `fee` 是自由文本，币种有 CNY / USD / CHF / GBP；
   - `fee_currency` 单独存在，但金额仍嵌在 `fee` 文本里；
   - **`fee` 不是纯报名费**：`RES-209` 是 CHF 3,600 资助/生活津贴；`RES-304` 是 GBP 1,000/年资助总额上限；
   - `INT-214` 的时薪曾被写入 `fee`，本版已清空并移入 `description`（见 `acceptance_change_log.json`）。
   - **影响**：直接对 `fee` 求和/排序会混入资助、时薪、报名费。

4. **时长口径不统一 [实测]**
   - `duration` 同时用于科研（30 条）和实习（9 条）；
   - 值可能是“10 周”“2 个月”“6 个月”“暑期”等，单位不统一。

5. **地区粒度不统一 [实测]**
   - 53 种取值：`中国`、`中国北京`、`中国上海`、`中国香港`、`全球`、`全球/中国大陆`、`全球/中国`、`亚太`、`美国`、`英国伦敦`、`瑞士`、`加拿大` 等；
   - 同一条可能写多个城市/国家。
   - **影响**：`region == "中国"` 会漏掉 `中国北京`、`中国（北京、上海、深圳等）`。

6. **目标年级不统一 [实测]**
   - 51 种文本：`2027届毕业生`、`本科生为主`、`大二至大四、研究生`、`预计2027年9月至2028年7月毕业`、`以岗位为准` 等；
   - 不是“毕业年份”数值字段，无法直接与用户年级比较。

7. **目标专业不统一 [实测]**
   - 69 种取值；同义/上下位混用：`数学` / `数学与统计` / `统计学` / `数学与应用数学`；`理工科` / `理工复合背景`；`商业分析` 仅 3 次、`国际经济与贸易` 仅 2 次；
   - 30 条没有 `target_majors`。

8. **同名跨类字段语义不同 [实测]**
   - `field`：竞赛记录中是“学科/领域”（22 条），实习记录中是“行业/职能”（9 条）；
   - `duration`：科研时长 vs 实习时长；
   - `fee`：语言考试报名费 vs 竞赛报名费 vs 科研资助；
   - `official_registration_url`：竞赛报名 vs 语言考试报名；
   - `skill_requirements`（70 条，数组）vs `skills_requirement`（34 条，字符串，仅实习），27 条两者同时有值。

9. **本科生资格字段重复 [实测]**
   - `undergraduate_eligible`：31 条，仅科研，全为 true；
   - `accepts_undergraduate`：26 条，实习 24 + 科研 1 + 竞赛 1；25 true、1 false；
   - 两个字段含义相同但覆盖范围不同，不能直接合并统计。

10. **状态与推荐级别不是同一维度 [实测]**
    - `status_code = open` 但 `availability = 仅供参考` 有 4 条：`RES-002`、`INT-214`、`RES-306`、`RES-309`；
    - `availability = 可直接推荐` 且 `status_code = closed` 为 0 条 [实测]；
    - **语言考试 11 条全部 `availability = 仅供参考`**，即使 `status_code = rolling`；README 明确说这表示“工具型/长期可用”，不是机会失效。
    - **影响**：按 `availability` 统一排序会把所有语言考试排在最后；语言考试应单独分组。

11. **`quality_grade` 不是“机会质量” [实测]**
    - A 66、B 35、C 0；A 级中仍有 39 条 `availability = 仅供参考`，13 条 `可直接推荐`，14 条 `有条件推荐`；
    - **D12 已拍板**：`quality_grade` 标准为“信息来源可靠度”（官网 A > 官方转载/权威机构 B > 第三方/评论 C）。但当前数据 `source_type=官方` 有 100 条，`quality_grade` 却只有 A 66 / B 35；说明现有 A/B 还混入了完整性/不确定性等维度，**不是纯来源可靠度**。详见 §8.7。
    - **影响**：不能把 `quality_grade` 当推荐分数或录取竞争力；按 D12 使用前需重评或新增 `source_reliability` 字段。

12. **文档口径“43 vs 48” [实测]**
    - `README.md` 写“共修正 43 个字段单元”，`manifest.json` 写 `fields_modified: 43`；
    - `acceptance_change_log.json` 实际有 **48 条动作**：43 条 `update` + 5 条 `clear`；
    - **解释（推断）**：43 与 `update` 动作数一致，疑似未把 5 条 `clear` 计入“字段单元”；48 是动作总数。引用时请写清“43 条 update / 5 条 clear / 48 条动作”。

### 5.5 异常 / 矛盾

1. **Schema 违规 1：`source_type` 越界 [实测]**
   - 记录：`INT-204`；
   - 值：`官方转载（高校就业指导中心代发官方简章）`；
   - Schema 枚举：`官方` / `权威机构` / `辅助`；
   - 位置：`internships.json` → `INT-204.source_type`；`all_resources.json` 同条记录。
   - **影响**：严格 Schema 校验失败；按 `source_type` 过滤会漏掉这条 B 级记录。
   - **D14 决策**：可以新增“官方转载”枚举；改 Schema 后该条合规。当前原始文件尚未改，本次只读核查未动 Schema。

2. **Schema 违规 2：`requirements` 为 null [实测]**
   - 记录：`INT-309`、`INT-310`；
   - 值：`null`；
   - Schema：`type: array`，`minItems: 1`；
   - 位置：`internships.json` → 两条记录的 `requirements`；
   - 原因：`acceptance_change_log.json` 中这两条有 `action_type: clear`，把字段清空。
   - **影响**：Schema 校验失败；这两条无法做“材料要求”对比。

3. **12 条 `closed` 但 `deadline = null` [实测]**
   - `INT-001`、`INT-004`、`RES-101`、`LANG-102`、`RES-202`、`RES-210`、`COM-209`、`COM-210`、`INT-201`、`INT-203`、`INT-209`、`INT-210`；
   - **影响**：知道“已截止”，但不知道何时截止，无法判断历史时效。

4. **16 条 `open` 但 `deadline = null` [实测]**
   - `RES-001`、`RES-003`、`INT-002`、`INT-102`、`INT-103`、`INT-104`、`INT-105`、`COM-211`、`INT-206`、`INT-211`、`INT-213`、`INT-215`、`INT-217`、`COM-303`、`INT-304`、`INT-305`；
   - **影响**：用户看到“开放”但无法排优先级；需要前端提示“截止日未公布”。
   - **D15 决策**：显示“官方未公布截止日期”并给出 `official_url`/`source_urls`，不要留空或按往年推断；详见 §8.10。

5. **`is_language_test = false` 的 3 条“语言/标准化考试” [实测]**
   - `LANG-003` GRE General、`LANG-004` GMAT、`LANG-205` GRE Subject；
   - 它们是 `test_type = graduate_admission`，不是语言能力考试；
   - **影响**：按 `category = language_test` 筛“语言考试”会混入研究生入学考试。

6. **`fee` 含资助金额 [实测]**
   - `RES-209` CHF 3,600（资助/生活津贴）；`RES-304` GBP 1,000/年（资助总额上限）；
   - **影响**：费用统计/展示会把“收入”当“支出”。

7. **同一 URL 多条记录 [实测]**
   - `https://job.gf.com.cn/` 3 条；`https://wecruit.hotjob.cn/SU629dbc0c0dcad452299bc0f7/pb/school.html` 2 条；
   - **影响**：按 URL 去重会丢失岗位级记录；这些是机构级入口/多岗位共用入口。

8. **没有 `closed + 可直接推荐` 的矛盾 [实测]**
   - 交叉表显示 `closed` 的 37 条中，32 条 `仅供参考`、5 条 `有条件推荐`，**0 条 `可直接推荐`**；
   - 这是状态与推荐级别的一致性优点。

### 5.6 编码 / 解析陷阱

1. **CSV 是 UTF-8 BOM [实测]**：首 3 字节为 `EF BB BF`；用 `encoding="utf-8-sig"` 读取。
2. **CSV 不是“一行一条”那么简单 [实测]**：
   - 物理行：102 个 CRLF；
   - 但 **58 个单元格内含换行**，7 个单元格含双引号，536 个单元格含 ASCII 分号 `;`；
   - 必须用 `csv.DictReader` / `csv.reader`，不能按 `\n` split。
3. **数组在 CSV 中被压成字符串 [实测]**：
   - `eligibility`、`requirements`、`source_urls`、`target_majors`、`skill_requirements`、`preparation_suggestions` 等数组字段用 `;` 连接；
   - 例：`target_majors` 单元格为 `经济学;金融学;会计学;工商管理;数学与统计;计算机科学;数据科学;人工智能`；
   - 需要 `split(";")` 还原；但文本中也可能出现全角“；”，不能盲目当分隔符。
4. **空值不可区分 [实测]**：CSV 中 `null`、空字符串、空数组都表现为空单元格；需要回 JSON 确认原始类型。
5. **布尔值被序列化为小写字符串 [实测]**：CSV 的 `undergraduate_eligible` 为 `true` / 空；JSON 为 `true` / `null`。
6. **JSON 是 UTF-8，未发现乱码 [实测]**：扫描 101 条未发现 U+FFFD、`Ã`、`â€` 等 mojibake。
7. **`all_resources.csv` 多出 3 列 [实测]**：`source_phase`、`original_file`、`original_id`；它们来自 provenance，不属于资源业务字段。

### 5.7 已确认可靠的点

- 101 个 `id` 唯一，无重复；全部符合 `^(RES|COM|INT|LANG)-[0-9]{3}$` [实测]。
- 四类分类 JSON 与 `all_resources.records` **逐对象完全相等**（0 条差异）[实测]。
- CSV 的 101 个 ID 集合与顺序与 JSON 一致 [实测]。
- `provenance.json` 101 条，ID 全部匹配；6 个业务字段 **0 差异** [实测]。
- 101 条 `source_urls` 全部非空；`official_url` 全部 http(s) 前缀；`verified_at` 全部合法日期；`deadline` 有值的 38 条全部合法 `YYYY-MM-DD` [实测]。
- 48 条变更日志全部有 `evidence`、`deletion_reason`、`audit_issue_id`；无 `delete_record` [实测]。
- 25 条“截止日在核查日之前”的记录全部为 `closed`；没有“open 且截止日已过”的记录 [实测]。
- 未发现乱码；未发现完全重名记录 [实测]。

---

## 6. 字段与项目核心功能

> **D4 决策（2026-12-05）**：不新建用户画像表、硕士项目表、录取结果表。以下分析说明当前数据能支持什么、不能支持什么；用户画像与规划逻辑由应用层/LLM 处理，数据集保持在“资源侧”。

### 6.1 个人画像解析

**结论：本数据集不包含用户画像表，不能直接存储/解析用户材料。** [实测]

- `schema.json` 只有“资源记录”一种实体；没有 `user`、`profile`、`gpa`、`language_score`、`resume` 等用户字段。
- 能做的是：把用户提供的专业、年级、GPA、语言成绩、经历，映射到资源侧的 `target_majors`、`target_years`、`gpa_requirement`、`language_requirement`、`major_requirement`、`skill_requirements` 等字段。
- **D4 口径**：不新建用户画像表；用户材料在应用层/LLM 中临时解析，本数据只提供“要求侧”，不提供“用户侧”持久化。

### 6.2 升学项目匹配

**结论：现有数据不能支持“商科硕士项目匹配”。** [实测]

- `category` 只有 `research` / `competition` / `internship` / `language_test` 四类，**没有硕士项目/院校记录**。
- 101 条中没有一条是“某大学某硕士项目的招生要求/课程/学费/录取数据”。
- 能做的是“**背景提升资源匹配**”：根据用户专业/年级/地区/语言，推荐科研、竞赛、实习、语言考试。
- **D4 口径**：不新建 `programs` / `universities` / `admission_requirements` 表；因此“硕士项目匹配”不在本数据集范围，产品应把该功能表述为“科研/竞赛/实习/语言考试资源匹配”，或由应用层另行处理。

### 6.3 竞争力分析

**结论：只能做“资格门槛对照”，不能做“录取竞争力/概率评估”。** [实测]

- 数据中没有录取结果（admit/reject）、录取者 GPA/语言分布、录取率、排名等监督信号。
- 可对照的硬门槛很少：
  - `gpa_requirement` 11 条，其中 9 条含数字，但量表不一；
  - `language_requirement` 24 条，其中仅 2 条含具体分数；
  - `education_requirement` 37 条，多为“本科及以上/以岗位为准”；
  - `major_requirement` 32 条，多为“以岗位页面为准/不限专业”。
- `quality_grade` 是数据质量等级，不是录取难度；`availability` 是资源可用性，不是用户匹配度；`graduate_application_value` 是定性描述，不是概率。
- **可做的**：规则型“是否满足明确写出的门槛”；**不可做的**：百分比竞争力、录取概率、保底/冲刺分层。按 D4 不新建录取结果表，因此本项目不做概率型竞争力评估。

### 6.4 差距识别

**结论：可对一部分记录做“明确差距”识别，但覆盖率有限。** [实测/推断]

- 可识别：用户专业不在 `target_majors`、年级不符合 `target_years`、GPA 低于明确数值门槛、语言低于明确分数、缺少 `skill_requirements`/`experience_requirements` 中的经历。
- 覆盖限制：
  - 30 条完全没有 `target_majors` 等扩展字段；
  - `gpa_requirement` 仅 9 条含数字；`academic_requirements` 另有少量数值门槛（如 `INT-209`、`INT-210`）；
  - `language_requirement` 仅 2 条有具体分数；
  - 大量要求是“以岗位为准”“无明确GPA门槛”，无法量化。
- **建议**：把差距识别结果分为“明确不满足 / 明确满足 / 信息不足”三档，不要把“信息不足”判为“不满足”。

### 6.5 个性化规划

**结论：可支持 LLM 生成准备建议，但不是结构化规划引擎。** [实测]

- `preparation_suggestions` 71 条、`graduate_application_value` 71 条、`applicability` 101 条、`description` 101 条、`requirements` 99 条，均可作为生成建议的上下文。
- 30 条 phase1/2 记录缺少 `preparation_suggestions`/`graduate_application_value`。
- 建议输出应基于原文，不要补造未写出的要求；对 `null` 字段明确说“官方未公布”。

### 6.6 预测标签结论

**本数据集没有可用的监督学习标签。** [实测]

- 没有录取结果、录取概率、录取者背景、申请结果、用户行为结果。
- `status_code`、`availability`、`quality_grade` 都不是预测目标：
  - `status_code` = 资源开放状态；
  - `availability` = 资源推荐可用性；
  - `quality_grade` = 数据质量等级。
- 如果课程项目需要 ML 预测，必须另建带标签的数据集（如“申请-录取”记录），并明确标签定义、样本量、时间窗、偏差；不能把现有字段改名当标签。

### 6.7 相关字段优先级表

| 功能 | 最相关字段 | 实测覆盖 | 可用性判断 |
|---|---|---|---|
| 资源匹配（专业） | `target_majors` | 71/101 | 可用但需专业词表归一；30 条缺失 |
| 资源匹配（年级） | `target_years` | 70/101 | 自由文本，需解析；31 条缺失 |
| 资源匹配（地区） | `region` | 101/101 | 值多、粒度杂，需标准化 |
| 资源匹配（语言） | `language` | 101/101 | 15 种写法，需归一 |
| 资格筛选（学历/本科） | `accepts_undergraduate`、`undergraduate_eligible`、`education_requirement` | 26 / 31 / 37 | 两个字段重复且覆盖不同；大量 null |
| 资格筛选（专业） | `major_requirement`、`target_majors` | 32 / 71 | 大量“以岗位为准” |
| 资格筛选（GPA） | `gpa_requirement`、`academic_requirements` | 11 / 63 | 量表不一；仅 9 条含数字 |
| 资格筛选（语言分数） | `language_requirement` | 24（仅 2 条含分数） | 覆盖率低，不能做普遍分数匹配 |
| 技能/经历差距 | `skill_requirements`、`skills_requirement`、`experience_requirements` | 70 / 34 / 69 | 两套技能字段重复，需合并 |
| 时间/优先级 | `deadline`、`status_code` | 38 / 101 | 63 条无截止日；用 `status_code` 筛选 |
| 规划建议 | `preparation_suggestions`、`graduate_application_value`、`applicability` | 71 / 71 / 101 | 文本质量较好，适合 LLM；非结构化 |
| 溯源/可信度 | `source_urls`、`verified_at`、`quality_grade`、`verification_notes` | 101 / 101 / 101 / 101 | 完整；但 `quality_grade` 无 rubric |
| 录取竞争力/概率 | 无 | 0 | **不支持**；没有录取结果/分布数据 |

---

## 7. 七项覆盖度自检

> 说明：以下是“初检 → 补全 → 最终”的自检记录。初检时发现 ②④⑤⑦ 只有部分覆盖、⑥ 缺失；对应内容已直接补进本文档，不是只报告问题。

| # | 清单项 | 初检 | 补全动作 | 最终 |
|---|---|---|---|---|
| ① | 表格总览：每张表/文件都覆盖？行数、列数、观测单位、时间范围？ | ✅ | §2 已覆盖 11 个文件，含记录数、字段数、观测单位、时间范围 | ✅ |
| ② | 字段说明：每个字段有中文含义/类型？主键明确？ | ⚠️ | §4 已补全 64 个资源字段 + 13 个 provenance 字段 + 9 个 change log 字段 + 19 个 manifest 键；§3 明确主键 | ✅ |
| ③ | 表间关联：靠什么键？连接键与粒度？ | ✅ | §3 已写 `id` 1:1、`record_id` N:1、`archive_file` 路径关系，并标注粒度 | ✅ |
| ④ | 质量陷阱：说明行、缺失、异常、单位、口径、编码？ | ⚠️ | §5 已补齐 5.2 说明行、5.3 缺失、5.4 单位/口径、5.5 异常、5.6 编码 | ✅ |
| ⑤ | 相关字段：哪些字段与目标最相关？结论有数据支撑？ | ⚠️ | §6 已补覆盖率计数（如 71/101、11/101、`gpa_requirement` 9 条含数字、`language_requirement` 2 条含分数） | ✅ |
| ⑥ | 待决策事项：哪些口径需人拍板？ | ✖ | §8 已记录 17 项决策与解释（D5/D8/D9/D10/D13/D16 含说明） | ✅ |
| ⑦ | 验证声明：数字是实际读取还是推测？ | ⚠️ | §10 已区分 [实测]/[推断]/[待确认]，并列未验证项 | ✅ |

### 7.1 本次补全的具体内容

- **字段说明**：初稿只列了通用字段；现已补全 64 个字段的中文含义、类型、非空计数、跨类语义陷阱。
- **质量陷阱**：初稿缺“CSV 编码/解析”“费用/GPA/语言口径”细节；现已补 5.6 与 5.4。
- **相关字段**：初稿只有“这些字段有用”的定性判断；现已补 `target_majors` 71/101、`gpa_requirement` 11/101（9 条含数字）、`language_requirement` 24/101（2 条含分数）等实测支撑。
- **待决策**：初稿未列；现已补 §8 的 17 项。
- **验证声明**：初稿混用了“文件声明”和“实测”；现已明确标注，并把 README/manifest 的声明单独核对（§9.7）。

---

## 8. 人工决策记录（2026-12-05）

> D1–D17 已由项目组拍板。本节记录结论、用户提出的解释问题（D5/D8/D9/D10/D13/D16）以及后续动作。原“待决策”状态不再适用。

### 8.1 决策总表

| ID | 决策 | 结论 | 后续动作 |
|---|---|---|---|
| D1 | 数据集定位 | 科研、竞赛、实习、语言类考试的**拓展性资源数据库** | 文档、前端、答辩统一按“资源库”表述；不再承诺“硕士项目匹配” |
| D2 | 最终提交版 | **Submission** 为正式提交版；`final_master` 为完整母版；Accepted、`data/master`、Round2/3、Release 等为过程文件 | 上传用 Submission 四子包；全量视图用 `final_master`；不要用 Accepted/`data/master` 作为最终记录源 |
| D3 | 30 条补全 | **可以补全** 9 个匹配字段 | 需回源核验，不得推断；补全前这 30 条标“信息不足”，不要伪造 |
| D4 | 新建用户/项目/录取表 | **否** | 不做新表；用户画像/项目匹配由应用层或 LLM 处理；数据集只保留资源侧字段 |
| D5 | 学科目录映射 | **需要映射到统一目录** | 见 §8.2；先建轻量别名映射，保留原文 |
| D6 | `region` 拆城市 | **可以拆到城市** | 拆 `country` / `cities` / `region_raw`；见 §8.3 |
| D7 | `target_years` 结构化 | **可以** | 拆 `degree_level` / `graduation_years` / `target_year_raw`；见 §8.3 |
| D8 | GPA/语言结构化 | **需要改为“数值 + 量表 + 运算符”** | 见 §8.4；只对明确写出的数字做结构化，未知保留 `unknown` |
| D9 | 两个 skill 字段 | **保留一个（具体字段待确认）** | 见 §8.5；**建议**保留 `skill_requirements`（数组），迁移 `skills_requirement` |
| D10 | 两个本科资格字段 | **统一（具体字段待确认）** | 见 §8.6；**建议**统一为 `accepts_undergraduate` |
| D11 | `fee` 拆分 | **可以拆分** | 拆 `fee_type` / `amount_min` / `amount_max` / `currency` / `scope`；见 §8.7 |
| D12 | `quality_grade` 标准 | **信息来源可靠度**：官网最可靠，微信公众号等转载次之，评论/未核验最次 | 见 §8.8；当前 A/B 与 `source_type` 不一致，需重评或新增 `source_reliability` |
| D13 | `availability` 语义 | **推荐可用性**，不是录取概率/用户匹配度 | 见 §8.9；语言考试单独分组，不与截止型机会混排 |
| D14 | `source_type` 枚举 | **可以新增“官方转载”** | 更新 Schema 枚举；`INT-204` 归入该值；前端筛选同步 |
| D15 | 缺失 `deadline` 展示 | **写明“无法获取”，并给出来源链接** | 见 §8.10；禁止留空或按往年推断 |
| D16 | Provenance 路径 | **上传是否受影响取决于网站是否读取 provenance** | 见 §8.11；只传记录文件不受影响 |
| D17 | 刷新频率 | **无** | 暂不设固定周期；按申请季/需要人工更新，保留 `verified_at` |

### 8.2 D5：为什么要把 `target_majors` 映射到统一目录

- **现状问题 [实测]**：`target_majors` 有 69 种取值，存在同义/上下位混用：`数学` / `数学与统计` / `统计学` / `数学与应用数学`；`理工科` / `理工复合背景`；`商业分析` 仅 3 次、`国际经济与贸易` 仅 2 次。
- **不映射的后果**：用户专业写“金融”时，无法命中写“金融学”的记录；用户写“统计”时，无法命中“数学与统计”；跨科研/竞赛/实习三类无法按同一专业口径筛选。
- **映射的意义**：
  1. **一致性**：同一专业只对应一个标准码，减少同义漏配。
  2. **可比性**：科研、竞赛、实习、语言考试可用同一专业维度比较。
  3. **层级筛选**：支持“商科/理工科/全学科”等父级筛选，也支持细分专业。
  4. **可维护**：新增记录只需映射一次，不用改匹配逻辑。
  5. **可审计**：保留 `target_majors_raw`，映射错了可回滚。
- **建议实现（D4 不新建业务表，只做派生映射）**：
  - `major_alias` → `major_code` → `major_group` 的字典（30–50 个高频词即可起步）。
  - 原始 `target_majors` 保留为 `target_majors_raw`。
  - `理工科`、`全学科` 不要强行映射到单一专业；标为 `ANY` / `UNKNOWN`，由产品决定是否放宽匹配。
  - 可参考教育部学科目录、ISCED 或 CIP，但不必一次做全量。

### 8.3 D6/D7：地区与年级结构化

- **D6 地区**：当前 53 种取值，粒度混杂（`中国`、`中国北京`、`中国（北京、上海、深圳等）`、`全球/中国大陆`）。建议拆为：
  - `country`：国家/地区标准名；`GLOBAL` 表示全球；`ONLINE` 表示线上。
  - `cities`：数组；多城市记录拆成多个值。
  - `region_raw`：保留原文，便于回溯。
- **D7 年级**：当前 51 种自由文本（`2027届毕业生`、`本科生为主`、`大二至大四、研究生`、`以岗位为准`）。建议拆为：
  - `degree_level`：`undergraduate` / `master` / `any` / `unknown`。
  - `graduation_years`：整数数组；无法解析则为空。
  - `target_year_raw`：保留原文。
- 两者都是**派生规范化字段**，不新建业务表，符合 D4。

### 8.4 D8：为什么要把 GPA/语言改成结构化

- **现状问题 [实测]**：`gpa_requirement` 11 条，其中 9 条含数字，但量表有 4.0 制、5.0 制、百分制、排名制、等级制（B+）；`language_requirement` 24 条，仅 2 条含具体分数。自由文本无法直接比较。
- **结构化的意义**：
  1. **可计算**：用户 GPA 3.2 / 4.0 与要求 3.5 / 4.0 可直接算差距。
  2. **可筛选**：支持“GPA ≥ 3.0”“雅思 ≥ 6.5”等硬条件。
  3. **可解释**：输出“差 0.3 分 / 差 0.5 分”而不是“似乎不够”。
  4. **可审计**：保留 `raw_text` 与来源链接，结构化错了可回查。
- **建议字段**：`requirement_type`（GPA/语言/学历/专业/技能/经历）、`operator`（`>=` / `>` / `<=` / `=` / `range` / `none` / `unknown`）、`value_min`、`value_max`、`scale`（4.0/5.0/100/rank/band）、`unit`、`raw_text`、`source_url`。
- **边界**：只对明确写出的数字做结构化；“无明确GPA门槛”“以岗位为准”标 `none`/`unknown`，不要转成 0；“专业前 20%”保留 rank 类型，不要换算成 GPA。

### 8.5 D9：`skill_requirements` 与 `skills_requirement` 的区别

| 对比 | `skill_requirements` | `skills_requirement` |
|---|---|---|
| 类型 | `array<string>` | `string` |
| 覆盖 | 70 条，覆盖科研/竞赛/实习/语言 | 34 条，仅实习 |
| 来源 | phase3/4 新增的通用字段 | 实习旧字段，偏早期 |
| 同时有值 | 27 条实习两者都有 | 同左 |
| 示例（`INT-201`） | `["财务分析","估值建模","行业研究","Excel/PPT"]` | `"财务分析、估值建模、行业研究、Excel/PPT（按岗位）"` |
| 差异 | 已拆分、可逐项匹配 | 一段文本，需再拆分；个别措辞略有差异 |

**结论 [实测/推断]**：两者语义基本相同，`skill_requirements` 更适合匹配。建议：
- 以 `skill_requirements` 为唯一技能字段；
- 将 `skills_requirement` 按 `、`/`；` 拆分为数组后合并；
- 保留 `skills_requirement` 作为废弃别名一段时间，或直接删除并记录迁移日志。

### 8.6 D10：`undergraduate_eligible` 与 `accepts_undergraduate` 的区别

| 对比 | `undergraduate_eligible` | `accepts_undergraduate` |
|---|---|---|
| 类型 | `boolean\|null` | `boolean\|null` |
| 覆盖 | 31 条，仅科研 | 26 条：实习 24 + 科研 1 + 竞赛 1 |
| 值分布 | 31 条全为 `true` | 25 条 `true`、1 条 `false`（`INT-004`） |
| 语义 | 该科研项目是否允许本科生申请 | 该岗位/机会是否接受本科生 |
| 信息量 | 没有 `false` 样本，无法表达“不接受” | 有三态（true/false/null），更适合筛选 |

**结论 [实测]**：两者是同一概念在不同类别下的两个字段。建议统一为 `accepts_undergraduate`：
- 科研记录把 `undergraduate_eligible` 迁移到 `accepts_undergraduate`；
- 竞赛记录同理；
- 保留旧字段作为兼容别名，或删除并记录迁移日志。

### 8.7 D11：`fee` 为什么建议拆分

- 现状：`fee` 是自由文本，金额、币种、适用范围混在一起；还混入资助金额（`RES-209` CHF 3,600 生活津贴、`RES-304` GBP 1,000/年资助上限）。`INT-214` 的时薪已被移出 `fee`。
- 建议拆为：`fee_type`（`application_fee` / `exam_fee` / `competition_fee` / `funding` / `salary` / `unknown`）、`amount_min`、`amount_max`、`currency`、`scope`、`raw_text`。
- 展示时按 `fee_type` 分组：费用与资助不能相加；薪资不能当报名费。
- Submission 中 `LANG-004.fee = null`，展示时需兼容空值。

### 8.8 D12：`quality_grade` 的“来源可靠度”标准

**D12 标准（已拍板）**：

| 等级 | 来源类型 | 例子 |
|---|---|---|
| A | 官网原文/官方原始文件 | 学校教务处、学院官网、企业招聘官网、ETS/IELTS/GMAC 官方页 |
| B | 官方转载/权威机构转载/公众号文章 | 高校就业中心代发官方简章、教育考试院转载、官方公众号转载 |
| C | 第三方/社区/评论/无法核验 | 论坛、问答、评论区、个人博客、无原始链接的二手信息 |

**当前数据与标准的冲突 [实测]**：
- `source_type`：`官方` 100 条、`官方转载` 1 条（`INT-204`）。
- `quality_grade`：A 66、B 35、C 0。
- 如果 A = 官网，那么 **34 条 `source_type=官方` 但 `quality_grade=B`** 的记录不符合“纯来源可靠度”；说明现有 A/B 还混入了完整性、不确定性、信息缺口等维度。
- 两种处理：
  1. **推荐**：保留 `quality_grade` 作为“综合质量”，新增 `source_reliability`（A/B/C）专门记录来源可靠度；前端分别展示，避免破坏现有 A/B 含义。
  2. 若坚持 `quality_grade` 只表示来源可靠度，则需按新 rubric 重评 101 条，并改前端文案；这是一次口径变更，需版本号升级。
- `INT-204`（官方转载）在新 rubric 下应为 B，当前也是 B，单条一致；但整体不能直接沿用现有 A/B。
- **补充建议**：若要把“官网 / 微信公众号转载 / 评论”严格分开，仅靠现有 `source_type`（官方/权威机构/辅助）不够；建议扩展枚举为 `官网` / `官方转载` / `权威机构` / `第三方媒体` / `评论/未核验`，或增加 `source_channel` 字段。

### 8.9 D13：`availability` 到底是什么

`availability` 是**推荐可用性**，定义来自 `manifest.json.availability_semantics`：

| 值 | 含义 | 不等于 |
|---|---|---|
| `可直接推荐` | 资格与状态匹配，可直接推荐 | 不是“录取概率高” |
| `有条件推荐` | 存在资格/状态/信息缺口，需用户确认 | 不是“用户一定不匹配” |
| `仅供参考` | 历史参考或资格限制明显，不作为当前机会 | 不是“数据质量差” |

- 它与 `status_code` 不同：`status_code` 是资源开放状态（open/upcoming/closed/rolling/unknown）；`availability` 是“要不要推荐给用户”的运营判断。
- 它与 `quality_grade` 不同：`quality_grade` 是数据质量/来源可靠度；`availability` 是机会可用性。
- 语言考试 11 条全部 `仅供参考`，因为它们是“工具型/长期可用”，不是机会失效；README §六明确要求语言考试单独分组。
- 存在 `open + 仅供参考` 4 条（`RES-002`、`INT-214`、`RES-306`、`RES-309`）：资源开放，但资格/信息缺口使其只适合作参考。
- **使用建议**：排序时用 `status_code` + `deadline` + `availability` + `category` 组合；不要只用 `availability`；语言考试不要与截止型机会混排。

### 8.10 D15：缺失 `deadline` 的展示文案

| 情况 | 展示 | 来源链接 |
|---|---|---|
| `open`/`upcoming` 且 `deadline=null` | “官方未公布截止日期” | `official_url` + `source_urls` |
| `rolling` 且 `deadline=null` | “滚动申请，无固定截止日” | `official_url` + `source_urls` |
| `closed` 且 `deadline=null` | “已截止，具体日期官方未公布” | `official_url` + `source_urls` |
| `unknown` 且 `deadline=null` | “开放状态无法确认” | `official_url` + `source_urls` |

- 禁止留空；禁止按往年经验补日期；禁止把 `null` 显示成“1970-01-01”等占位值。
- 前端应同时展示 `verified_at`，让用户知道核验时间。

### 8.11 D16：Provenance 路径是否影响上传

**结论：取决于网站上传程序读不读 `provenance.json`。**

| 上传方式 | 是否受影响 | 说明 |
|---|---|---|
| 只上传 `all_resources.json` / 分类 JSON / CSV | **不受影响** | 这些记录文件里没有本地 `archive_file` 路径 |
| 上传 `provenance.json`，但只展示 `official_url`/`source_urls` | **不受影响** | 不解析 `archive_file` 即可 |
| 上传 `provenance.json`，并校验/跳转 `archive_file` | **会受影响** | `archive_file` 指向 `history-resources/data/archive/...`，不在子包内，可能 404 或校验失败 |
| 把子包单独拷到另一台机器 | **可能受影响** | 没有 `history-resources/data/archive` 时，归档链接断链 |

**给上传同学的建议**：
1. 网站运行数据只传 `all_resources.json` + `schema.json`（需要表格再加 CSV）；`provenance.json` 作为审计材料单独保存，不参与页面渲染。
2. 如果网站必须展示 provenance，先把 `archive_file` 改成可访问的 URL，或置为 `null`，并保留 `original_file`/`source_urls`；不要改 `official_url`、`source_urls`。
3. 上传前确认上传程序是否校验本地路径；如果校验，按第 2 条处理后再传。
4. Submission 每个子包的 README 说“可单独上传”，这针对记录文件成立；provenance 的归档路径仍是外部路径，需要单独处理。

---

### 8.12 v2 规范化副本（已执行，2026-12-05）

> 原始 `AI_Academic_Planner_Final_Submission` 保持不变；在其旁边创建了 `AI_Academic_Planner_Final_Submission_v2`，所有修改只发生在副本。

- **路径**：`...\AI_Academic_Planner_Final_Submission_v2\`
- **版本**：`4.2.0-submission-v2`；四个子包分别 31/22/37/11 条，合计 101 条。
- **执行内容**：D1–D17 全部落到副本数据中，包括 D5 专业归一、D6 国家/城市、D7 年级结构、D8 GPA/语言规则、D9/D10 字段合并、D11 费用拆分、D12 `source_reliability`、D13 `resource_nature`、D14 `官方转载` 枚举、D15 `deadline_status`、D3 `match_status`。其中 `source_reliability` 为 A 96 / B 5，B 为 `RES-002`、`INT-204`、`LANG-002`、`LANG-004`、`LANG-201`。
- **Schema 校验**：80 个属性、20 个 required；101 条记录按 `required`、`type`、`enum`、`pattern`、`minItems` 检查 **0 违规**；`INT-309/310.requirements` 已改为非空数组说明。
- **字段填充**：`target_majors_normalized` 71 条、`country` 101 条、`graduation_years` 17 条、`gpa_rules` 11 条、`language_rules` 2 条、`fee_details` 13 条、`skill_requirements` 77 条、`accepts_undergraduate` 56 条、`match_status=insufficient_info` 30 条。
- **目录布局**：每个子包（如“竞赛”）根下只有两个目录——`数据/` 放业务数据（`all_resources.json/csv`、分类 JSON/CSV、`schema.json`、`manifest.json`、README）；`数据来源/` 放 `provenance.json` 与 `data/`、`batch2/`、`phase3/`、`phase4/` 快照。manifest 的 `provenance` 入口改为 `../数据来源/provenance.json`，CSV 的 `original_file` 改为 `../数据来源/...`。
- **D16 自包含**：每个子包已把 provenance 的 `original_file`/`archive_file` 引用文件复制到 `数据来源/` 内；科研/竞赛/实习各 8 个、语言考试 6 个快照文件；全包本地路径引用 **0 缺失**。
- **上传效果**：任意上传一个子文件夹（如“竞赛”）内的所有文件，不需要上级目录；`数据/` 与 `数据来源/` 的相对路径均可在包内解析，不会因 `archive_file`/`original_file` 断链报错。
- **CSV**：每个子包 `all_resources.csv` 为 83 列（原 67 列 + 16 个规范化字段），数组用 `;` 连接，空值为空单元格。

## 9. 清单之外值得关注的问题

### 9.1 版本漂移是最大的“隐形陷阱”

`data/master` 与 Accepted 的 `schema.json` 完全相同，容易让人误以为“Schema 一样，数据也一样”。实际 **63/101 条记录不同**，差异涉及 33 个字段，包括 `status_code`（22 条）、`deadline`（17 条）、`availability`（12 条）、`fee`（12 条）。[实测]

> 注意：这里是 `data/master` v1.0.0 与 Accepted 的差异，**不是** Submission 与 Accepted；Submission 与 Accepted 仅 `LANG-004` 一条不同。

**建议（D2）**：下游/上传只从 `AI_Academic_Planner_Final_Submission/` 或 `history-resources/final_master/` 读记录；`Accepted`、`data/master` 仅作过程/历史对比。若必须引用 `data/master`，请在文件名/README 中标注 `v1.0.0`。

### 9.2 实习记录的“机构级 vs 岗位级”粒度

- 37 条实习记录中既有机构级入口（`INT-306`），也有岗位级记录（`INT-309`/`INT-310`）。
- 同一 `official_url` 可对应 3 条（广发）或 2 条（某招聘系统）记录。[实测]
- **建议**：新增 `record_granularity` 字段（`institution` / `position`），或在 `job_title`/`name` 中明确；不要按 URL/机构去重。

### 9.3 商科覆盖度没有想象中高

- 101 条中，`target_majors` 显式包含商科专业词的只有 **47 条**；
- **30 条**完全没有 `target_majors`，无法判断是否商科；
- 其余 **24 条**显式标注为非商科（计算机、法学、生命科学、物理、化学、工程等）；
- 金融/经济相关较强，但“商业分析”仅 3 次、“国际经济与贸易”仅 2 次。[推断，基于 `target_majors` 词表统计]

**建议（D1）**：既然定位为面向商科的拓展性资源库，建议继续补商业分析、会计、金融、管理、国际贸易等商科资源，并对 30 条未标注记录做人工复核；这不改变“资源库”定位，也不要求建硕士项目表。

### 9.4 语言考试类别名不副实

`language_test` 11 条中有 3 条是研究生入学考试（GRE General、GMAT、GRE Subject），`is_language_test = false`。[实测]

**建议**：前端不要把 `category = language_test` 直接显示为“语言考试”；应按 `test_type` 分成“语言能力”和“研究生入学”两组。

### 9.5 Provenance 的路径不在提交子包内

`provenance.json` 的 `archive_file` 有 15 个不同路径，全部指向 `history-resources/data/archive/...`，**不在 Submission 的四个子包内**；它们在 `history-resources/` 下全部存在（0 缺失）。[实测]

**建议（D16）**：如果网站只上传记录 JSON/CSV，不受影响；如果网站读取并校验 provenance 的 `archive_file`，会把外部路径当成断链。处理方式见 §8.11：只传记录文件；或把 `archive_file` 改为可访问 URL/null；或连同 `data/archive/` 一起打包。

### 9.6 数据新鲜度

- 核验日期只有 2026-12-02 和 2026-12-03 两天；
- 38 条有 `deadline` 的记录中，25 条截止日早于 2026-12-03，全部为 `closed`；
- 17 条 `rolling`、7 条 `upcoming`、11 条 `unknown` 没有截止日。[实测]

**建议**：上线前对 `open`/`upcoming` 的记录重新核验；对 2026 年秋季及以前的截止日标记“历史参考”。

### 9.7 README / manifest 声明与实测核对

| 声明 | 来源 | 实测 | 结论 |
|---|---|---|---|
| 101 条；科研 31、竞赛 22、实习 37、语言 11 | README / manifest | 101；31/22/37/11 | ✅ |
| A 66、B 35、C 0 | README / manifest | 66/35/0 | ✅ |
| 可直接推荐 15、有条件推荐 26、仅供参考 60 | README / manifest | 15/26/60 | ✅ |
| open 29、upcoming 7、closed 37、rolling 17、unknown 11 | README / manifest | 29/7/37/17/11 | ✅ |
| 变更日志 48 条；43 update + 5 clear | README / manifest | 48；43+5 | ✅ |
| 8 条记录被修改、93 条未动、0 条删除 | README | 8 个 record_id；日志无 delete_record | ✅ |
| `all_resources.csv` 67 列 | README | 67 列 | ✅ |
| provenance 六项 0 差异 | README | 0 差异 | ✅ |
| Submission 与 Accepted 记录相同 | D2 决策 | 100/101 条相同；仅 `LANG-004` 的 `fee`/`fee_currency`/`verification_notes` 不同 [实测] | ✅ |
| `final_master` 与 Submission 并集相同 | D2 决策 | 101/101 条相同，0 差异 [实测] | ✅ |
| Submission 费用非空数 | — | 13（Accepted 为 14；`LANG-004.fee=null`）[实测] | ✅ |
| “P1 = 0”“PASS WITH CONDITIONS” | README / manifest | 无法从数据独立验证 P1 分级与验收判断 | **[待确认]** |
| “43 个字段单元” | README / manifest | 48 条动作（43 update + 5 clear） | ✅（口径需说明） |

### 9.8 建议的派生视图（不改原始数据）

如果后续要做匹配，建议在**只读层**生成以下派生表，而不是改原始 JSON：

1. `resource_clean`：`id`、`category`、`name`、`region_norm`、`language_norm`、`status_code`、`deadline`、`availability`、`quality_grade`、`source_reliability`（D12 建议新增）。
2. `resource_major`：`id` × `major_norm`（把 `target_majors` 拆行并映射到标准学科）。
3. `resource_requirement`：`id`、`requirement_type`（GPA/语言/学历/专业/技能/经历）、`operator`、`value`、`scale`、`raw_text`。
4. `resource_time`：`id`、`deadline`、`registration_start/end`、`competition_start/end`，统一日期格式。
5. `resource_source`：`id`、`source_phase`、`original_file`、`archive_file`、`verified_at`、`evidence_url`。
6. `program` / `university` / `admission_outcome`：**当前不存在；D4 已决定不新建**，因此不属于本项目数据范围，仅作为“若未来扩展”的说明，不要在本期实现。

> 以上 1–5 是**只读派生视图**，不是新建业务表，符合 D4；原始 JSON 不改动。

### 9.9 最小读取示例

```python
import json
import csv

ROOT = r"C:\Users\Sherlock\Desktop\AI_Academic_Planner_资源数据库_第一批"
FULL = rf"{ROOT}\history-resources\final_master"                 # 正式提交完整母版（101 条）
SUB  = rf"{ROOT}\AI_Academic_Planner_Final_Submission\科研"       # 正式提交子包（示例：科研 31 条）

# 1) 全量：注意顶层是 {meta, records}
with open(rf"{FULL}\all_resources.json", encoding="utf-8-sig") as f:
    all_data = json.load(f)
records = all_data["records"]          # 101 条，与 Submission 并集相同
assert len(records) == 101

# 2) 分类：子包内的分类 JSON 是裸数组
with open(rf"{SUB}\research.json", encoding="utf-8-sig") as f:
    research = json.load(f)            # 31 条
assert isinstance(research, list)

# 3) CSV：必须用 csv 模块；数组字段是 ";" 连接的字符串
with open(rf"{FULL}\all_resources.csv", encoding="utf-8-sig", newline="") as f:
    rows = list(csv.DictReader(f))     # 101 行 × 67 列
assert len(rows) == 101

# 4) 溯源：1:1 by id；注意 archive_file 指向外部 data/archive
with open(rf"{FULL}\provenance.json", encoding="utf-8-sig") as f:
    prov = {p["id"]: p for p in json.load(f)["records"]}
assert set(prov) == {r["id"] for r in records}
```

**筛选示例（注意 30 条没有 `target_majors`）**：

```python
biz = {"经济学", "金融学", "会计学", "工商管理", "商业分析",
       "国际经济与贸易", "市场营销", "金融工程", "投资学",
       "财政学", "商业经济", "管理科学与工程", "计量经济学"}

open_biz = [
    r for r in records
    if r["status_code"] in {"open", "upcoming", "rolling"}
    and set(r.get("target_majors") or []) & biz
]
print(len(open_biz))   # 仅统计显式标注商科专业的记录；未标注的 30 条不会进入结果
```

---

## 10. 验证声明

### 10.1 哪些是实测

以下数字均由脚本在 2026-12-05 实际读取文件后统计，不是根据 README 或文件名推测：

- 101 条记录；31/22/37/11 分类计数；
- 101 个唯一 `id`；四类 JSON 与 `all_resources` 0 差异；
- CSV 101 行 × 67 列；UTF-8 BOM；58 个单元格含换行；536 个单元格含 ASCII 分号；
- `provenance` 101 条；6 个业务字段 0 差异；`archive_file` 15 个路径全部存在；
- `acceptance_change_log` 48 条；43 update + 5 clear；8 个记录；0 delete；
- 字段非空计数（如 `deadline` 38、`target_majors` 71、`gpa_requirement` 11、`language_requirement` 24）；
- Schema 违规：`INT-204.source_type` 1 条；`INT-309`/`INT-310.requirements = null` 2 条；
- `data/master` v1.0.0 与 Accepted 63/101 条不同，33 个字段有差异；
- `Final_Submission` 与 Accepted：101 个 ID 相同，100/101 条记录相同，仅 `LANG-004` 的 `fee`/`fee_currency`/`verification_notes` 不同；
- `final_master/all_resources.json` 与 Submission 四包并集：101/101 条相同，0 差异；
- 25 条过去截止日全部 `closed`；
- 4 条 `open + 仅供参考`；0 条 `closed + 可直接推荐`；
- 未发现乱码、未发现完全重名。

### 10.2 哪些是推断

- **商科覆盖 47/101**：按 `target_majors` 中是否出现指定商科专业词统计；词表是人为选择，换词表会变。30 条无 `target_majors` 的记录被归为“无法判断”，不是“非商科”。
- **“30 条 phase1/2 记录扩展字段全缺”**：这是直接计数，不是推断；但“因此匹配不公平”是推断。
- **“数据不能支持录取概率”**：基于 Schema 中没有录取结果字段的结构判断；不排除外部还有别的数据。
- **“实习记录机构级/岗位级混合”**：基于名称和 URL 重复的观察；个别记录的真实粒度可能需人工确认。

### 10.3 哪些无法确认 / 未验证

- **URL 是否仍可访问、页面内容是否仍与记录一致**：本次只检查了 `http(s)` 前缀，没有逐条打开网页。
- **每条记录的事实准确性**：本次是结构与一致性核查，不是逐条事实复核。
- **`quality_grade` 的 A/B/C 判定是否正确**：D12 已定义“来源可靠度”标准，但现有 A/B 与 `source_type` 不一致（100 条官方中 34 条为 B），本次未重新评级，无法确认每条 grade 是否符合新标准。
- **`P1 = 0` / `PASS WITH CONDITIONS` 的验收结论**：这是上游审计判断，本次无法独立复核其分级标准。
- **`Final_Submission` 与 Accepted 是否逐条相同**：已逐条比较，结论为 100/101 相同，仅 `LANG-004` 不同；`final_master` 与 Submission 并集 0 差异。
- **所有历史版本（Final、Round2、Round3、Release）**：本次只对比了 `data/master` v1.0.0；其他版本未逐条比对。
- **30 条无 `target_majors` 的记录是否实际面向商科**：无法从现有字段确认，需回源或人工判断。
- **`official_url` 的完整 URI 合法性**：只检查前缀，未做 RFC3986 完整校验。

### 10.4 只读声明

本次核查**未修改、未删除、未覆盖** `AI_Academic_Planner_Final_Accepted/`、`AI_Academic_Planner_Final_Submission/`、`history-resources/final_master/` 及任何原始数据文件；只新增了本 `DATA.md`。所有统计均为读取操作。

---

## 11. 附录：硕士项目库（294 条）字段口径与 3.0 对齐记录

> 补记于 2026-12-22。§1–§10 的对象是拓展资源库（101 条），本节单独说明硕士项目库（`app/data/programs.json`，294 条）。

### 11.1 数据源与版本

| 项 | 值 |
|---|---|
| 数据源 | 本地核查版 xlsx **3.0**（国内 100 + 境外 194） |
| 源文件 | `国内经济金融硕士升学项目库3.0.xlsx` + `境外经济金融硕士升学项目库3.0.xlsx` |
| 仓库内载体 | `app/data/programs.json` 与 `app/index.html` 内嵌副本 `<script id="programs-data">`（两份必须内容等价） |
| 记录数 | **294**（国内 100 / 境外 194），`id` 唯一，全部 `Master` |
| 元信息 | `_meta.source` = 本地核查版 xlsx 3.0；`_meta.lastUpdated` = 2026-12-22；`conditionCount` = 150 |
| 对齐结论 | 表内字段逐条精确比对**0 处差异**；2026-12-22 二次审核追加 ID 连续重编、行序对齐与旧字段/旧引用全链路清理，复核仍为 **0 处差异** [实测 2026-12-22] |

### 11.2 表内字段与库字段对照（全部保留）

| 3.0 表列 | 库字段 | 说明 |
|---|---|---|
| 院校 | `university` | 派生 `country` / `country_zh` / `region` / `mark` |
| 层次 | 并入 `description` 首段 | 985 / 211 / 顶尖 等 |
| 地区 | 并入 `description` 首段 | 北京 / 深圳 / 中国香港 等 |
| 学院 | 并入 `program_name` 与 `description` | 国内写作「项目（学院）」 |
| 项目/专业 | `program_name` | — |
| 学位类型 | `degree_zh`（`degree` 统一 `Master`） | 专硕 / 学硕 / 授课硕士 / 研究硕士 |
| 2026复试线、政治线、外语线、业务课线 | 并入 `description`；外语线另存 `language_requirement.normalized_value` | 供国内「达线比」定档使用 |
| 学制 | `duration` | 文本原样（如「2 年」「2年(全日制)」） |
| GPA/均分要求 | `gpa_requirement.display` / `official_text` | — |
| 语言成绩 | `language_requirement.display` / `official_text` | — |
| GRE/GMAT | `gre_gmat_requirement.display` / `official_text` | — |
| 专业背景/先修课 | `academic_background` | — |
| 核查链接 | `source_url`；`official_url` 与之同值 | 国内 8 条（上交高金、中大岭南/管理、同济 5 条）另有官网二级页链接，作为补充溯源保留 |

### 11.3 已删除的表外信息（2026-12-22）

| 内容 | 原规模 | 处理方式 |
|---|---|---|
| 学费 `tuition` | 225 条有实质值（国内 31 / 境外 194），其余为「未查到官方数据」占位 | 字段整体删除 |
| 备注 `notes` | 294 条（来源编号、来源等级、本科直申适配、核验结论） | 字段整体删除 |
| 初试科目 `prerequisites` | 100 条（14 条具体科目 + 86 条「详见招生专业目录」占位） | 字段整体删除 |
| 描述中的「招生计划 / 推免 / 统考 / 复录比」 | 国内 100 句（招生计划有值 27、复录比有值 10） | 从 `description` 移除 |
| 描述中的「初试科目：…」 | 国内 100 句 | 从 `description` 移除 |
| 境外描述中的学费/留位费/申请费/奖学金/方向/认证/排名等叙述 | 境外 194 条 | 从 `description` 移除，仅保留「地区 · 层次 · 学院。」 |

删除后项目描述只保留表内可溯源信息：境外为「地区 · 层次 · 学院。」；国内为「层次 · 地区 · 学院。2026 复试线 N（政治 a / 外语 b / 业务课 c）。」。

### 11.4 保留的系统 / 派生字段（不在表内，但功能必需）

| 字段 | 用途 | 说明 |
|---|---|---|
| `id` / `region` / `degree` / `country` / `country_zh` | 主键与枚举 | 由院校、地区、学位类型规范化得到 |
| `field` | 专业方向分类 | 支撑匹配第一层适配性与筛选，规则生成 |
| `conditions` | 结构化录取条件（150 条 / 140 条记录） | 供第二层五维评分，来源为表内 GPA、语言、GRE、专业背景文本 |
| `university_en` / `logo` / `mark` | 展示 | 空值或由院校名派生 |
| `verification_status` / `last_verified` | 核验状态与核验日期 | 全库当前均为 `Verified` |

> `application_deadline`（申请截止日期）原为「全库为空的保留字段位」，已于 2026-12-22 二次审核从 294 条记录中**整体删除**（此前为空，无数据损失），前端对应引用同步清空；不得回填。

### 11.5 维护约定

- 表里没有的信息不再入库；确需新增（如学费、招生计划、申请截止日期），先在 3.0 表加列，再改库与前端。
- 表外派生字段一律不入库、不回填：`tuition`、`notes`、`prerequisites`、`application_deadline`，以及描述里的招生计划/推免/统考/复录比、学费/留位费/申请费/奖学金等叙述（见 §11.3）。
- 前端展示、筛选、标签、导出列、对比表与数据适配层均不得残留上述表外字段；**拓展资源库（101 条）自身的 `deadline` 逻辑属另一套数据，独立保留，不受此约束**。
- 294 条记录的 `id` 按分区连续编号（国内 `cn-001`~`cn-100`，境外 `hk-`/`sg-`/`uk-`/`us-`/`ca-`/`au-`/`mo-`/`eu-` 等分区各自从 `-001` 连续），行序与两份 3.0 表行序一致；增删记录须同步重编，避免断号或错位。
- 改库必须同时更新 `app/data/programs.json` 与 `app/index.html` 内嵌副本，并同步 `_meta.source` / `_meta.sourceFile` / `_meta.lastUpdated`。
- 旧数据（含学费、备注、截止日期字段位等）保留在 git 历史中（`d091a0f` 及之前），追溯可按 commit 找回。

### 11.6 前端展示口径（2026-12-22）

国内与境外的详情页、卡片展示不同，各自只展示本表口径下的字段：

| 位置 | 国内项目 | 境外项目 |
|---|---|---|
| 详情页头部副标题 | 层次 · 地区 · 学院 · 学位类型 | 国家/地区 · 学位 · 专业方向 |
| 详情页「官方招生要求」 | 复试线（总分）、政治线、外语线、业务课线、学制 | GPA 要求、语言要求、GRE/GMAT、学术背景、学制 |
| 详情页「结构化条件」 | 不渲染（国内无结构化条件） | 渲染 |
| 匹配卡片信息行 | 地区（表内城市）· 学位 · 学制 · 复试线 · 达线比 | 地区 · 学位 · 学制 · GPA · 语言 |
| 匹配分析区块 | 保留，并新增国内专属「达线分析（国内统考）」：达线比拆解（预估总分 / 复试线 / 满分制）、单科线对照、可评分维度与未参与维度说明 | 保留（五维 + 严格度） |

- **达线比口径**：`(预估总分 ÷ 500) ÷ (复试线 ÷ 该项目满分制)`；未填四科预估分时按默认总分 354 分计算，卡片上标注「（按默认 354 分）」，避免误读为个人水平。
- **管理类联考**（复试线 < 250，300 分制）：详情页按 3.0 表**原样**展示「政治线 / 外语线」两行，并加注「政治线列对应综合能力、外语线列对应外语，请以院校原文为准」。
- 国内页不再出现 GPA / 语言（IELTS/TOEFL）/ GRE / 学术背景等海外口径字段；**项目库（国内与境外）全链路均已不出现申请截止日期、学费、先修课程、备注等表外字段**（详见 §11.7）。

### 11.7 二次审核与旧字段清理记录（2026-12-22）

> 在 §11.1–§11.6 首次对齐基础上，对 `app/data/programs.json` 与 `app/index.html` 做二次审核并清理旧数据残留；提交 `d091a0f`。以下均为 **[实测]**。

| 改动项 | 范围 | 处理 |
|---|---|---|
| 删除 `application_deadline` 字段 | 294 条记录（国内 100 + 境外 194） | 字段整体删除，无带值残留；内嵌副本 `<script id="programs-data">` 同步 |
| 清理旧字段展示与逻辑 | `app/index.html` 主脚本 | 移除推荐卡「截止 / Deadline」行与标签、详情页「申请截止日期」行、更多筛选「截止月份」及筛选项/标签/过滤逻辑、对照组与导出对比表「学费 / 先修课程 / 截止日期」行、项目库导出列与数据适配层中的 `tuition`/`application_deadline`/`notes`/`prerequisites`，以及背景判定对 `prerequisites` 的依赖 |
| 对齐行序与 ID | 294 条记录 | 按 3.0 表行序重排新加坡国立大学 7 条；国内 `cn-001`~`cn-100` 与境外各分区 ID 重编为连续编号，消除 `cn-048/050/073/074/076` 等断号与 `sg-025` 错位 |
| 资源库截止日期 | `resources_v2.json` / `<script id="resources-data">` | 另一套数据（101 条科研/竞赛/实习/语言考试），其截止日期逻辑**未改动** |

**校验结果 [实测]**：内嵌副本与 `programs.json` 完全一致；294 条 12 个业务字段及 294 条核查链接逐条与 3.0 表比对 0 处差异（国内 8 条官网二级页链接作为补充溯源保留）；主脚本 `node --check` 通过。

**标准表已知问题 [待确认]**：国内 3.0 表 M 列「核查链接」从第 12 行起存在约 1 行错位（如第 12 行北大数学科学学院金融硕士给了经济学院链接、第 13 行汇丰商学院给了数学科学学院链接）。网站保留语义正确的原链接，未按错位强行覆盖；若需严格照搬表内链接，须先人工确认。
