#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AI Academic Planner — 简历解析本地服务（第三版 · Windows / macOS 通用）

· 仅监听回环地址 127.0.0.1（8765 起被占用自动顺延至 8768），不做任何外发
· 提取引擎：pypdf（PDF）、python-docx（DOCX 正文与表格）、UTF-8 TXT（兼容 BOM）
  三种必需格式在未安装 Word / LibreOffice 的环境即可解析；
  旧 .doc 为可选支持：macOS 检测到 textutil 时自动转换，否则提示另存 .docx 或手填
· 文件在系统临时目录中处理，请求结束后立即删除
· 日志只记录方法、路径与字节数，不输出文件名、简历正文或成绩
· 限制：10 MB、白名单格式（pdf/doc/docx/txt）、子进程 30 秒超时
· 同时托管脚本所在目录的 index.html 与 data/ 目录：从任何工作目录启动都按脚本位置找文件；
  浏览器打开打印的网址即为同源使用，file:// 直接打开页面也可以调用（已允许 CORS）
· 第四版新增：项目库导入/导出（xlsx / csv / json）与 DeepSeek 转发
  - /api/programs/import  上传数据文件 → 解析 + 校验 → 返回预览与错误清单（不写入）
  - /api/programs/export  按 xlsx / csv / json 导出当前项目库
  - /api/ai/config       读取 / 保存 / 删除 AI 配置（密钥写进本地 .env，不回传浏览器）
  - /api/ai/test         真实发起一次模型请求，区分 6 种结果
  - /api/ai/chat         把画像、项目条件与差距交给模型，返回回答
· 密钥安全：API Key 只保存在脚本目录的 .env 中，任何接口都不会把密钥回传浏览器，
  日志与报错里也不打印密钥

