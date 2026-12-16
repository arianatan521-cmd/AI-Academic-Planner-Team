/**
 * 匹配算法 v2 本地单测（不依赖浏览器）
 * 运行：node app/tests/match-engine.test.js
 *
 * 做法：从 app/index.html 截取 MATCH-ENGINE-START/END 之间的纯函数代码，
 * 注入 t / isFilled / fnum 后直接调用，覆盖交接文档要求的 10 类场景。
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
  return { MATCH_CFG, MATCH_DIM_LABEL, isDomesticExam, scoreProgram, mParseGpaReq, mParseLangReq,
           mParseGreReq, mDetectMajorGroups, mExpMonths };`)(t, isFilled, fnum, { lang: 'zh' });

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
  langReq: { display: '雅思6.5(单项6.0)/托福90', normalized_value: 6.5, scale: null, official_text: '雅思6.5(单项6.0)/托福90' },
  greReq: { display: 'GRE/GMAT非必需(官网)', normalized_value: null, scale: null, official_text: 'GRE/GMAT非必需(官网)' }
});
const dim = (m, k) => m.dims.find(d => d.key === k);
const hard = (m, k) => m.hard.find(h => h.key === k);

const results = [];
function test(name, fn) {
  try { fn(); results.push([true, name, '']); }
  catch (e) { results.push([false, name, e.message]); }
}

/* ---------- 1. 条件全部满足 ---------- */
test('1. 条件全部满足 → 正常计算并分层', () => {
  const m = scoreProgram(BASE, user(), exps());
  assert.ok(m.pct != null && m.pct >= 85, '应得到 85 分以上，实际 ' + m.pct);
  assert.strictEqual(m.tier, 'safe', '应为相对稳妥，实际 ' + m.tier);
  assert.strictEqual(hard(m, 'gpa').state, 'PASS');
  assert.strictEqual(hard(m, 'lang').state, 'PASS');
  assert.ok(Math.abs(m.dims.reduce((s, d) => s + d.weight, 0) - 1) < 1e-9, '权重合计应为 1');
});

/* ---------- 2. GPA 不满足硬性要求 ---------- */
test('2. GPA 低于门槛 → FAIL，不得归为匹配', () => {
  const m = scoreProgram(BASE, user({ gpa: '2.5' }), exps());
  assert.strictEqual(hard(m, 'gpa').state, 'FAIL');
  assert.ok(!['safe', 'match'].includes(m.tier), '不得归为正常匹配，实际 ' + m.tier);
  assert.ok(dim(m, 'gpa').score < 80, 'GPA 维度得分应低于 80');
});

/* ---------- 3. 没有语言成绩 ---------- */
test('3. 未提供语言成绩 → UNKNOWN，不自动赋零分', () => {
  const m = scoreProgram(BASE, user({ ielts: '', toefl: '' }), exps());
  assert.strictEqual(hard(m, 'lang').state, 'UNKNOWN');
  assert.strictEqual(dim(m, 'lang').valid, false, '语言维度不应按 0 分计入');
  assert.notStrictEqual(dim(m, 'lang').score, 0);
});

/* ---------- 4. GRE/GMAT 为 OPTIONAL ---------- */
test('4. GRE 选交且未提交 → 不判为不符合', () => {
  const p = prog(Object.assign({}, BASE, {
    greReq: { display: '非强制(官网)；无相关背景者建议提交', normalized_value: null, scale: null, official_text: '非强制(官网)；无相关背景者建议提交' }
  }));
  const m = scoreProgram(p, user({ gre: '' }), exps());
  assert.strictEqual(mParseGreReq(p).status, 'OPTIONAL');
  assert.strictEqual(hard(m, 'gre').state, 'NA');
  assert.notStrictEqual(m.tier, 'unfit');
});

/* ---------- 5. 项目不要求 GRE/GMAT ---------- */
test('5. 不要求 GRE/GMAT → 该维退出评分并归一化权重', () => {
  const p = prog(Object.assign({}, BASE, {
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null, scale: null, official_text: '官网无GMAT/GRE要求' }
  }));
  const m = scoreProgram(p, user({ gre: '325' }), exps());
  assert.strictEqual(dim(m, 'gre').valid, false);
  assert.strictEqual(hard(m, 'gre').state, 'NA');
  assert.strictEqual(m.coveragePct, 85, '覆盖率应为 85%，实际 ' + m.coveragePct);
  assert.ok(m.pct <= 100 && m.pct >= 0);
});

