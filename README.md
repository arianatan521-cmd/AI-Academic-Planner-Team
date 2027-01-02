# AI Academic Planner — 商科研究生申请智能规划助手

> 中山大学岭南学院 | 《经济金融 AI 智能体设计与开源》2026 秋期末项目

## 1. 项目简介与适用场景

### 目标用户与解决的问题

面向商科（经济/金融/管理/会计等）本科学生在研究生申请季面临的信息过载困境：
- 科研项目、竞赛、实习、语言考试分散在不同官网，手动收集和筛选耗时数周
- 不清楚自己的 GPA、语言成绩、经历与目标项目的匹配度
- 各项目的申请要求（语言成绩、先修课、国内复试线等）口径不一，容易遗漏或混淆

### 核心功能与任务边界

**做什么：**
1. 📚 **294 条硕士项目库** — 覆盖国内（大陆）100 + 境外（港澳及海外）194，共 150 条可计算的录取条件（GPA/语言/GRE/专业/量化）。字段严格对齐「本地核查版 3.0」表：院校、层次、地区、学院、项目、学位类型、学制、GPA/语言/GRE/专业背景、国内复试线与三科单科线、核查链接；每条含来源与核验状态，ID 连续编号、行序与 3.0 表一致，不含表外信息（学费/截止日期/备注/初试科目等）
2. 📚 **101 条拓展资源库** — 覆盖 31 科研项目、22 竞赛、37 实习、11 语言考试，每条含来源、截止、要求、匹配标签
3. 🎯 **匹配引擎 v5.0（三层 + 第二轴）** — 第一层 A/B/C/X 适配性 + 第二层五维竞争力 + 第三层推荐决策（标准化差异 D、名额分配、候选池）+ 第二轴项目严格度（二维象限），适配优先排序
4. 📄 **简历/成绩单一键导入** — 浏览器内解析 PDF/DOCX/TXT 简历自动填充画像，解析成绩单自动提取课程
5. 📅 **行动规划与竞争力分析** — 基于匹配结果生成任务清单，六维雷达对比差距并给背景提升建议

> 以上功能**全部纯前端运行**（单文件 HTML + 内嵌数据），双击或在线打开即可，无需安装任何环境、无需后端。

**不做什么：**
- ❌ 不输出录取概率（数据集中无 ML 标签）
- ❌ 不替代学校官网（所有信息标注来源，以官方为准）
- ❌ 不申请任何账号或代为提交申请材料

## 2. 在线访问（无需安装）

本项目为**纯前端单文件应用**，不需要安装任何环境即可用。

### 方式 A：GitHub Pages（推荐，需仓库管理员开启一次）

开启后固定网址：**https://arianatan521-cmd.github.io/AI-Academic-Planner-Team/**（以仓库 Settings → Pages 实际显示为准）

开启步骤（仓库 owner 操作，只需一次）：
1. 打开 https://github.com/arianatan521-cmd/AI-Academic-Planner-Team/settings/pages
2. **Source** 选择 `GitHub Actions`
3. 到 https://github.com/arianatan521-cmd/AI-Academic-Planner-Team/actions 点 `Deploy app to GitHub Pages` → `Run workflow`
4. 等 1 分钟后访问上面的网址

> 仓库已内置 `.github/workflows/pages.yml`（部署 `app/` 目录），改 `app/` push 后自动重新部署。

### 方式 B：htmlpreview 即时预览（无需任何设置）

**https://htmlpreview.github.io/?https://github.com/arianatan521-cmd/AI-Academic-Planner-Team/blob/main/app/index.html**

> 通过第三方代理渲染 GitHub 原始 HTML，功能与 Pages 相同。

### 方式 C：本地双击

下载 `app/index.html` 后双击打开即可，无需任何环境。

---

## 3. 目录结构

