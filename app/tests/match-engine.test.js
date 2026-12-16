/**
 * 匹配算法 v3 本地单测（纯规则，不依赖浏览器）
 * 运行：node app/tests/match-engine.test.js
 *
 * v3 关键变化：匹配程度与信息可信度解耦；资格状态独立展示；
 * 维度状态区分「项目不要求 / 未披露 / 学生未提供 / 口径不可比」。
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const HTML_PATH = path.join(__dirname, '..', 'index.html');
const DATA_PATH = path.join(__dirname, '..', 'data', 'programs.json');
const MARK_START = '/* ==== MATCH-ENGINE-START ==== */';
const MARK_END = '/* ==== MATCH-ENGINE-END ==== */';

const html = fs.readFileSync(HTML_PATH, 'utf8');
const i0 = html.indexOf(MARK_START);
const i1 = html.indexOf(MARK_END);
if (i0 < 0 || i1 < 0) throw new Error('未找到 MATCH-ENGINE 标记');
const engineCode = html.slice(i0 + MARK_START.length, i1);

const t = (zh, en) => (zh == null ? en : zh);
const isFilled = v => String(v == null ? '' : v).trim() !== '';
const fnum = v => {
  const n = parseFloat(String(v == null ? '' : v).trim());
  return Number.isFinite(n) ? n : null;
};
const api = new Function('t', 'isFilled', 'fnum', 'state', engineCode + `
  return { MATCH_CFG, MATCH_DIM_LABEL, MATCH_DIM_STATUS, isDomesticExam, scoreProgram,
           mParseGpaReq, mParseLangReq, mParseGreReq, mDetectMajorGroups, mExpMonths,
           mConfidence, mQualState };`)(t, isFilled, fnum, { lang: 'zh' });
const { MATCH_CFG, scoreProgram, mParseGpaReq, mParseLangReq, mParseGreReq, mDetectMajorGroups, mExpMonths } = api;

/* ---------- 测试数据构造 ---------- */
function user(over) {
  return Object.assign({
    school: '', college: '', major: '金融学', level: 'Bachelor', year: '', enroll: '', grad: '', region: '',
    gpa: '3.8', scale: '4.0', rank: '', ielts: '7.0', toefl: '', gre: '325', planned: '',
    degreeTarget: 'Master', entryYear: '', interests: [], fields: [], quant: '3', research: '1', intern: '1'
  }, over || {});
}
function exps(over) {
  return Object.assign({
    research: [{ id: 'r1', title: '金融量化研究助理', org: '金融学院实验室', period: '2024.09 – 至今', body: '负责因子回测与数据分析，产出研究报告', tags: ['Finance'] }],
    intern: [{ id: 'i1', title: '量化研究实习生', org: '某资产管理公司', period: '2025.06 – 2025.09（12 周）', body: '搭建 Python 回测框架，完成 4 个因子组合检验', tags: ['Finance', 'Python'] }],
    competition: []
  }, over || {});
}
function prog(over) {
  return Object.assign({
    id: 'test-1', schoolZh: '测试大学', schoolEn: 'Test University', region: 'UK', country: 'United Kingdom',
    degree: 'Master', program: 'MSc Finance', field: 'Economics & Finance',
    gpaReq: { display: '', normalized_value: null, scale: null, official_text: '' },
    langReq: { display: '', normalized_value: null, scale: null, official_text: '' },
    greReq: { display: '', normalized_value: null, scale: null, official_text: '' },
    academicBackground: '', description: '', conds: []
  }, over || {});
}
const BASE = prog({
  gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0, scale: null, official_text: 'GPA3.0+(官网)' },
  langReq: { display: '雅思6.5/托福90', normalized_value: 6.5, scale: null, official_text: '雅思6.5/托福90' },
  greReq: { display: '全日制需提交GMAT/GRE(官网)；参考GMAT650+/GRE320+', normalized_value: null, scale: null, official_text: '' }
});
const dim = (m, k) => m.dims.find(d => d.key === k);
const hard = (m, k) => m.hard.find(h => h.key === k);