/* ---------- 6. GPA 制式不同 ---------- */
test('6. GPA 制式不同 → 不直接比较，标记待核实', () => {
  const m = scoreProgram(BASE, user({ gpa: '88', scale: '100' }), exps());
  assert.strictEqual(dim(m, 'gpa').valid, false);
  assert.strictEqual(hard(m, 'gpa').state, 'UNKNOWN');
  assert.notStrictEqual(hard(m, 'gpa').state, 'FAIL');
});

/* ---------- 7. 项目没有明确 GPA 要求 ---------- */
test('7. 项目未公布 GPA 门槛 → 不编造基准、不给满分', () => {
  const p = prog(Object.assign({}, BASE, {
    gpaReq: { display: '认可学士学位；官网未设最低均分', normalized_value: null, scale: null, official_text: '认可学士学位；官网未设最低均分' }
  }));
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(mParseGpaReq(p), null);
  assert.strictEqual(dim(m, 'gpa').valid, false);
  assert.notStrictEqual(dim(m, 'gpa').score, 100);
  assert.ok(!m.dims.some(d => d.key === 'gpa' && d.valid));
});

/* ---------- 8. 多段实践经历 ---------- */
test('8. 多段经历按质量加权，不按数量累加', () => {
  const three = exps({
    research: [
      { title: '金融量化研究助理', org: '金融实验室', period: '2024.09 – 至今', body: '负责因子回测与数据分析', tags: ['Finance'] },
      { title: '银行实习', org: '某银行', period: '2024.06 – 2024.08', body: '参与信贷数据分析', tags: ['Finance'] },
      { title: '市场调研项目', org: '咨询公司', period: '2023', body: '完成行业研究', tags: ['Consulting'] }
    ], intern: [], competition: []
  });
  const four = JSON.parse(JSON.stringify(three));
  four.competition = [{ title: '文学创作比赛', org: '校文学社', period: '2022', body: '', tags: [] }];
  const a = scoreProgram(BASE, user(), three);
  const b = scoreProgram(BASE, user(), four);
  assert.strictEqual(dim(a, 'exp').items.length, 3);
  assert.strictEqual(dim(b, 'exp').items.length, 3, '只取最高三项');
  assert.strictEqual(dim(a, 'exp').score, dim(b, 'exp').score, '低相关经历不应抬高得分');
});

/* ---------- 9. 多项信息缺失 + Coverage ---------- */
test('9. 信息缺失 → Coverage 降低并标记待核实', () => {
  const blank = user({ gpa: '', scale: '', ielts: '', toefl: '', gre: '', major: '', research: '', intern: '' });
  const m = scoreProgram(BASE, blank, { research: [], intern: [], competition: [] });
  assert.ok(m.coveragePct < MATCH_CFG.MIN_COVERAGE * 100, '覆盖率应低于 60%，实际 ' + m.coveragePct);
  assert.strictEqual(m.tier, 'verify');
  assert.ok(m.missingDims.length >= 4);
});

/* ---------- 10. 结果确定性 ---------- */
test('10. 同一输入重复计算 → 结果一致', () => {
  const a = JSON.stringify(scoreProgram(BASE, user(), exps()));
  const b = JSON.stringify(scoreProgram(BASE, user(), exps()));
  assert.strictEqual(a, b);
});

/* ---------- 附加：解析器单元校验 ---------- */
test('11. GPA 解析：英国 2:1 / 中国 85%+ / Bac+3 噪声', () => {
  assert.strictEqual(mParseGpaReq(prog({ gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 } })).scale, 'UK_CLASS');
  const cn = mParseGpaReq(prog({ gpaReq: { display: '中国85%+(Priority list Band A)', normalized_value: 85 } }));
  assert.strictEqual(cn.scale, '100');
  assert.strictEqual(mParseGpaReq(prog({ gpaReq: { display: '本科学位(Bac+3以上)；国际程序=材料评审+面试', normalized_value: 3.0 } })), null);
});
test('12. 语言解析：CN 统考 / IELTS+TOEFL / 第三方参考分', () => {
  assert.strictEqual(mParseLangReq(prog({ langReq: { display: '统考外语单科线 60（英语一/英语二）；不要求 IELTS/TOEFL。', normalized_value: 60 } })).kind, 'CN_EXAM');
  const hk = mParseLangReq(prog({ langReq: { display: '雅思6.0(单项≥5.5)/托福80(旧制)或4.5(新制)', normalized_value: 6.0 } }));
  assert.strictEqual(hk.exams.IELTS, 6);
  assert.strictEqual(hk.exams.TOEFL, 80);
  const us = mParseLangReq(prog({ langReq: { display: '雅思7.5/托福103(录取均值)', normalized_value: 7.5 } }));
  assert.strictEqual(us.isReference, true);
});
test('13. GRE 解析：必需 / 选交 / 不要求 / 视项目', () => {
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '全日制需提交GMAT/GRE(官网Admission Requirements)' } })).status, 'REQUIRED');
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: 'GMAT/GRE可选(官网)' } })).status, 'OPTIONAL');
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '国内统考不要求 GRE/GMAT。' } })).status, 'NOT_REQUIRED');
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '官网视项目而定，建议提交' } })).status, 'UNKNOWN');
});
test('14. 专业分组：金融 / 应用数学 / 文学', () => {
  assert.deepStrictEqual(mDetectMajorGroups('B.S. Economics & Computer Science'), ['economics', 'cs']);
  assert.deepStrictEqual(mDetectMajorGroups('应用数学'), ['math']);
  assert.deepStrictEqual(mDetectMajorGroups('汉语言文学'), ['humanities']);
});
test('15. 经历时长：至今 / 周数 / 单一年份', () => {
  assert.ok(mExpMonths('2024.09 – 至今') >= 12);
  assert.ok(mExpMonths('2025.06 – 2025.09（12 周）') >= 2.5);
  assert.strictEqual(mExpMonths('2023'), 3);
});