```
AI-Academic-Planner-Team/
├── README.md                  # 本文件 — 项目说明与启动指南
├── CLAUDE.md                  # 面向 AI 助手的开发说明（架构、红线、改代码约束）
├── CONTRIBUTING.md            # 团队协作规范
├── CHANGELOG.md               # 版本演进记录
├── MATCH-V4-DESIGN.md          # 匹配算法 v4.0 设计（第三层推荐决策）
├── MATCH-V4-VALIDATION.md      # v4.0 回归与敏感性分析
├── MATCH-V5-DESIGN.md          # 匹配算法 v5.0 设计（第二轴项目严格度）
├── MATCH-V5-VALIDATION.md      # v5.0 回归与验证
├── DATA.md                    # 数据字段字典与质量核查文档
├── .gitignore                 # Git 忽略规则
├── .env.example               # 环境变量模板（已随 server.py 弃用，仅作历史参考）
│
├── app/                        # 🚀 主应用（最终交付版，纯前端）
│   ├── index.html              # 单页前端（内联 CSS/JS，内嵌 294 项目 + 101 资源兜底副本）
│   ├── server.py               # 🗄️ 历史遗留（已弃用，勿依赖）
│   ├── requirements.txt        # 历史遗留（server.py 的依赖，已弃用）
│   ├── data/programs.json      # 294 条真实硕士项目（国内 100 + 境外 194）
│   ├── data/resources_v2.json  # 101 条真实拓展资源
│   ├── tests/                  # 匹配算法单测：match-engine(v3.0 20项) / match-v4(15项) / match-v5(13项) / match-score-status(12项)，Node 运行
│   ├── vendor/                 # 离线 JS 库（jszip / pdf.js）
│   └── 使用说明.md             # 最终版用户手册（怎么用）
│
├── Pathfinder_AI_修改版_WorkBuddy/   # 🖥️ 早期 v3 原型（历史保留，请以 app/ 为准）
├── data/                      # 📦 拓展资源数据库（4 大类 × 101 条，v4.2.0-submission-v2）
├── archive/                   # 🗄️ 归档目录（15 个 HTML 原型 + 旧 server，不删除）
└── members/                   # 👥 组员个人工作区（成员1、成员3）
```

**关键文件用途：**

| 路径 | 用途 |
|------|------|
| `app/index.html` | 主应用前端（单文件，无构建），内嵌 294+101 数据兜底副本，唯一入口 |
| `app/data/programs.json` | 硕士项目库（294 条），在线模式下优先加载此文件 |
| `app/data/resources_v2.json` | 拓展资源库（101 条） |
| `app/tests/` | 匹配算法单测：`match-engine.test.js`(v3.0 20项) / `match-v4.test.js`(15项) / `match-v5.test.js`(13项) / `match-score-status.test.js`(12项) |
| `MATCH-V4-DESIGN.md` / `MATCH-V5-DESIGN.md` | 匹配算法 v4.0 / v5.0 设计说明 |
| `MATCH-V4-VALIDATION.md` / `MATCH-V5-VALIDATION.md` | v4.0 / v5.0 真实数据回归、敏感性与抽检 |
| `DATA.md` | 完整字段字典、数据质量陷阱、D1–D17 规范化决策记录 |
| `CLAUDE.md` | 面向 AI 助手的架构说明与改代码约束 |

> `app/server.py` 与 `app/requirements.txt` 是初版遗留的本地服务，**已被弃用**，保留仅作历史参考，不要依赖。

## 4. 环境要求

| 组件 | 要求 | 何时需要 |
|------|------|----------|
| 浏览器 | Chrome / Edge / Firefox 最新版 | 使用应用（唯一必需） |
| Node.js | 任意较新版本 | 仅开发时运行匹配算法单测 |

**使用应用无需安装任何环境**；只有开发时跑单测才需要 Node.js。

## 5. API Key 配置说明

### 不需要任何 Key 也能用

项目库浏览、画像匹配、行动规划、资源检索、简历/成绩单解析、导入导出**全部无需 Key**。

### AI 顾问（可选）需要填写 Key

AI 顾问支持 **10 个预设厂商**（均为 OpenAI 兼容格式），在 **左侧栏 → AI 设置** 中配置：

| 厂商 | Base URL（自动填充） |
|---|---|
| DeepSeek | `https://api.deepseek.com` |
| OpenAI | `https://api.openai.com` |
| Anthropic（兼容模式） | `https://api.anthropic.com/v1` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| 智谱清言 | `https://open.bigmodel.cn/api/paas/v4` |
| Kimi 月之暗面 | `https://api.moonshot.cn/v1` |
| 豆包 | `https://ark.cn-beijing.volces.com/api/v3` |
| SiliconFlow | `https://api.siliconflow.cn/v1` |
| MiniMax 海螺 | `https://api.minimaxi.com/v1`（海外用 `https://api.minimax.io/v1`） |
| Custom 自定义 | 手动填写 |

**Key 存放位置**：只保存在**你本机浏览器的 localStorage**（BYOK，AI 直连厂商，不经过任何服务器），不随备份导出，换浏览器/换电脑需重新填写。