const results = [];
function test(name, fn) {
  try { fn(); results.push([true, name, '']); }
  catch (e) { results.push([false, name, e.message]); }
}

/* ---------- 1. 五维全部有数据 ---------- */
test('1. 五维完整 → 100% 覆盖、高可信、资格确认', () => {
  const m = scoreProgram(BASE, user(), exps());
  assert.strictEqual(m.coveragePct, 100);
  assert.strictEqual(m.confidence, 'high');
  assert.strictEqual(m.qual, 'PASS');
  assert.strictEqual(m.tier, 'safe');
  assert.strictEqual(m.dims.filter(d => d.status === 'scored').length, 5);
  assert.ok(Math.abs(m.dims.reduce((s, d) => s + d.weight, 0) - 1) < 1e-9);
});

/* ---------- 2. 仅 GPA / 语言 / 专业 ---------- */
test('2. 仅三维有数据 → 70% 覆盖、中等可信、仍给出匹配程度', () => {
  const m = scoreProgram(BASE, user({ gre: '', research: '', intern: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(m.coveragePct, 70);
  assert.strictEqual(m.confidence, 'medium');
  assert.ok(['safe', 'match', 'reach'].includes(m.tier), '应给出匹配程度，实际 ' + m.tier);
  assert.strictEqual(m.qual, 'UNVERIFIED', 'GRE 必需但未提供，资格待确认');
  assert.strictEqual(hard(m, 'gre').state, 'UNKNOWN');
});

/* ---------- 3. 部分维度但足以初步参考 ---------- */
test('3. 低覆盖仍保留初步匹配，不强制归为待核实', () => {
  const p = prog({
    gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0 },
    langReq: { display: '', normalized_value: null },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  });
  const m = scoreProgram(p, user({ ielts: '', toefl: '', gre: '', research: '', intern: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(m.coveragePct, 50, 'GPA 30 + 专业 20');
  assert.strictEqual(m.confidence, 'low');
  assert.notStrictEqual(m.tier, 'verify');
  assert.strictEqual(m.qual, 'PASS');
});

/* ---------- 4. GRE 可选且未提交 ---------- */
test('4. GRE 选交未提交 → 不判不符合、不扣分', () => {
  const p = prog(Object.assign({}, BASE, { greReq: { display: 'GMAT/GRE可选(官网)', normalized_value: null } }));
  const m = scoreProgram(p, user({ gre: '' }), exps());
  assert.strictEqual(mParseGreReq(p).status, 'OPTIONAL');
  assert.strictEqual(hard(m, 'gre').state, 'NA');
  assert.strictEqual(dim(m, 'gre').status, 'not_required');
  assert.notStrictEqual(m.tier, 'unfit');
});

/* ---------- 5. 项目未披露 GRE 要求 ---------- */
test('5. GRE 要求未披露 → 资格待确认，但保留初步匹配', () => {
  const p = prog(Object.assign({}, BASE, { greReq: { display: '官网视项目而定，建议提交', normalized_value: null } }));
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(mParseGreReq(p).status, 'UNKNOWN');
  assert.strictEqual(dim(m, 'gre').status, 'not_disclosed');
  assert.strictEqual(hard(m, 'gre').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.ok(['safe', 'match', 'reach'].includes(m.tier));
});

/* ---------- 6. 无 GPA 门槛但有其他学术要求 ---------- */
test('6. 项目未公布 GPA → 不编造基准、不给满分', () => {
  const p = prog(Object.assign({}, BASE, {
    gpaReq: { display: '认可学士学位；官网未设最低均分', normalized_value: null },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  }));
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(mParseGpaReq(p), null);
  assert.strictEqual(dim(m, 'gpa').status, 'not_disclosed');
  assert.strictEqual(dim(m, 'gpa').valid, false);
  assert.notStrictEqual(dim(m, 'gpa').score, 100);
  assert.strictEqual(m.coveragePct, 55, '语言 20 + 专业 20 + 实践 15');
});

/* ---------- 7. GPA 制式不同 ---------- */
test('7. GPA 制式不同 → 口径不可比、资格待确认', () => {
  const m = scoreProgram(BASE, user({ gpa: '88', scale: '100' }), exps());
  assert.strictEqual(dim(m, 'gpa').status, 'incomparable');
  assert.strictEqual(hard(m, 'gpa').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.ok(['safe', 'match', 'reach'].includes(m.tier));
});

/* ---------- 8. 语言总分达标但单项要求未核 ---------- */
test('8. 语言总分达标 + 单项要求 → 不得判 PASS', () => {
  const p = prog(Object.assign({}, BASE, {
    langReq: { display: '雅思7.0(单项≥6.5)/托福100(单项≥22)', normalized_value: 7.0 }
  }));
  const m = scoreProgram(p, user({ ielts: '7.5' }), exps());
  assert.strictEqual(mParseLangReq(p).subRequired, true);
  assert.strictEqual(hard(m, 'lang').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.ok(dim(m, 'lang').score >= 80, '总分仍参与评分');
});

/* ---------- 9. 硬性条件明确 FAIL ---------- */
test('9. GPA 明确低于门槛 → 资格不符、不参与正常推荐', () => {
  const m = scoreProgram(BASE, user({ gpa: '2.5' }), exps());
  assert.strictEqual(hard(m, 'gpa').state, 'FAIL');
  assert.strictEqual(m.qual, 'FAIL');
  assert.strictEqual(m.tier, 'unfit');
});

/* ---------- 10. 硬性条件 UNKNOWN ---------- */
test('10. 英国 2:1 要求 → UNKNOWN，但保留初步匹配程度', () => {
  const p = prog({
    gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 },
    langReq: { display: '雅思6.5/托福90', normalized_value: 6.5 },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  });
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(hard(m, 'gpa').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(m.preliminary, true);
  assert.ok(['safe', 'match', 'reach'].includes(m.tier));
});

/* ---------- 11. 低覆盖率展示 ---------- */
test('11. 覆盖率 < 60% → 低可信 + 参考分，但仍给出匹配程度', () => {
  const p = prog({
    gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 },
    langReq: { display: '雅思6.5/托福90', normalized_value: 6.5 },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  });
  const m = scoreProgram(p, user({ gre: '' }), exps());
  assert.ok(m.coveragePct < 60, '实际 ' + m.coveragePct);
  assert.strictEqual(m.confidence, 'low');
  assert.ok(['safe', 'match', 'reach'].includes(m.tier));
});

/* ---------- 12. 结果确定性 ---------- */
test('12. 同一输入重复计算 → 结果一致', () => {
  const a = JSON.stringify(scoreProgram(BASE, user(), exps()));
  const b = JSON.stringify(scoreProgram(BASE, user(), exps()));
  assert.strictEqual(a, b);
});

/* ---------- 附加：解析器与规则 ---------- */
test('13. GPA 解析：2:1 / 中国85%+ / Bac+3 噪声', () => {
  assert.strictEqual(mParseGpaReq(prog({ gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 } })).scale, 'UK_CLASS');
  const cn = mParseGpaReq(prog({ gpaReq: { display: '中国85%+(Priority list Band A)', normalized_value: 85 } }));
  assert.strictEqual(cn.scale, '100');
  assert.strictEqual(mParseGpaReq(prog({ gpaReq: { display: '本科学位(Bac+3以上)；国际程序=材料评审+面试', normalized_value: 3.0 } })), null);
});
test('14. 语言解析：CN 统考 / IELTS+TOEFL / 单项 / 参考分', () => {
  assert.strictEqual(mParseLangReq(prog({ langReq: { display: '统考外语单科线 60（英语一/英语二）；不要求 IELTS/TOEFL。', normalized_value: 60 } })).kind, 'CN_EXAM');
  const hk = mParseLangReq(prog({ langReq: { display: '雅思6.0(单项≥5.5)/托福80(旧制)或4.5(新制)', normalized_value: 6.0 } }));
  assert.strictEqual(hk.exams.IELTS, 6);
  assert.strictEqual(hk.exams.TOEFL, 80);
  assert.strictEqual(hk.subRequired, true);
  assert.strictEqual(mParseLangReq(prog({ langReq: { display: '雅思7.5/托福103(录取均值)', normalized_value: 7.5 } })).isReference, true);
});
test('15. GRE 解析：必需 / 选交 / 不要求 / 视项目', () => {
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '全日制需提交GMAT/GRE(官网)' } })).status, 'REQUIRED');
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: 'GMAT/GRE可选(官网)' } })).status, 'OPTIONAL');
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '国内统考不要求 GRE/GMAT。' } })).status, 'NOT_REQUIRED');
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '官网视项目而定，建议提交' } })).status, 'UNKNOWN');
});
test('16. 专业分组与经历时长', () => {
  assert.deepStrictEqual(mDetectMajorGroups('B.S. Economics & Computer Science'), ['economics', 'cs']);
  assert.deepStrictEqual(mDetectMajorGroups('应用数学'), ['math']);
  assert.ok(mExpMonths('2024.09 – 至今') >= 12);
  assert.strictEqual(mExpMonths('2023'), 3);
});
test('17. 专业相关性可被项目学术背景文本补强', () => {
  const p = prog({ field: 'CS & Data Science', academicBackground: '欢迎金融、经济等量化背景申请' });
  const m = scoreProgram(p, user({ major: '金融学' }), exps());
  assert.ok(dim(m, 'major').score >= 85, '矩阵 65，文本证据应提升到 85，实际 ' + dim(m, 'major').score);
});
test('18. 维度状态计数完整且和为 5', () => {
  const m = scoreProgram(BASE, user(), exps());
  const sum = Object.values(m.statusCounts).reduce((a, b) => a + b, 0);
  assert.strictEqual(sum, 5);
  Object.keys(m.statusCounts).forEach(k => assert.ok(k in api.MATCH_DIM_STATUS));
});

