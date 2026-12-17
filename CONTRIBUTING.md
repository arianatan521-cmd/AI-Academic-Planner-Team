# CONTRIBUTING.md — 团队协作规范

> 面向本仓库所有协作者（成员 1–5）。技术架构与改代码约束见 `CLAUDE.md`；数据字段与质量规范见 `DATA.md`。

## 1. 分支管理

- 默认分支：`main`。
- 日常开发建议按功能开分支（如 `docs/readme-claude`），完成后合并回 `main`。
- 提交前先 `git pull`，避免直接覆盖他人工作。
- `main` 上的工作流（GitHub Pages 部署）只监听 `app/**` 与 `.github/workflows/pages.yml` 的 push，改这两处会触发自动部署。

## 2. Commit 规范

统一格式：

```
[成员N] 简述做了什么 YYYY-MM-DD
```

示例：
```
[成员3] 简历解析：修复中文学校名识别 + 加 5 条测试用例 2026-12-16
[成员3] 数据：DATA.md 字段字典整理过程 2026-12-05
[成员1] 优化简历导入、AI 辅助解析及个人画像填写
```

要求：
- 前缀用 `[成员N]` 标明作者（N 为分工图中的编号）。
- 一句话说清「改了什么」，**不写无意义的信息**（如「改了一点」）。
- 涉及数据、前端、服务端、AI 日志等不同领域时，可用 `数据:` / `前端:` / `服务端:` / `AI日志:` 小标签。

## 3. 个人工作区（members/）

每个成员在自己的 `members/成员N/` 下工作，约定三栏：

| 子目录 | 放什么 |
|--------|--------|
| `过程记录/` | AI 交互日志、迭代笔记、关键决策记录（**评审必需**） |
| `交付物/` | 最终要提交的文件（PPT、表单草稿、可运行代码） |
| `待上传/` | 还在改的代码、草稿、中间产物 |

命名规范（见 `members/成员3/过程记录/README.md`）：
- AI 交互日志：`YYYY-MM-DD_任务简述.md`
- 迭代笔记：`YYYY-MM-DD_想法.md`
- 关键决策：`YYYY-MM-DD_决策_简述.md`

> AI 交互日志要从工具里**原样导出**（Claude Code 用 `/export`），不要事后让 AI 回忆补写。

## 4. 数据入库流程

拓展资源库（科研/竞赛/实习/语言考试）的更新链路：

1. 在飞书共享表格里维护原始数据。
2. 导出成 `.xlsx` / `.csv`。
3. 在页面「数据管理」→「导入数据文件」导入，核对预览的错误/提示。
4. 确认无误后，同步更新 `data/<分类>/数据/` 子包（`all_resources.json`、分类 JSON、`manifest.json`、`schema.json`），并更新 `DATA.md` 与 `app/data/resources_v2.json`。

**数据字段「只增不改」**：原始字段保留，规范化字段只追加（见 `DATA.md` §8 D1–D17），不要覆盖原字段。

## 5. 文件命名

- 中文目录/文件名保留（`data/科研/`、`使用说明.md` 等），勿随意改英文。
- 代码文件用 `snake_case`（`match-engine.test.js`、`server.py`）。
- 文档根级用大写 `.md`（`README.md`、`DATA.md`、`CLAUDE.md`、`CONTRIBUTING.md`、`CHANGELOG.md`）。

## 6. 协作注意事项

- **不要**把 `.env`（真实密钥）、`node_modules/`、`.venv/`、`.ai-config.json` 提交进仓库（`.gitignore` 已覆盖）。
- **不要**提交真实 API Key、密码、token。
- 改动 `app/index.html`（匹配引擎）后必须跑全部单测确认全绿：`node app/tests/match-engine.test.js`（v3.0）、`node app/tests/match-v4.test.js`（v4.0）、`node app/tests/match-v5.test.js`（v5.0）。
- 归档只移放、不删除：历史文件放 `archive/`，旧版本放对应目录，勿直接 `rm`。
- 提交前先自查：`git status` 确认没有误提交敏感文件或无关文件。

## 7. Pull Request / 代码审核

- 大改动建议走分支 + PR，由改动方之外的一名成员 review 后再合并。
- review 重点：数据字段是否「只增不改」、是否动了敏感信息、匹配引擎是否跑过单测、文档是否同步（README/DATA.md/CLAUDE.md）。

## 8. 分工速览

| 成员 | 分工（来源：成员 3 分工图 2026-12-15） |
|------|--------|
| 成员 1 | 项目搭建与网页开发 |
| 成员 2 | 升学资料搜集 |
| 成员 3 | 产品迭代与拓展性数据收集 |
| 成员 4 | PPT/HTML 展示 |
| 成员 5 | 资料整合与汇报 |

（成员名单与具体姓名请以团队最新分工为准，此处按仓库内 `members/成员3/README.md` 记录。）