/* ---------- 真实项目库端到端 ---------- */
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

test('16. 真实数据 294 条：不抛异常、得分在 0–100、重复计算一致', () => {
  const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
  const demoExp = exps();
  programs.forEach(p => {
    const m = scoreProgram(p, demoA, demoExp);
    if (m.pct != null) assert.ok(m.pct >= 0 && m.pct <= 100, p.id + ' 得分越界：' + m.pct);
    assert.ok(m.coveragePct >= 0 && m.coveragePct <= 100, p.id + ' 覆盖率越界');
    const again = scoreProgram(p, demoA, demoExp);
    assert.deepStrictEqual(again, m, p.id + ' 重复计算结果不一致');
  });
});

/* ---------- 输出 ---------- */
let failed = 0;
results.forEach(([ok, name, msg]) => {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '\n      → ' + msg));
  if (!ok) failed++;
});

/* 真实数据分布（示例画像 A） */
const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
const tiers = {};
let dimsValid = { gpa: 0, lang: 0, major: 0, gre: 0, exp: 0 };
programs.forEach(p => {
  const m = scoreProgram(p, demoA, exps());
  tiers[m.tier] = (tiers[m.tier] || 0) + 1;
  m.dims.forEach(d => { if (d.valid) dimsValid[d.key]++; });
});
console.log('\n真实项目库分层分布（示例画像 A）：');
Object.keys(tiers).sort().forEach(k => console.log('  ' + k + ': ' + tiers[k]));
console.log('各维度有效项目数：' + JSON.stringify(dimsValid));

const covAvg = programs.reduce((s, p) => s + scoreProgram(p, demoA, exps()).coveragePct, 0) / programs.length;
console.log('平均评分依据覆盖率：' + Math.round(covAvg) + '%');

/* 分地区分层分布 */
const byRegion = {};
programs.forEach(p => {
  const m = scoreProgram(p, demoA, exps());
  byRegion[p.region] = byRegion[p.region] || {};
  byRegion[p.region][m.tier] = (byRegion[p.region][m.tier] || 0) + 1;
});
console.log('\n分地区分层（示例画像 A）：');
Object.keys(byRegion).sort().forEach(r => console.log('  ' + r + ': ' + JSON.stringify(byRegion[r])));

/* 代表项目抽查 */
const picks = ['hk-001'];
const lse = programs.find(p => /London School of Economics|伦敦政治经济学院/.test(p.schoolZh + p.schoolEn));
if (lse) picks.push(lse.id);
const columbia = programs.find(p => /哥伦比亚/.test(p.schoolZh));
if (columbia) picks.push(columbia.id);
const cn = programs.find(p => p.region === 'CN');
if (cn) picks.push(cn.id);
console.log('\n代表项目抽查（示例画像 A）：');
picks.forEach(id => {
  const p = programs.find(x => x.id === id);
  if (!p) return;
  const m = scoreProgram(p, demoA, exps());
  console.log('  ' + p.id + ' ' + p.schoolZh + ' ' + p.program + ' → ' + m.tier + ' / ' + (m.pct == null ? 'N/A' : m.pct + '分') + ' / 覆盖' + m.coveragePct + '% / ' + m.tierWhy);
  console.log('    ' + m.dims.map(d => d.key + '=' + (d.valid ? Math.round(d.score) : '不计')).join('；'));
  console.log('    ' + m.hard.map(h => h.key + '=' + h.state).join('；'));
});

console.log('\n' + (failed ? failed + ' 项失败' : '全部 ' + results.length + ' 项通过'));
process.exit(failed ? 1 : 0);