/* ---------- 真实项目库 ---------- */
function adapt(raw) {
  const en = raw.university_en || raw.university || '';
  return Object.assign({}, raw, {
    schoolZh: raw.university || '', schoolEn: en, program: raw.program_name || '',
    gpaReq: raw.gpa_requirement || {},
    langReq: raw.language_requirement || {},
    greReq: raw.gre_gmat_requirement || {},
    academicBackground: raw.academic_background || '',
    conds: (raw.conditions || []).map(c => {
      const o = { type: c.type, zh: c.label_zh || '', en: c.label_en || '', min: !!c.is_minimum, unit: c.unit || '', officialText: c.official_text || '' };
      if (c.type === 'english') { o.ielts = c.ielts; o.toefl = c.toefl; }
      else if (c.type === 'major') o.kw = c.keywords || [];
      else o.val = c.threshold_value;
      return o;
    })
  });
}
const rawDb = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const programs = rawDb.programs.map(adapt);

test('19. 真实数据全量扫描：不抛异常、结果合法、可重复', () => {
  const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
  programs.forEach(p => {
    const m = scoreProgram(p, demoA, exps());
    if (m.pct != null) assert.ok(m.pct >= 0 && m.pct <= 100, p.id + ' 得分越界');
    assert.ok(m.coveragePct >= 0 && m.coveragePct <= 100);
    assert.ok(['PASS', 'UNVERIFIED', 'FAIL', 'DOMESTIC'].includes(m.qual), p.id + ' 资格状态非法');
    assert.ok(['high', 'medium', 'low'].includes(m.confidence));
    assert.strictEqual(Object.values(m.statusCounts).reduce((a, b) => a + b, 0), 5);
    const again = scoreProgram(p, demoA, exps());
    assert.deepStrictEqual(again, m, p.id + ' 重复计算不一致');
  });
});

