# AI Academic Planner — 商科研究生申请智能规划助手

> 中山大学岭南学院 | 《经济金融 AI 智能体设计与开源》2026 秋期末项目

## 1. 项目简介与适用场景

### 目标用户与解决的问题

面向商科（经济/金融/管理/会计等）本科学生在研究生申请季面临的信息过载困境：
- 科研项目、竞赛、实习、语言考试分散在不同官网，手动收集和筛选耗时数周
- 不清楚自己的 GPA、语言成绩、经历与目标项目的匹配度
- Deadline 和前置条件（先修课、语言要求）容易遗漏

### 核心功能与任务边界

**做什么：**
1. 📚 **101 条资源数据库** — 覆盖 31 科研项目、22 竞赛、37 实习、11 语言考试，每条含来源、截止、要求、匹配标签
2. 🎯 **画像匹配引擎** — 输入学校/专业/GPA/目标地区，AI 计算各资源的匹配度并推荐
3. 📄 **简历一键导入** — 解析 PDF/DOC/DOCX 简历自动填充学业画像
4. 📅 **行动规划** — 基于匹配结果自动生成近期任务清单

**不做什么：**
- ❌ 不输出录取概率（数据集中无 ML 标签）
- ❌ 不替代学校官网（所有信息标注来源，以官方为准）
- ❌ 不申请任何账号或代为提交申请材料

## 2. 在线访问（不用装任何环境）

### 方式 A：GitHub Pages（推荐，需仓库管理员开启一次）

开启后固定网址：**https://arianatan521-cmd.github.io/ai-**

开启步骤（仓库 owner 操作，只需一次）：
1. 打开 https://github.com/arianatan521-cmd/ai-/settings/pages
2. **Source** 选择 `GitHub Actions`
3. 到 https://github.com/arianatan521-cmd/ai-/actions 点 `Deploy app to GitHub Pages` → `Run workflow`
4. 等 1 分钟后访问上面的网址

> 仓库里已内置 `.github/workflows/pages.yml`，之后每次改 `app/` 并 push 会自动重新部署。

### 方式 B：htmlpreview 即时预览（现在就能用，无需任何设置）

打开这个链接即可直接看到网页：

**https://htmlpreview.github.io/?https://github.com/arianatan521-cmd/ai-/blob/main/app/index.html**

> 该方式通过第三方代理渲染 GitHub 上的原始 HTML。项目库/资源库数据已内嵌在 index.html 里；**AI 顾问与简历/成绩单解析也已改为浏览器内运行**（AI 直连厂商 API，PDF 用 pdf.js、DOCX 用 JSZip），无需本地 Python。仅「项目库导出 Excel/CSV、导入 xlsx」仍需本地服务。

### 方式 C：本地双击（功能最全的前端）

下载 `app/index.html` 后双击打开即可。

---

## 3. 目录结构

```
ai-/
├── README.md                  # 本文件 — 项目说明与启动指南
├── .gitignore                 # Git 忽略规则
├── .env.example               # 环境变量模板（不含真实密钥）
├── DATA.md                    # 数据字典与质量核查文档
│
├── app/                        # 🚀 主应用（最终交付版）
│   ├── index.html              # 单页前端（内联 CSS/JS，内嵌 301 项目 + 101 资源，双击即可用）
│   ├── server.py               # 本地服务：简历解析 + 项目库导入导出 + AI 转发
│   ├── data/programs.json      # 301 条真实硕士项目
│   ├── data/resources_v2.json  # 101 条真实资源
│   └── 使用说明.md
│
├── Pathfinder_AI_修改版_WorkBuddy/   # 🖥️ 早期版本（保留参考，功能少于 app/）
│   ├── index.html             # 单页前端（内联 CSS/JS，中英双语）
│   ├── server.py              # 简历解析本地服务（Python 3 标准库）
│   ├── requirements.txt       # Python 依赖（简历解析服务）
│   ├── 组员使用说明.md
│   ├── 交付说明_边界与使用指南.md
│   └── 测试简历/               # 测试用示例简历（已脱敏）
│
├── data/                      # 📦 v2 资源数据库（4 大类 × 101 条）
│   ├── 科研/  数据/ 数据来源/  # 31 条科研项目
│   ├── 竞赛/  数据/ 数据来源/  # 22 条竞赛
│   ├── 实习/  数据/ 数据来源/  # 37 条实习
│   └── 语言考试/ 数据/数据来源/ # 11 条语言考试
│
├── archive/                   # 🗄️ 归档目录（不删除，只移放）
│   ├── HTML原型迭代/           # 15 个历史 HTML（v1→最终版的设计轨迹）
│   └── 旧版server/server.py    # 根目录旧版简历解析服务（hash 与子目录版不同，保留参考）
│
└── members/                   # 👥 组员个人工作区
    └── 成员3/                 # 过程记录 / 交付物 / 待上传 三栏
```

