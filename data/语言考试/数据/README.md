# 语言/标准化考试子包（规范化版 v4.2.0-submission-v2）

本子包拆成两个目录：

| 目录 | 内容 |
|---|---|
| `数据/` | 业务数据：`all_resources.json`、`all_resources.csv`、`language_tests.json`、`language_tests.csv`、`schema.json`、`manifest.json`、本说明 |
| `数据来源/` | 来源与快照：`provenance.json`，以及它引用的 `data/`、`batch2/`、`phase3/`、`phase4/` |

## 上传说明

- 上传整个 `语言考试` 文件夹（含 `数据/` 和 `数据来源/`）时，所有本地路径都能在包内解析，不会因 `original_file`/`archive_file` 断链报错。
- 如果网站只读业务数据，只上传 `数据/` 即可；`数据来源/` 是来源追溯材料，可忽略。
- CSV 中的 `original_file` 已写成 `../数据来源/...`，相对于 `数据/` 解析。

## 字段

v2 规范化字段见 `schema.json` 与 `manifest.json`：`target_majors_normalized`、`target_major_groups`、`country`、`cities`、`degree_level`、`graduation_years`、`gpa_rules`、`language_rules`、`fee_details`、`source_reliability`、`resource_nature`、`deadline_status`、`deadline_display_text`、`match_status` 等。

- `skills_requirement`、`undergraduate_eligible` 为 deprecated 兼容字段；规范字段分别是 `skill_requirements`、`accepts_undergraduate`。
- 原始 `target_majors`、`region`、`target_years`、`fee` 保留，不要覆盖。