运行：python3 server.py（依赖见 requirements.txt：pip install -r requirements.txt）
"""

import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = 8765
MAX_SIZE = 10 * 1024 * 1024          # 10 MB
ALLOWED_EXT = {".pdf", ".doc", ".docx", ".txt"}
SUBPROCESS_TIMEOUT = 30              # 秒
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def log(msg):
    # 只记录方法、路径与字节数，不输出文件名、正文或成绩
    print(msg, flush=True)


def fail(code_zh, code_en, status=400):
    return status, {"error": {"zh": code_zh, "en": code_en}}


# ---------------- 文本提取（Windows / macOS 通用） ----------------

def extract_txt(path):
    try:
        with open(path, "rb") as f:
            raw = f.read()
    except OSError:
        return None, fail("文件读取失败，请重试", "Failed to read the file, please retry")
    if not raw.strip():
        return None, fail("文件内容为空", "The file is empty")
    try:
        return raw.decode("utf-8-sig"), None   # 兼容 UTF-8 BOM
    except UnicodeDecodeError:
        return None, fail("TXT 需为 UTF-8 编码，当前文件无法按 UTF-8 解码；请转码后重试或手填",
                          "TXT must be UTF-8 encoded; re-encode the file or fill the form manually")


def extract_pdf(path):
    try:
        from pypdf import PdfReader
    except ImportError:
        return None, fail("服务器缺少 pypdf 依赖，请运行 pip install -r requirements.txt",
                          "Server missing pypdf; run pip install -r requirements.txt")
    try:
        reader = PdfReader(path)
        if getattr(reader, "is_encrypted", False):
            try:
                if reader.decrypt("") == 0:   # 空口令解不开 → 视为加密
                    return None, fail("该 PDF 已加密，请先解除密码保护",
                                     "This PDF is password-protected; remove encryption first")
            except Exception:
                return None, fail("该 PDF 已加密，请先解除密码保护",
                                  "This PDF is password-protected; remove encryption first")
        pages = [p.extract_text() or "" for p in reader.pages]
    except Exception:
        return None, fail("无法打开该 PDF（文件损坏或不是有效 PDF）",
                          "Cannot open this PDF (corrupted or not a valid PDF)")
    text = "\n".join(pages).strip()
    if not text:
        return None, fail("该 PDF 未包含可提取文本（可能是纯扫描件）。请手填或使用含文字的 PDF",
                          "No extractable text in this PDF (likely a pure scan). Fill manually or use a text PDF")
    return text, None


def extract_docx(path):
    try:
        import docx  # python-docx
    except ImportError:
        return None, fail("服务器缺少 python-docx 依赖，请运行 pip install -r requirements.txt",
                          "Server missing python-docx; run pip install -r requirements.txt")
    try:
        d = docx.Document(path)
    except Exception:
        return None, fail("无法读取该 DOCX（可能已损坏）",
                          "Cannot read this DOCX (it may be corrupted)")
    parts = [p.text for p in d.paragraphs]
    for table in d.tables:                     # 读取表格正文
        for row in table.rows:
            parts.append("  ".join(c.text.strip() for c in row.cells if c.text.strip()))
    text = "\n".join(x for x in parts if x and x.strip()).strip()
    if not text:
        return None, fail("文档中没有可提取的文本", "No extractable text in the document")
    return text, None


def extract_doc(path):
    """旧 .doc：可选支持。macOS 检测到 textutil 则本机转换；否则提示另存 .docx 或手填。"""
    if sys.platform == "darwin" and shutil.which("textutil"):
        try:
            out = subprocess.run(["textutil", "-convert", "txt", "-stdout", path],
                                 capture_output=True, timeout=SUBPROCESS_TIMEOUT)
        except subprocess.TimeoutExpired:
            return None, fail(".doc 转换超时，请另存为 .docx 或手填",
                              ".doc conversion timed out; re-save as .docx or fill manually")
        text = out.stdout.decode("utf-8", errors="replace").strip()
        if out.returncode != 0 or not text:
            return None, fail("无法读取该 .doc（可能已损坏）。请另存为 .docx 后重试",
                              "Cannot read this .doc (it may be corrupted). Re-save as .docx and retry")
        return text, None
    return None, fail(
        "当前系统没有可用的 .doc 转换工具（macOS 自带 textutil；Windows 需安装 Word/LibreOffice 后手动另存为 .docx）。"
        "请将文件另存为 .docx 或 TXT 再上传，或直接在表单手填",
        "No .doc converter on this system (macOS ships textutil; on Windows re-save via Word/LibreOffice). "
        "Re-save the file as .docx or TXT, or fill the form manually")


def extract_file(path, ext):
    if ext == ".txt":
        return extract_txt(path)
    if ext == ".docx":
        return extract_docx(path)
    if ext == ".doc":
        return extract_doc(path)
    if ext == ".pdf":
        return extract_pdf(path)
    return None, fail("暂不支持该格式", "Unsupported format")


# ---------------- 字段规则匹配（中英文常见字段） ----------------

MONTH_RE = r"(20\d{2})\s*[./\-年]\s*(\d{1,2})\s*月?"


def to_month(y, m):
    try:
        y, m = int(y), int(m)
        if 2000 <= y <= 2040 and 1 <= m <= 12:
            return f"{y:04d}-{m:02d}"
    except ValueError:
        pass
    return None


def match_fields(text):
    # 部分 PDF 生成器（如浏览器"打印为 PDF"）会把常用汉字写成 CJK 兼容表意文字 /
    # 部首补充区字符（例：⼤ → 大、⾦ → 金），导致字段正则匹配不到。
    # NFKC 归一化统一映射回标准汉字，同时兼容全角数字、连字（ﬁ → fi）等。
    text = unicodedata.normalize("NFKC", text)
    fields, highlights = {}, []
    snippet = lambda m: text[max(0, m.start() - 24):m.end() + 24].replace("\n", " ").strip()

    def put(key, value, m):
        if value and key not in fields:
            fields[key] = {"value": value, "snippet": snippet(m)}

    # 学校：包含高校关键词的靠前行（取第一处）
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    school_pat = re.compile(r"(大学|学院|University|College|Institute|School of|Polytechnic)", re.I)
    exclude = re.compile(r"(学院奖|奖学金|商学院奖|College of Arts|成绩单|Transcript)", )
    for i, l in enumerate(lines[:12]):
        if school_pat.search(l) and not exclude.search(l):
            val = re.sub(r"^(curriculum vitae|resume|简历|个人简历)[:：\s]*", "", l, flags=re.I).strip()
            if val and len(val) <= 60:
                put("school", val, re.search(re.escape(val[:8]), text) or re.match(r".", text))
                break

    # 专业
    m = re.search(r"(?:专业|Major)[:：\s]*([\u4e00-\u9fa5A-Za-z][\u4e00-\u9fa5A-Za-z &·]+)", text, re.I)
    if m:
        put("major", m.group(1).strip()[:30], m)
    else:
        m = re.search(r"\b(B\.?S\.?|B\.?A\.?|Bachelor)[^\n]{0,60}?(in|of)\s+([A-Z][A-Za-z &]+)", text)
        if m:
            put("major", m.group(3).strip()[:30], m)

    # 年级
    m = re.search(r"(大一|大二|大三|大四|Freshman|Sophomore|Junior|Senior|Year\s*[1-5])", text, re.I)
    if m:
        put("year", m.group(1), m)

    # 预计毕业时间 → YYYY-MM
    m = re.search(r"(?:预计毕业|Expected\s*Graduation|Expected)[^0-9]{0,16}" + MONTH_RE, text, re.I)
    if not m:
        m = re.search(r"(?:毕业|Graduation)[^0-9]{0,12}" + MONTH_RE, text, re.I)
    if m:
        v = to_month(m.group(1), m.group(2))
        if v:
            put("grad", v, m)

    # GPA（数值 + 可选满分制）
    m = re.search(r"GPA[:：\s]*([0-4]\.\d{1,2})(?:\s*/\s*(4\.0|4\.3|5\.0|100))?", text, re.I)
    if m:
        put("gpa", m.group(1), m)
        if m.group(2):
            put("scale", m.group(2), m)

    # IELTS 总分（6.0–9.0 或整数）
    m = re.search(r"IELTS[:：\s]*([6-9](?:\.5|\.0)?)(?![\d])", text, re.I)
    if m:
        put("ielts", m.group(1), m)

    # TOEFL 总分
    m = re.search(r"TOEFL[:：\s]*(\d{2,3})(?![\d])", text, re.I)
    if m and 60 <= int(m.group(1)) <= 120:
        put("toefl", m.group(1), m)

    # GRE 总分（260–340）
    m = re.search(r"GRE[:：\s]*(3[0-2]\d|2[6-9]\d)(?![\d])", text, re.I)
    if m:
        put("gre", m.group(1), m)

    # 经历摘录（实习/项目/研究相关行，最多 5 条）
    hl_pat = re.compile(r"(实习|项目|研究|论文|竞赛|intern|research|project|thesis|competition)", re.I)
    for l in lines:
        if len(highlights) >= 5:
            break
        if hl_pat.search(l) and 8 < len(l) < 90:
            highlights.append(l)

    return fields, highlights


# ---------------- multipart 解析 ----------------

def extract_courses(text):
    """从成绩单正文里提取「课程名 + 成绩」行。只取行尾是成绩的整行，最多 40 门。"""
    grade = r"(A\+|A-|A|B\+|B-|B|C\+|C-|C|D\+|D|F|P|100|[0-9]{1,2}(?:\.[0-9])?)"
    name = r"([A-Za-z一-龥][A-Za-z一-龥0-9\s&/\-()（）·]{1,42}?)"
    pat = re.compile(r"^\s*" + name + r"\s*[:：]?\s+" + grade + r"\s*$")
    out, seen = [], set()
    for line in (text or "").splitlines():
        line = line.strip()
        if not line or len(line) > 80:
            continue
        m = pat.match(line)
        if not m:
            continue
        nm, sc = m.group(1).strip(), m.group(2).strip()
        if len(nm) < 2 or nm.lower() in seen:
            continue
        if re.fullmatch(r"[0-9]+", nm):      # 纯数字行不是课程名
            continue
        seen.add(nm.lower())
        out.append({"name": nm, "score": sc, "scale": "", "term": ""})
        if len(out) >= 40:
            break
    return out


def parse_multipart(body, content_type):
    m = re.search(r'boundary="?([^";]+)"?', content_type)
    if not m:
        return None, fail("请求格式错误（缺少 multipart boundary）", "Bad request (missing multipart boundary)")
    boundary = ("--" + m.group(1)).encode()
    parts = body.split(boundary)
    for part in parts[1:-1]:
        # 只去掉边界两侧的换行，不能用 strip(b"\r\n")：
        # 那会把空文件的空 body 一起剥掉，导致误报「未找到上传的文件字段」
        if part.startswith(b"\r\n"):
            part = part[2:]
        if part.endswith(b"\r\n"):
            part = part[:-2]
        if not part or part == b"--":
            continue
        head_sep = part.find(b"\r\n\r\n")
        if head_sep == -1:
            continue
        head, data = part[:head_sep], part[head_sep + 4:]
        name_m = re.search(rb'filename="([^"]+)"', head)
        if name_m:
            filename = name_m.group(1).decode("utf-8", errors="replace")
            return filename, data, None  # 第一个带 filename 的字段即文件
    return None, None, fail("未找到上传的文件字段（字段名应为 file）", "No file field found (expected field name: file)")




# ==================================================================
# 第四版：项目库导入 / 校验 / 导出
# ==================================================================

PROG_FIELDS = [
    "id", "university", "university_en", "program_name", "country", "country_zh",
    "region", "degree", "degree_zh", "field", "description",
    "gpa_requirement", "language_requirement", "gre_gmat_requirement",
    "academic_background", "prerequisites", "application_deadline",
    "official_url", "source_url", "verification_status", "last_verified", "notes",
    "duration", "tuition", "logo", "mark",
]
REQUIRED_COLS = ["id", "university", "program_name", "region", "degree", "field", "verification_status"]
COND_COLS = ["program_id", "condition_type", "threshold_value", "unit", "is_minimum",
             "applicable_scope", "official_text", "source_url", "verification_status", "last_verified"]
VALID_REGIONS = {"UK", "US", "SG", "HK", "CN", "EU", "CA", "AU", "KR", "MO"}
VALID_STATUS = {"Verified", "Pending", "Outdated"}
VALID_COND_TYPES = {"gpa", "english", "major", "quant", "gre"}
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

ENV_PATH = os.path.join(BASE_DIR, ".env")
AICFG_PATH = os.path.join(BASE_DIR, ".ai-config.json")


def _num(v):
    if v is None or v == "":
        return None
    try:
        return float(str(v).strip())
    except ValueError:
        return None


def _bool(v):
    return str(v).strip().lower() in ("1", "true", "yes", "y", "是", "必填")


def _split_req(text):
    """把 'GPA ≥ 3.5（4.0 制）' 这类文本尽量拆成 display / value。
    JSON 导入时该字段可能本身就是对象，直接保留其结构。"""
    if isinstance(text, dict):
        return {"display": str(text.get("display") or ""),
                "normalized_value": _num(text.get("normalized_value")),
                "scale": text.get("scale"),
                "official_text": str(text.get("official_text") or text.get("display") or "")}
    t = str(text or "")
    m = re.search(r"\d+(?:\.\d+)?", t)
    return {"display": t, "normalized_value": _num(m.group(0)) if m else None,
            "scale": None, "official_text": t}


def read_xlsx(path):
    try:
        import openpyxl
    except ImportError:
        return None, fail("缺少 openpyxl，请先执行 pip install -r requirements.txt",
                          "openpyxl missing — run pip install -r requirements.txt", 500)
    wb = openpyxl.load_workbook(path, data_only=True)
    if "项目基本信息" not in wb.sheetnames:
        return None, fail("Excel 缺少「项目基本信息」工作表",
                          "Missing worksheet 「项目基本信息」")
    ws = wb["项目基本信息"]
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return None, fail("「项目基本信息」工作表为空", "Worksheet 「项目基本信息」 is empty")
    header = [str(c).strip() if c is not None else "" for c in rows[0]]
    missing = [c for c in REQUIRED_COLS if c not in header]
    if missing:
        return None, fail("缺少必需列：" + "、".join(missing), "Missing required columns: " + ", ".join(missing))
    programs = []
    for r in rows[1:]:
        if not any(c is not None and str(c).strip() for c in r):
            continue
        rec = {header[i]: ("" if i >= len(r) or r[i] is None else r[i]) for i in range(len(header)) if header[i]}
        programs.append(rec)
    conds = []
    if "录取条件" in wb.sheetnames:
        cw = wb["录取条件"]
        crows = list(cw.iter_rows(values_only=True))
        if crows:
            chead = [str(c).strip() if c is not None else "" for c in crows[0]]
            for r in crows[1:]:
                if not any(c is not None and str(c).strip() for c in r):
                    continue
                conds.append({chead[i]: ("" if i >= len(r) or r[i] is None else r[i]) for i in range(len(chead)) if chead[i]})
    return {"programs": programs, "conditions": conds}, None


def read_csv(path):
    import csv as _csv
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        reader = _csv.DictReader(f)
        if not reader.fieldnames:
            return None, fail("CSV 没有表头", "CSV has no header row")
        header = [h.strip() for h in reader.fieldnames if h]
        missing = [c for c in REQUIRED_COLS if c not in header]
        if missing:
            return None, fail("缺少必需列：" + "、".join(missing), "Missing required columns: " + ", ".join(missing))
        programs = [{k: (v if v is not None else "") for k, v in row.items() if k} for row in reader]
    # CSV 只有一个表，条件放在 conditions_json 列里（导出时写入），这里还原成列表
    for idx, rec in enumerate(programs, start=2):
        blob = str(rec.pop("conditions_json", "") or "").strip()
        if not blob:
            continue
        try:
            parsed = json.loads(blob)
        except json.JSONDecodeError:
            return None, fail(
                "第 %d 行 conditions_json 不是合法 JSON，请用 Excel 打开另存为 .xlsx 后再导入" % idx,
                "Row %d conditions_json is not valid JSON — re-save as .xlsx and import again" % idx)
        if isinstance(parsed, list):
            rec["conditions"] = parsed
    return {"programs": programs, "conditions": []}, None


def read_json(path):
    try:
        with open(path, "r", encoding="utf-8-sig") as f:
            data = json.load(f)
    except json.JSONDecodeError as exc:
        return None, fail("JSON 解析失败：第 %d 行第 %d 列" % (exc.lineno, exc.colno),
                          "JSON parse error at line %d col %d" % (exc.lineno, exc.colno))
    if isinstance(data, dict) and "programs" in data:
        return {"programs": data.get("programs") or [], "conditions": data.get("conditions") or [],
                "_meta": data.get("_meta") or {}}, None
    if isinstance(data, list):
        return {"programs": data, "conditions": []}, None
    return None, fail("JSON 结构不对：应为 {programs:[...]} 或 [...]",
                      "Bad JSON structure: expected {programs:[...]} or [...]")


def normalize_programs(raw):
    """把表格行规整成 19 字段结构，并把条件表挂到项目上。"""
    cond_by_id = {}
    for c in raw.get("conditions") or []:
        pid = str(c.get("program_id") or "").strip()
        if pid:
            cond_by_id.setdefault(pid, []).append(c)

    out, issues = [], []
    seen = set()
    for idx, r in enumerate(raw.get("programs") or [], start=2):
        pid = str(r.get("id") or "").strip()
        if not pid:
            issues.append({"row": idx, "field": "id", "level": "error",
                           "zh": "第 %d 行缺少 id" % idx, "en": "Row %d missing id" % idx})
            continue
        if pid in seen:
            issues.append({"row": idx, "field": "id", "level": "error",
                           "zh": "第 %d 行 id「%s」重复" % (idx, pid), "en": "Row %d duplicate id '%s'" % (idx, pid)})
            continue
        seen.add(pid)

        region = str(r.get("region") or "").strip().upper()
        if region and region not in VALID_REGIONS:
            issues.append({"row": idx, "field": "region", "level": "error",
                           "zh": "第 %d 行地区「%s」不在支持列表（%s）" % (idx, region, "/".join(sorted(VALID_REGIONS))),
                           "en": "Row %d region '%s' not supported" % (idx, region)})
            region = ""
        status = str(r.get("verification_status") or "Pending").strip()
        if status not in VALID_STATUS:
            issues.append({"row": idx, "field": "verification_status", "level": "error",
                           "zh": "第 %d 行核验状态「%s」不是 Verified / Pending / Outdated" % (idx, status),
                           "en": "Row %d verification_status '%s' invalid" % (idx, status)})
            status = "Pending"
        lv = str(r.get("last_verified") or "").strip()
        if lv and not DATE_RE.match(lv):
            issues.append({"row": idx, "field": "last_verified", "level": "warn",
                           "zh": "第 %d 行最后核验日期「%s」不是 YYYY-MM-DD" % (idx, lv),
                           "en": "Row %d last_verified '%s' is not YYYY-MM-DD" % (idx, lv)})
        for col in REQUIRED_COLS:
            if col in ("region", "verification_status"):
                continue
            if not str(r.get(col) or "").strip():
                issues.append({"row": idx, "field": col, "level": "warn",
                               "zh": "第 %d 行缺少「%s」，页面会显示待核验" % (idx, col),
                               "en": "Row %d missing '%s'" % (idx, col)})

        gpa_txt = str(r.get("gpa_requirement") or "")
        lang_txt = str(r.get("language_requirement") or "")
        gre_txt = str(r.get("gre_gmat_requirement") or "")
        prog = {
            "id": pid,
            "university": str(r.get("university") or "").strip(),
            "university_en": str(r.get("university_en") or "").strip(),
            "program_name": str(r.get("program_name") or "").strip(),
            "country": str(r.get("country") or "").strip(),
            "country_zh": str(r.get("country_zh") or "").strip(),
            "region": region,
            "degree": str(r.get("degree") or "").strip(),
            "degree_zh": str(r.get("degree_zh") or "").strip(),
            "field": str(r.get("field") or "").strip(),
            "description": str(r.get("description") or "").strip(),
            "gpa_requirement": _split_req(gpa_txt),
            "language_requirement": _split_req(lang_txt),
            "gre_gmat_requirement": _split_req(gre_txt),
            "academic_background": str(r.get("academic_background") or "").strip(),
            "prerequisites": str(r.get("prerequisites") or "").strip(),
            "application_deadline": str(r.get("application_deadline") or "").strip(),
            "official_url": str(r.get("official_url") or "").strip(),
            "source_url": str(r.get("source_url") or "").strip(),
            "verification_status": status,
            "last_verified": lv,
            "notes": str(r.get("notes") or "").strip(),
            "duration": str(r.get("duration") or "").strip(),
            "tuition": str(r.get("tuition") or "").strip(),
            "logo": str(r.get("logo") or "").strip(),
            "mark": str(r.get("mark") or "").strip(),
            "conditions": [],
        }
        own_conds = r.get("conditions")
        cond_src = own_conds if isinstance(own_conds, list) and own_conds else cond_by_id.get(pid, [])
        for ci, c in enumerate(cond_src, start=2):
            ctype = str(c.get("condition_type") or c.get("type") or "").strip().lower()
            if ctype not in VALID_COND_TYPES:
                issues.append({"row": ci, "field": "condition_type", "level": "warn",
                               "zh": "项目「%s」第 %d 条条件类型「%s」不在支持范围（%s），该条不参与匹配" % (pid, ci, ctype, "/".join(sorted(VALID_COND_TYPES))),
                               "en": "Program '%s' condition %d type '%s' unsupported" % (pid, ci, ctype)})
                continue
            cond = {
                "type": ctype,
                "label_zh": str(c.get("label_zh") or c.get("official_text") or "").strip(),
                "label_en": str(c.get("label_en") or c.get("official_text") or "").strip(),
                "threshold_value": _num(c.get("threshold_value")),
                "unit": str(c.get("unit") or "").strip(),
                "is_minimum": _bool(c.get("is_minimum")),
                "applicable_scope": str(c.get("applicable_scope") or "").strip(),
                "official_text": str(c.get("official_text") or "").strip(),
                "source_url": str(c.get("source_url") or "").strip(),
                "verification_status": str(c.get("verification_status") or status).strip(),
                "last_verified": str(c.get("last_verified") or lv or "").strip(),
            }
            if ctype == "english":
                cond["ielts"] = _num(c.get("ielts"))
                cond["toefl"] = _num(c.get("toefl"))
            if ctype == "major":
                kw = c.get("keywords")
                if isinstance(kw, list):
                    cond["keywords"] = [str(x).strip() for x in kw if str(x).strip()]
                else:
                    cond["keywords"] = [x.strip() for x in re.split(r"[,，;；|]", str(kw or "")) if x.strip()]
            prog["conditions"].append(cond)
        out.append(prog)
    return out, issues


def export_xlsx(programs):
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "项目基本信息"
    ws.append(PROG_FIELDS)
    for pr in programs:
        ws.append([
            pr.get("id", ""), pr.get("university", ""), pr.get("university_en", ""), pr.get("program_name", ""),
            pr.get("country", ""), pr.get("country_zh", ""), pr.get("region", ""), pr.get("degree", ""),
            pr.get("degree_zh", ""), pr.get("field", ""), pr.get("description", ""),
            (pr.get("gpa_requirement") or {}).get("display", ""),
            (pr.get("language_requirement") or {}).get("display", ""),
            (pr.get("gre_gmat_requirement") or {}).get("display", ""),
            pr.get("academic_background", ""), pr.get("prerequisites", ""), pr.get("application_deadline", ""),
            pr.get("official_url", ""), pr.get("source_url", ""), pr.get("verification_status", ""),
            pr.get("last_verified", ""), pr.get("notes", ""), pr.get("duration", ""), pr.get("tuition", ""),
            pr.get("logo", ""), pr.get("mark", ""),
        ])
    cw = wb.create_sheet("录取条件")
    cw.append(COND_COLS + ["label_zh", "label_en", "ielts", "toefl", "keywords"])
    for pr in programs:
        for c in pr.get("conditions") or []:
            cw.append([
                pr.get("id", ""), c.get("type", ""), c.get("threshold_value", ""), c.get("unit", ""),
                "是" if c.get("is_minimum") else "否", c.get("applicable_scope", ""),
                c.get("official_text", ""), c.get("source_url", ""), c.get("verification_status", ""),
                c.get("last_verified", ""), c.get("label_zh", ""), c.get("label_en", ""),
                c.get("ielts", ""), c.get("toefl", ""), "|".join(c.get("keywords") or []),
            ])
    import io
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def export_csv(programs):
    import csv as _csv
    import io
    buf = io.StringIO()
    w = _csv.writer(buf)
    w.writerow(PROG_FIELDS + ["conditions_json"])
    for pr in programs:
        w.writerow([
            pr.get("id", ""), pr.get("university", ""), pr.get("university_en", ""), pr.get("program_name", ""),
            pr.get("country", ""), pr.get("country_zh", ""), pr.get("region", ""), pr.get("degree", ""),
            pr.get("degree_zh", ""), pr.get("field", ""), pr.get("description", ""),
            (pr.get("gpa_requirement") or {}).get("display", ""),
            (pr.get("language_requirement") or {}).get("display", ""),
            (pr.get("gre_gmat_requirement") or {}).get("display", ""),
            pr.get("academic_background", ""), pr.get("prerequisites", ""), pr.get("application_deadline", ""),
            pr.get("official_url", ""), pr.get("source_url", ""), pr.get("verification_status", ""),
            pr.get("last_verified", ""), pr.get("notes", ""), pr.get("duration", ""), pr.get("tuition", ""),
            pr.get("logo", ""), pr.get("mark", ""),
            # CSV 单表放不下第二个工作表，条件整体序列化进这一列，导入时自动还原
            json.dumps(pr.get("conditions") or [], ensure_ascii=False),
        ])
    return buf.getvalue().encode("utf-8-sig")


# ==================================================================
# 第四版：AI 配置与转发（密钥只存本地 .env，绝不回传浏览器）
# ==================================================================

def read_env_key():
    try:
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line.startswith("DEEPSEEK_API_KEY="):
                    return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return os.environ.get("DEEPSEEK_API_KEY", "").strip()


def write_env_key(key):
    lines = []
    try:
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            lines = [l for l in f.readlines() if not l.strip().startswith("DEEPSEEK_API_KEY=")]
    except OSError:
        lines = []
    if key:
        lines.append("DEEPSEEK_API_KEY=%s\n" % key)
    with open(ENV_PATH, "w", encoding="utf-8") as f:
        f.writelines(lines)
    try:
        os.chmod(ENV_PATH, 0o600)
    except OSError:
        pass


def read_ai_cfg():
    cfg = {"baseUrl": "https://api.deepseek.com", "model": "deepseek-chat"}
    try:
        with open(AICFG_PATH, "r", encoding="utf-8") as f:
            cfg.update(json.load(f))
    except (OSError, json.JSONDecodeError):
        pass
    return cfg


def write_ai_cfg(base_url, model):
    cfg = read_ai_cfg()
    if base_url:
        cfg["baseUrl"] = base_url.rstrip("/")
    if model:
        cfg["model"] = model
    with open(AICFG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    return cfg


def call_model(messages, temperature=0.3, timeout=60):
    """真实发起一次模型请求。返回 (ok, payload_or_error)。"""
    key = read_env_key()
    if not key:
        return False, {"code": "not_configured", "zh": "尚未配置 API 密钥", "en": "API key not configured"}
    cfg = read_ai_cfg()
    url = cfg["baseUrl"].rstrip("/") + "/chat/completions"
    body = json.dumps({"model": cfg["model"], "messages": messages, "temperature": temperature,
                       "stream": False}).encode("utf-8")
    req = urllib.request.Request(url, data=body, method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("Authorization", "Bearer " + key)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return True, data
    except urllib.error.HTTPError as exc:
        code = exc.code
        try:
            detail = json.loads(exc.read().decode("utf-8", errors="replace"))
            msg = (detail.get("error") or {}).get("message") or ""
        except Exception:
            msg = ""
        if code == 401:
            return False, {"code": "bad_key", "zh": "密钥无效或已过期", "en": "Invalid or expired API key"}
        if code == 402:
            return False, {"code": "no_balance", "zh": "账户余额不足", "en": "Insufficient balance"}
        if code == 404:
            return False, {"code": "model_or_url", "zh": "模型不可用或 Base URL 不正确", "en": "Model unavailable or wrong Base URL"}
        if code == 429:
            return False, {"code": "rate_limit", "zh": "请求过于频繁，请稍后重试", "en": "Rate limited — retry later"}
        return False, {"code": "http_error", "zh": "接口返回错误 %d %s" % (code, msg[:80]), "en": "HTTP %d %s" % (code, msg[:80])}
    except urllib.error.URLError as exc:
        return False, {"code": "network", "zh": "网络连接失败：%s" % (exc.reason,), "en": "Network failure: %s" % (exc.reason,)}
    except Exception as exc:
        return False, {"code": "unknown", "zh": "调用失败：%s" % type(exc).__name__, "en": "Call failed: %s" % type(exc).__name__}


# ---------------- HTTP Handler ----------------

class Handler(BaseHTTPRequestHandler):
    server_version = "AIAcademicPlannerParser/1.0"

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, status, obj):
        payload = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self._cors()
        self.end_headers()
        self.wfile.write(payload)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        # 任何带查询串的地址（/?x=1、/index.html?v=2、/data/programs.json?t=1）都按去掉查询串后的路径处理
        self.path = self.path.split("?", 1)[0]
        if self.path in ("/", "/index.html"):
            try:
                with open(os.path.join(BASE_DIR, "index.html"), "rb") as f:
                    data = f.read()
            except OSError:
                return self._send_json(500, {"error": {"zh": "index.html 不存在", "en": "index.html not found"}})
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if self.path == "/health":
            return self._send_json(200, {"ok": True, "service": "resume-parser"})
        if self.path == "/api/ai/config":
            cfg = read_ai_cfg()
            has_key = bool(read_env_key())
            return self._send_json(200, {
                "configured": has_key,
                "baseUrl": cfg["baseUrl"], "model": cfg["model"],
                "status": "configured_untested" if has_key else "unconfigured",
            })
        if self.path.startswith("/data/"):
            rel = self.path[len("/data/"):].split("?")[0]
            if not rel or ".." in rel or "/" in rel or "\\" in rel:
                return self._send_json(404, {"error": {"zh": "文件不存在", "en": "Not found"}})
            fpath = os.path.join(BASE_DIR, "data", rel)
            if not os.path.isfile(fpath):
                return self._send_json(404, {"error": {"zh": "文件不存在", "en": "Not found"}})
            with open(fpath, "rb") as f:
                data = f.read()
            ctype = "application/json; charset=utf-8" if rel.endswith(".json") else "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self._cors()
            self.end_headers()
            self.wfile.write(data)
            return
        self._send_json(404, {"error": {"zh": "接口不存在", "en": "Not found"}})

    def do_DELETE(self):
        if self.path == "/api/ai/config":
            write_env_key("")
            log("DELETE /api/ai/config 200")
            return self._send_json(200, {"ok": True, "configured": False})
        self._send_json(404, {"error": {"zh": "接口不存在", "en": "Not found"}})

    def _read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return None, fail("请求体为空", "Empty request body")
        if length > MAX_SIZE:
            return None, fail("请求体超过 10 MB 上限", "Body exceeds the 10 MB limit", 413)
        try:
            return json.loads(self.rfile.read(length).decode("utf-8")), None
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, fail("请求体不是合法 JSON", "Body is not valid JSON")

    def do_POST(self):
        if self.path == "/api/programs/import":
            return self._handle_import()
        if self.path == "/api/programs/export":
            return self._handle_export()
        if self.path == "/api/ai/config":
            return self._handle_ai_config()
        if self.path == "/api/ai/test":
            return self._handle_ai_test()
        if self.path == "/api/ai/chat":
            return self._handle_ai_chat()
        if self.path != "/api/parse-resume":
            return self._send_json(404, {"error": {"zh": "接口不存在", "en": "Not found"}})
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return self._send_json(*fail("请求体为空", "Empty request body"))
        if length > MAX_SIZE:
            return self._send_json(*fail("文件超过 10 MB 上限", "File exceeds the 10 MB limit", 413))
        body = self.rfile.read(length)
        ctype = self.headers.get("Content-Type", "")
        parsed = parse_multipart(body, ctype)
        if len(parsed) == 2:
            return self._send_json(*parsed[1])
        filename, data, err = parsed
        if err:
            return self._send_json(*err)
        ext = os.path.splitext(filename)[1].lower()
        if ext not in ALLOWED_EXT:
            return self._send_json(*fail(
                "暂不支持该格式。本服务支持含文本的 PDF、DOCX、UTF-8 TXT（.doc 为可选支持）",
                "Unsupported format. Supported: text-based PDF, DOCX, UTF-8 TXT (.doc is optional)"))
        if not data.strip():
            return self._send_json(*fail("文件内容为空，请重新选择有效文件", "The file is empty — choose a valid file"))

        tmpdir = tempfile.mkdtemp(prefix="pf-resume-")
        try:
            tmppath = os.path.join(tmpdir, "upload" + ext)
            with open(tmppath, "wb") as f:
                f.write(data)
            text, err = extract_file(tmppath, ext)
            if err:
                return self._send_json(*err)
            fields, highlights = match_fields(text)
            courses = extract_courses(text)
            log(f"POST /api/parse-resume 200  ext={ext} bytes={len(data)} fields={list(fields)}")
            return self._send_json(200, {
                "fileName": filename,
                "text": text[:20000],
                "fields": fields,
                "highlights": highlights,
                "courses": courses,
            })
        except Exception as exc:  # 兜底：不泄漏正文
            log(f"POST /api/parse-resume 500  ext={os.path.splitext(filename)[1].lower()} err={type(exc).__name__}")
            return self._send_json(*fail("解析服务内部错误，请重试或手填", "Internal parsing error; retry or fill manually", 500))
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)


    # ---------- 项目库导入：只解析与校验，不写入 ----------
    def _handle_import(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return self._send_json(*fail("请求体为空", "Empty request body"))
        if length > MAX_SIZE:
            return self._send_json(*fail("文件超过 10 MB 上限", "File exceeds the 10 MB limit", 413))
        body = self.rfile.read(length)
        parsed = parse_multipart(body, self.headers.get("Content-Type", ""))
        if len(parsed) == 2:
            return self._send_json(*parsed[1])
        filename, data, err = parsed
        if err:
            return self._send_json(*err)
        ext = os.path.splitext(filename)[1].lower()
        if ext not in (".xlsx", ".csv", ".json"):
            return self._send_json(*fail(
                "不支持该格式，请另存为 .xlsx / .csv / .json",
                "Unsupported format — save as .xlsx / .csv / .json"))
        if not data.strip():
            return self._send_json(*fail("文件内容为空，请重新选择有效文件", "The file is empty"))
        tmpdir = tempfile.mkdtemp(prefix="pf-prog-")
        try:
            tmppath = os.path.join(tmpdir, "upload" + ext)
            with open(tmppath, "wb") as f:
                f.write(data)
            reader = {".xlsx": read_xlsx, ".csv": read_csv, ".json": read_json}[ext]
            raw, err = reader(tmppath)
            if err:
                return self._send_json(*err)
            programs, issues = normalize_programs(raw)
            errors = [i for i in issues if i["level"] == "error"]
            warns = [i for i in issues if i["level"] == "warn"]
            log("POST /api/programs/import 200  ext=%s programs=%d errors=%d warns=%d"
                % (ext, len(programs), len(errors), len(warns)))
            return self._send_json(200, {
                "fileName": filename,
                "programs": programs,
                "conditionCount": sum(len(p.get("conditions") or []) for p in programs),
                "errors": errors, "warnings": warns,
                "meta": raw.get("_meta") or {},
            })
        except Exception as exc:
            log("POST /api/programs/import 500  err=%s" % type(exc).__name__)
            return self._send_json(*fail("导入解析失败：%s" % type(exc).__name__,
                                         "Import failed: %s" % type(exc).__name__, 500))
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)

    # ---------- 项目库导出 ----------
    def _handle_export(self):
        payload, err = self._read_json_body()
        if err:
            return self._send_json(*err)
        fmt = (payload.get("format") or "xlsx").lower()
        programs = payload.get("programs") or []
        if not isinstance(programs, list):
            return self._send_json(*fail("programs 必须是数组", "programs must be an array"))
        try:
            if fmt == "json":
                data = json.dumps({"_meta": {"dataset": "AI Academic Planner 项目库",
                                             "exportedAt": datetime.now().strftime("%Y-%m-%d %H:%M")},
                                   "programs": programs}, ensure_ascii=False, indent=2).encode("utf-8")
                ctype, fname = "application/json; charset=utf-8", "programs.json"
            elif fmt == "csv":
                data = export_csv(programs)
                ctype, fname = "text/csv; charset=utf-8", "programs.csv"
            else:
                data = export_xlsx(programs)
                ctype, fname = ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                "programs.xlsx")
        except ImportError:
            return self._send_json(*fail("缺少 openpyxl，请先执行 pip install -r requirements.txt",
                                         "openpyxl missing", 500))
        except Exception as exc:
            return self._send_json(*fail("导出失败：%s" % type(exc).__name__,
                                         "Export failed: %s" % type(exc).__name__, 500))
        log("POST /api/programs/export 200  fmt=%s programs=%d" % (fmt, len(programs)))
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Disposition", 'attachment; filename="%s"' % fname)
        self._cors()
        self.end_headers()
        self.wfile.write(data)

    # ---------- AI 配置：保存 baseUrl / model / key ----------
    def _handle_ai_config(self):
        payload, err = self._read_json_body()
        if err:
            return self._send_json(*err)
        base_url = str(payload.get("baseUrl") or "").strip()
        model = str(payload.get("model") or "").strip()
        key = str(payload.get("key") or "").strip()
        if base_url and not base_url.startswith(("http://", "https://")):
            return self._send_json(*fail("Base URL 必须以 http:// 或 https:// 开头",
                                         "Base URL must start with http:// or https://"))
        cfg = write_ai_cfg(base_url, model)
        if key:
            write_env_key(key)
        log("POST /api/ai/config 200  key=%s" % ("saved" if key else "unchanged"))
        return self._send_json(200, {"ok": True, "configured": bool(read_env_key()),
                                     "baseUrl": cfg["baseUrl"], "model": cfg["model"]})

    # ---------- AI 测试连接：真实发一次请求 ----------
    def _handle_ai_test(self):
        ok, res = call_model([{"role": "user", "content": "ping"}], temperature=0, timeout=30)
        if ok:
            log("POST /api/ai/test 200  ok")
            return self._send_json(200, {"ok": True, "status": "connected",
                                         "zh": "连接成功", "en": "Connected"})
        log("POST /api/ai/test 200  fail=%s" % res.get("code"))
        return self._send_json(200, {"ok": False, "status": "failed", **res})

    # ---------- AI 对话 ----------
    def _handle_ai_chat(self):
        payload, err = self._read_json_body()
        if err:
            return self._send_json(*err)
        messages = payload.get("messages") or []
        if not isinstance(messages, list) or not messages:
            return self._send_json(*fail("messages 不能为空", "messages must be a non-empty array"))
        ok, res = call_model(messages, temperature=0.3, timeout=90)
        if not ok:
            log("POST /api/ai/chat 200  fail=%s" % res.get("code"))
            return self._send_json(200, {"ok": False, **res})
        try:
            reply = res["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            return self._send_json(200, {"ok": False, "code": "bad_response",
                                         "zh": "模型返回格式异常", "en": "Unexpected model response"})
        log("POST /api/ai/chat 200  ok")
        return self._send_json(200, {"ok": True, "reply": reply})

    def log_message(self, fmt, *args):
        log("%s - %s" % (self.address_string(), fmt % args))


def main():
    srv = None
    for port in range(PORT, PORT + 4):  # 8765–8768（与前端探测范围一致）
        try:
            srv = ThreadingHTTPServer((HOST, port), Handler)
            break
        except OSError:
            print(f"端口 {port} 被占用，尝试下一个…", flush=True)
    if srv is None:
        print("8765–8768 端口均被占用，退出。", flush=True)
        sys.exit(1)
    print(f"AI Academic Planner 本地服务已启动：http://{HOST}:{srv.server_address[1]}")
    print("仅监听本机回环地址；上传文件在临时目录处理并在请求结束后删除。Ctrl+C 退出。", flush=True)
    print("接口：/health  /api/parse-resume  /api/programs/import  /api/programs/export  /api/ai/config  /api/ai/test  /api/ai/chat", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
        srv.server_close()


if __name__ == "__main__":
    main()