**各文件用途：**

| 路径 | 用途 |
|------|------|
| `Pathfinder_AI_修改版_WorkBuddy/index.html` | 主应用前端，直接双击打开即可使用大部分功能 |
| `Pathfinder_AI_修改版_WorkBuddy/server.py` | 简历解析本地服务（可选，需要时启动） |
| `data/科研/数据/all_resources.json` | 科研类资源 JSON（含 v2 归一化字段） |
| `data/竞赛/数据/all_resources.json` | 竞赛类资源 JSON |
| `data/实习/数据/all_resources.json` | 实习类资源 JSON |
| `data/语言考试/数据/all_resources.json` | 语言考试类资源 JSON |
| `DATA.md` | 完整字段字典、数据质量问题、版本决策记录 |
| `archive/HTML原型迭代/` | 15 个历史原型，完整展示从 chatgpt第一版 到 Pathfinder_AI 修改版 的演化 |
| `members/成员3/过程记录/` | AI 交互日志导出 + 迭代笔记 |
| `members/成员3/交付物/` | 最终提交的文件 |

## 4. 环境准备与依赖安装

### 环境要求

| 组件 | 要求 |
|------|------|
| 操作系统 | Windows 10+ / macOS 12+ / Linux（已在 Windows + macOS 实测） |
| Python | 3.10+（简历解析服务使用，标准库即可） |
| 浏览器 | Chrome / Edge / Firefox 最新版（推荐 Chromium 内核） |

### 安装命令

```bash
# 克隆仓库
git clone https://github.com/arianatan521-cmd/ai-.git
cd ai-

# 简历解析服务（可选，仅在用上传简历功能时需要）
cd "Pathfinder_AI_修改版_WorkBuddy"
python -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple

# 返回仓库根目录
cd ../
```

## 5. API Key 配置说明

### 不需要任何 Key 也能用

项目库浏览、画像匹配、行动规划、资源检索**全部在前端本地完成**，不调用任何外部 API，无需 Key。

### AI 顾问（可选）需要填写 Key

把模型接到 AI 顾问上需要一把 Key，在网页里的 **左侧栏 → AI 设置** 中配置：

1. **选择厂商**（下拉框，共 10 个预设）
   | 厂商 | Base URL（自动填充） |
   |---|---|
   | DeepSeek | `https://api.deepseek.com` |
   | OpenAI | `https://api.openai.com` |
   | Anthropic | `https://api.anthropic.com/v1` |
   | 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` |
   | 智谱清言 | `https://open.bigmodel.cn/api/paas/v4` |
   | Kimi 月之暗面 | `https://api.moonshot.cn/v1` |
   | 豆包 | `https://ark.cn-beijing.volces.com/api/v3` |
   | SiliconFlow | `https://api.siliconflow.cn/v1` |
   | **MiniMax 海螺** | `https://api.minimaxi.com/v1`（海外用 `https://api.minimax.io/v1`） |
   | Custom 自定义 | 手动填写 |

2. **选择模型**（下拉框自动跟随厂商切换）
3. **只填 API Key** — Base URL 已自动填好且锁定，不用手动输入
4. 点 **保存** → **测试连接**