/* ---------- 输出 ---------- */
let failed = 0;
results.forEach(([ok, name, msg]) => {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '\n      → ' + msg));
  if (!ok) failed++;
});

/* ---------- 修改前后对比（示例画像 A） ---------- */
const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
const demoExp = exps();
const rows = programs.map(p => scoreProgram(p, demoA, demoExp));
const countBy = (arr, key) => arr.reduce((o, m) => { o[m[key]] = (o[m[key]] || 0) + 1; return o; }, {});
const tierCount = countBy(rows, 'tier');
const qualCount = countBy(rows, 'qual');
const confCount = countBy(rows, 'confidence');
const avgCov = Math.round(rows.reduce((s, m) => s + m.coveragePct, 0) / rows.length);
const statusUse = {};
rows.forEach(m => Object.keys(m.statusCounts).forEach(k => { statusUse[k] = (statusUse[k] || 0) + m.statusCounts[k]; }));

console.log('\n===== 修改前后对比（示例画像 A，' + programs.length + ' 条） =====');
console.log('指标                 v2（上线版）        v3（本次）');
console.log('相对稳妥             ' + '11'.padEnd(18) + (tierCount.safe || 0));
console.log('匹配                 ' + '2'.padEnd(18) + (tierCount.match || 0));
console.log('冲刺                 ' + '0'.padEnd(18) + (tierCount.reach || 0));
console.log('待核实(无法评分)     ' + '178'.padEnd(18) + (tierCount.verify || 0));
console.log('暂不符合             ' + '3'.padEnd(18) + (tierCount.unfit || 0));
console.log('国内统考             ' + '100'.padEnd(18) + (tierCount.domestic || 0));
console.log('平均 Coverage        ' + '46%'.padEnd(18) + avgCov + '%');
console.log('\nv3 资格状态：' + JSON.stringify(qualCount));
console.log('v3 信息可信度：' + JSON.stringify(confCount));
console.log('v3 维度状态使用（按项目次数）：' + JSON.stringify(statusUse));

