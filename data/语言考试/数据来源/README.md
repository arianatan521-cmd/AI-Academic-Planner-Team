# 语言/标准化考试子包 — 数据来源

本目录保存 `provenance.json` 与它引用的原始/归档快照：

| 路径 | 说明 |
|---|---|
| `provenance.json` | 每条资源的来源阶段、`original_file`、`archive_file`、来源链接、核验日期等 |
| `data/`、`batch2/`、`phase3/`、`phase4/` | `original_file` / `archive_file` 引用的本地快照 |

`provenance.json` 里的路径**相对本目录**解析。网站如果只展示业务数据，可以不读取本目录；如果展示来源或做审计，需要保留本目录的完整结构。