> 🔐 **密钥安全**：Key 只写入运行 `server.py` 那台机器的 `.env` 文件，不会回传浏览器、不进 localStorage、不打印日志。

### 也支持手动写 .env

```env
DEEPSEEK_API_KEY=你的密钥
# 或使用 .env.example 里的变量名
```


### 安全红线

- ❌ **严禁**将 `.env`（含真实密钥）提交到 Git 仓库
- ❌ **严禁**在代码中硬编码 API Key（如 `sk-` 开头的密钥字符串）
- ✅ 只能提交不含真实密钥的 `.env.example`

## 6. 启动方式与测试样例

### 启动方式

**方式 A：最简便 — 直接双击打开前端**
```
双击 Pathfinder_AI_修改版_WorkBuddy/index.html
```
即可使用全部功能（画像填写、项目匹配、对比、行动规划），**除"上传简历"外**。

**方式 B：完整功能（含简历上传）**
```bash
cd "Pathfinder_AI_修改版_WorkBuddy"
python server.py
# 浏览器打开 http://127.0.0.1:8765
```
端口被占用时自动顺延至 8766–8770，以终端打印为准。

### 最小测试样例

**样例 1：画像匹配（不启动服务）**

1. 双击打开 `index.html`
2. 左侧导航点击"学业快照" → "编辑画像"
3. 填写：
   - 当前学校：中山大学
   - 本科专业：经济学
   - 当前年级：大三
   - GPA：3.85 / 4.0
   - 目标学位：授课型硕士
   - 目标地区：英国、美国
   - 感兴趣领域：经济与金融
4. 点击右上角"匹配项目"按钮
5. **预期输出**：推荐列表出现 LSE MSc Economics、华威大学 MSc Finance 等匹配项目，每条带 AI 匹配度百分比和 deadline

**样例 2：简历解析（启动服务后）**

1. 在 `Pathfinder_AI_修改版_WorkBuddy/测试简历/` 目录下选择任一测试简历
2. 打开前端 → 学业画像 → 点击"上传简历"
3. 选择测试简历文件
4. **预期输出**：系统自动识别学校/专业/GPA/语言分数等 9 个字段，显示为可编辑预览，确认后写入画像

**边界测试：**

| 测试 | 操作 | 预期表现 |
|------|------|---------|
| 缺项画像 | 只填学校，跳过其他必填 | 系统红色提示缺失字段，跳转到对应位置 |
| GPA 超满分 | 填 GPA 3.99 / 4.0 | 系统拦截并提示 "GPA 不得超过满分制" |
| 对比 5 个项目 | 在匹配页勾选 5 个 | 系统拒绝，提示"最多对比 4 个"并恢复未选 |

---

## 数据版本说明

**当前版本：v4.2.0-submission-v2** — 101 条资源，4 大类，所有记录通过 Schema 校验，无空值 required 字段。

| 类别 | 记录数 | 数据来源数 |
|------|--------|-----------|
| 科研（RES） | 31 | 5 批快照 |
| 竞赛（COM） | 22 | 5 批快照 |
| 实习（INT） | 37 | 5 批快照 |
| 语言考试（LANG） | 11 | 4 批快照 |
| **合计** | **101** | **—** |

详细字段字典、数据质量问题和版本迭代决策请见 [`DATA.md`](./DATA.md)。

## 评审说明

本项目对应 PDF 评分标准中的五维：

| 维度 | 对应内容 |
|------|---------|
| ① 问题意识与价值（25分） | 商科研究生申请真实场景，同学/学长经历支撑 |
| ② 人机协作过程（40分） | 完整 AI 交互日志在个人提交中 |
| ③ 核心任务效果（15分） | 101 条数据可追溯来源，标注可靠度 A/B |
| ④ 他人可用性（15分） | 本 README + .env.example + .gitignore + 一键启动 |
| ⑤ 试用验证（15分） | 两位非组员试用反馈在个人/小组表单中 |