/* ---------- 弱画像分布（验证冲刺档确实会出现） ---------- */
const demoB = user({ major: '汉语言文学', gpa: '3.0', scale: '4.0', ielts: '', toefl: '', gre: '', research: '', intern: '' });
const rowsB = programs.map(p => scoreProgram(p, demoB, { research: [], intern: [], competition: [] }));
console.log('\n弱画像 B（文学 / GPA3.0 / 无语言 / 无实践）匹配程度分布：' + JSON.stringify(countBy(rowsB, 'tier')));
console.log('弱画像 B 资格状态分布：' + JSON.stringify(countBy(rowsB, 'qual')));

/* ---------- 代表项目抽查 ---------- */
const picks = [];
const hk = programs.find(p => p.id === 'hk-001');
if (hk) picks.push(hk);
const lse = programs.find(p => /London School of Economics|伦敦政治经济学院/.test(p.schoolZh + p.schoolEn));
if (lse) picks.push(lse);
const columbia = programs.find(p => /哥伦比亚/.test(p.schoolZh));
if (columbia) picks.push(columbia);
const cn = programs.find(p => p.region === 'CN');
if (cn) picks.push(cn);

console.log('\n===== 代表项目抽查（示例画像 A） =====');
picks.forEach(p => {
  const m = scoreProgram(p, demoA, demoExp);
  console.log(`${p.id} ${p.schoolZh} ${p.program}`);
  console.log(`  匹配程度=${m.tier}｜资格=${m.qual}｜可信度=${m.confidence}(${m.coveragePct}%)｜得分=${m.pct == null ? 'N/A' : m.pct}`);
  console.log('  维度：' + m.dims.map(d => `${d.key}:${d.valid ? Math.round(d.score) : d.status}`).join('；'));
  console.log('  硬性：' + m.hard.map(h => `${h.key}=${h.state}`).join('；'));
});

console.log('\n' + (failed ? failed + ' 项失败' : '全部 ' + results.length + ' 项通过'));
process.exit(failed ? 1 : 0);