> 部分厂商不允许浏览器直连（CORS 限制）；实测 DeepSeek / MiniMax / 通义 / Kimi / 豆包 / SiliconFlow 可直连，OpenAI / Anthropic 可能被拦截，届时换一个厂商即可。

### 安全红线

- ❌ **严禁**在代码中硬编码 API Key（如 `sk-` 开头的密钥字符串）
- ✅ 密钥只存在用户自己的浏览器 localStorage，不进仓库、不进日志

## 6. 启动方式

### 使用（零环境）

双击 `app/index.html`，或用 §2 的 Pages / htmlpreview 打开即可。

### 开发：运行匹配算法单测

```bash
node app/tests/match-engine.test.js   # v3.0 回归（20 项）
node app/tests/match-v4.test.js       # v4.0 推荐决策层（15 项）
node app/tests/match-v5.test.js       # v5.0 第二轴严格度（13 项）
node app/tests/match-score-status.test.js  # 成绩状态（正式/预期）（12 项）
```

四套单测全部 PASS。算法设计与验证详见 `MATCH-V4-DESIGN.md` / `MATCH-V4-VALIDATION.md` / `MATCH-V5-DESIGN.md` / `MATCH-V5-VALIDATION.md`。

> 分步操作说明见 `app/使用说明.md`。

---

## 数据版本说明

| 数据 | 版本 | 记录数 | 说明 |
|------|------|--------|------|
| 硕士项目库 | 本地核查版 3.0（2026-12-22 对齐） | **294**（国内 100 + 境外 194） | 150 条录取条件，全部 Master，核验状态 Verified；字段与 3.0 表逐条比对 0 处差异 |
| 拓展资源库 | v4.2.0-submission-v2 | **101**（科研 31 / 竞赛 22 / 实习 37 / 语言 11） | 所有记录通过 Schema 校验 |

**项目库口径（2026-12-22）**：以「国内/境外经济金融硕士升学项目库 3.0」为唯一标准，表内字段一条一条对齐，表外派生信息一律不入库——已移除学费（`tuition`）、备注（`notes`）、初试科目（`prerequisites`）、申请截止日期（`application_deadline`），以及描述里的招生计划/推免/统考/复录比、学费/留位费/申请费/奖学金等叙述；项目描述只保留表内可溯源信息（国内为「层次 · 地区 · 学院 + 复试线与单科线」，境外为「地区 · 层次 · 学院」）。官网链接默认与表内「核查链接」同值，国内 8 条另保留官网二级页链接作为补充溯源。294 条 ID 按分区连续编号、行序与 3.0 表一致。

**项目库展示口径（2026-12-22）**：国内详情页只展示复试线（总分）＋政治/外语/业务课单科线＋学制，不再出现 GPA、语言（IELTS/TOEFL）、GRE/GMAT、学术背景等海外口径字段；项目卡片信息行改为「地区（表内城市）· 学位 · 学制 · 复试线 · 达线比」，未填四科预估分时按默认 354 分计算并标注；匹配分析中，国内使用专属「达线分析（国内统考）」块（达线比拆解＋单科线对照＋可评分维度），海外五维/严格度块不对国内渲染；管理类联考（300 分制）按表原样展示单科线并加注说明。**国内与境外项目库均已彻底移除申请截止日期、学费、先修课程等表外字段**：推荐卡 Deadline 行/标签、详情页「申请截止日期」行、更多筛选「截止月份」、导出列与对比表相关行、数据适配层旧字段引用均已清理；拓展资源库（101 条）自身的截止日期逻辑属另一套数据，保留不变。详细清理记录见 [`DATA.md`](./DATA.md) §11.7。

详细字段字典、数据质量问题和版本迭代决策请见 [`DATA.md`](./DATA.md)。

## 评审说明

本项目对应 PDF 评分标准中的五维：

| 维度 | 对应内容 |
|------|---------|
| ① 问题意识与价值（25分） | 商科研究生申请真实场景，同学/学长经历支撑 |
| ② 人机协作过程（40分） | 完整 AI 交互日志在个人提交中 |
| ③ 核心任务效果（15分） | 294 项目 + 101 资源可追溯来源，标注可靠度 A/B |
| ④ 他人可用性（15分） | 本 README + 纯前端一键打开 |
| ⑤ 试用验证（15分） | 两位非组员试用反馈在个人/小组表单中 |
