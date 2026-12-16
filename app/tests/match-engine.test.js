/**
 * 匹配算法 v3.0 双层架构单测（纯规则，不依赖浏览器）
 * 运行：node app/tests/match-engine.test.js
 *
 * 第一层：A/B/C/X 适配性判断（要素化，不以分数为主）
 * 第二层：五维竞争力评分（仅在同一适配等级内排序）
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const HTML_PATH = path.join(__dirname, '..', 'index.html');
const DATA_PATH = path.join(__dirname, '..', 'data', 'programs.json');
const MARK_START = '/* ==== MATCH-ENGINE-START ==== */';
const MARK_END = '/* ==== MATCH-ENGINE-END ==== */';

const html = fs.readFileSync(HTML_PATH, 'utf8');
const i0 = html.indexOf(MARK_START), i1 = html.indexOf(MARK_END);
if (i0 < 0 || i1 < 0) throw new Error('未找到 MATCH-ENGINE 标记');
const engineCode = html.slice(i0 + MARK_START.length, i1);

const t = (zh, en) => (zh == null ? en : zh);
const isFilled = v => String(v == null ? '' : v).trim() !== '';
const fnum = v => { const n = parseFloat(String(v == null ? '' : v).trim()); return Number.isFinite(n) ? n : null; };
const api = new Function('t', 'isFilled', 'fnum', 'state', engineCode + `
  return { MATCH_CFG, isDomesticExam, scoreProgram, mParseGpaReq, mParseLangReq, mParseGreReq,
           mDetectMajorGroups, mExpMonths, mDirectionFit, mIsQuantProgram, mFitProgram };`)(t, isFilled, fnum, { lang: 'zh' });
const { MATCH_CFG, scoreProgram, mParseGpaReq, mParseLangReq, mParseGreReq, mDetectMajorGroups, mExpMonths, mDirectionFit } = api;

/* ---------- 测试数据 ---------- */
function user(over) {
  return Object.assign({
    school: '', college: '', major: '金融学', level: 'Bachelor', year: '', enroll: '', grad: '', region: '',
    gpa: '3.8', scale: '4.0', rank: '', ielts: '7.0', toefl: '', gre: '325', planned: '',
    degreeTarget: 'Master', entryYear: '', interests: [], fields: ['Economics & Finance'], quant: '4', research: '1', intern: '1'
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

/* ---------- 第一层 + 第二层 ---------- */
test('1. 五维完整 → A 类、资格确认、相对稳妥', () => {
  const m = scoreProgram(BASE, user(), exps());
  assert.strictEqual(m.level, 'A');
  assert.strictEqual(m.qual, 'PASS');
  assert.strictEqual(m.tier, 'safe');
  assert.strictEqual(m.coveragePct, 100);
  assert.strictEqual(m.confidence, 'high');
});

test('2. GRE 必需但缺失 → B 类、最高只能匹配', () => {
  const m = scoreProgram(BASE, user({ gre: '', research: '', intern: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(m.level, 'B');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(m.tier, 'match');
  assert.strictEqual(m.coveragePct, 70);
});

test('3. 低覆盖但已知条件满足 → A 类，Coverage 只影响可信度', () => {
  const p = prog({
    gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0 },
    langReq: { display: '', normalized_value: null },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  });
  const m = scoreProgram(p, user({ ielts: '', toefl: '', gre: '', research: '', intern: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(m.level, 'A');
  assert.strictEqual(m.coveragePct, 50);
  assert.strictEqual(m.confidence, 'low');
  assert.strictEqual(m.qual, 'PASS');
  assert.notStrictEqual(m.tier, 'verify');
});

test('4. GRE 选交未提交 → 不判不符合、不扣分', () => {
  const p = prog(Object.assign({}, BASE, { greReq: { display: 'GMAT/GRE可选(官网)', normalized_value: null } }));
  const m = scoreProgram(p, user({ gre: '' }), exps());
  assert.strictEqual(mParseGreReq(p).status, 'OPTIONAL');
  assert.strictEqual(hard(m, 'gre').state, 'NA');
  assert.strictEqual(dim(m, 'gre').status, 'not_required');
  assert.strictEqual(m.level, 'A');
});

test('5. GRE 要求未披露 → B 类（条件未核实），不进入稳妥', () => {
  const p = prog(Object.assign({}, BASE, { greReq: { display: '官网视项目而定，建议提交', normalized_value: null } }));
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(mParseGreReq(p).status, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(m.level, 'B');
  assert.strictEqual(m.tier, 'match');
});

test('6. 项目未公布 GPA → 不编造基准，已知条件满足仍为 A 类', () => {
  const p = prog(Object.assign({}, BASE, {
    gpaReq: { display: '认可学士学位；官网未设最低均分', normalized_value: null },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  }));
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(mParseGpaReq(p), null);
  assert.strictEqual(dim(m, 'gpa').status, 'not_disclosed');
  assert.notStrictEqual(dim(m, 'gpa').score, 100);
  assert.strictEqual(m.coveragePct, 55);
  assert.strictEqual(m.confidence, 'low');
  assert.strictEqual(m.level, 'A');
});

test('7. GPA 制式不同 → B 类（口径不可比），不进入稳妥', () => {
  const m = scoreProgram(BASE, user({ gpa: '88', scale: '100' }), exps());
  assert.strictEqual(dim(m, 'gpa').status, 'incomparable');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(m.level, 'B');
  assert.strictEqual(m.tier, 'match');
});

test('8. 语言总分达标 + 单项要求 → 不得判 PASS，降为 B 类', () => {
  const p = prog(Object.assign({}, BASE, {
    langReq: { display: '雅思7.0(单项≥6.5)/托福100(单项≥22)', normalized_value: 7.0 }
  }));
  const m = scoreProgram(p, user({ ielts: '7.5' }), exps());
  assert.strictEqual(mParseLangReq(p).subRequired, true);
  assert.strictEqual(hard(m, 'lang').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(m.level, 'B');
});

test('9. 必要申请条件明确 FAIL → X 类、暂不符合', () => {
  const m = scoreProgram(BASE, user({ gpa: '2.5' }), exps());
  assert.strictEqual(hard(m, 'gpa').state, 'FAIL');
  assert.strictEqual(m.level, 'X');
  assert.strictEqual(m.tier, 'unfit');
});

test('10. 英国 2:1 要求 → B 类，保留初步竞争力', () => {
  const p = prog({
    gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 },
    langReq: { display: '雅思6.5/托福90', normalized_value: 6.5 },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  });
  const m = scoreProgram(p, user(), exps());
  assert.strictEqual(hard(m, 'gpa').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(m.level, 'B');
  assert.strictEqual(m.preliminary, true);
});

test('11. 覆盖率 < 60% → 低可信参考分，但保留适配等级', () => {
  const p = prog({
    gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 },
    langReq: { display: '雅思6.5/托福90', normalized_value: 6.5 },
    greReq: { display: '官网无GMAT/GRE要求', normalized_value: null }
  });
  const m = scoreProgram(p, user({ gre: '' }), exps());
  assert.ok(m.coveragePct < 60);
  assert.strictEqual(m.confidence, 'low');
  assert.ok(['A', 'B'].includes(m.level));
});

test('12. 同一输入重复计算 → 结果一致', () => {
  const a = JSON.stringify(scoreProgram(BASE, user(), exps()));
  const b = JSON.stringify(scoreProgram(BASE, user(), exps()));
  assert.strictEqual(a, b);
});

/* ---------- 第一层适配性专项 ---------- */
test('13. 专业/方向明显不适配 → C 类，不进入正常推荐', () => {
  const p = prog({ field: 'Humanities & Arts', program: 'MA Literature', academicBackground: '文学、历史、哲学等相关专业优先' });
  const m = scoreProgram(p, user({ fields: ['Economics & Finance'] }), exps());
  assert.ok(m.fit.majorScore <= 40, '专业相关性应较低，实际 ' + m.fit.majorScore);
  assert.strictEqual(m.fit.direction.status, 'misaligned');
  assert.strictEqual(m.level, 'C');
  assert.strictEqual(m.tier, 'weak');
  assert.ok(m.fit.conflicts.length >= 1);
});

test('14. 量化项目 + 无论理基础 → C 类', () => {
  const p = prog({ field: 'CS & Data Science', program: 'MSc Financial Engineering', description: '量化金融方向' });
  const m = scoreProgram(p, user({ major: '汉语言文学', quant: '2', fields: ['Humanities & Arts'] }), exps());
  assert.strictEqual(m.fit.quantProgram, true);
  assert.strictEqual(m.fit.quantOk, false);
  assert.strictEqual(m.level, 'C');
  assert.ok(m.fit.conflicts.some(c => c.key === 'academic'));
});

test('15. B 类即使得分很高，也不得认定为稳妥', () => {
  const p = prog(Object.assign({}, BASE, { field: 'Business & Management', program: 'MSc Management' }));
  const m = scoreProgram(p, user({ major: '应用数学', fields: ['Mathematics & Statistics'] }), exps());
  assert.strictEqual(m.fit.majorScore, 65);
  assert.strictEqual(m.level, 'B');
  assert.ok(m.pct >= MATCH_CFG.SAFE_THRESHOLD, '得分应达到稳妥区间，实际 ' + m.pct);
  assert.strictEqual(m.tier, 'match');
});

test('16. 方向适配判断：目标方向与项目方向', () => {
  const p = prog({ field: 'CS & Data Science' });
  const d1 = mDirectionFit(p, user({ fields: ['CS & Data Science'] }));
  const d2 = mDirectionFit(p, user({ fields: ['Humanities & Arts'] }));
  const d3 = mDirectionFit(p, user({ fields: [] }));
  assert.strictEqual(d1.status, 'aligned');
  assert.strictEqual(d2.status, 'misaligned');
  assert.strictEqual(d3.status, 'unknown');
});

test('17. 评分函数：达到门槛=70，超出 D=100，未达按比例', () => {
  const pGpa = prog({ gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0 } });
  const at = scoreProgram(pGpa, user({ gpa: '3.0' }), exps());
  const over = scoreProgram(pGpa, user({ gpa: '3.5' }), exps());
  const below = scoreProgram(pGpa, user({ gpa: '2.4' }), exps());
  assert.strictEqual(dim(at, 'gpa').score, 70);
  assert.strictEqual(dim(over, 'gpa').score, 100);
  assert.strictEqual(dim(below, 'gpa').score, 56);
});

test('18. 解析器：GPA / 语言单项 / GRE / 专业分组', () => {
  assert.strictEqual(mParseGpaReq(prog({ gpaReq: { display: '2:1以上(官网)', normalized_value: 2.0 } })).scale, 'UK_CLASS');
  assert.strictEqual(mParseGpaReq(prog({ gpaReq: { display: '本科学位(Bac+3以上)；国际程序=材料评审+面试', normalized_value: 3.0 } })), null);
  assert.strictEqual(mParseLangReq(prog({ langReq: { display: '雅思6.0(单项≥5.5)/托福80', normalized_value: 6.0 } })).subRequired, true);
  assert.strictEqual(mParseGreReq(prog({ greReq: { display: '官网视项目而定，建议提交' } })).status, 'UNKNOWN');
  assert.deepStrictEqual(mDetectMajorGroups('B.S. Economics & Computer Science'), ['economics', 'cs']);
  assert.ok(mExpMonths('2024.09 – 至今') >= 12);
});

test('19. 维度状态计数完整（5 项）', () => {
  const m = scoreProgram(BASE, user(), exps());
  assert.strictEqual(Object.values(m.statusCounts).reduce((a, b) => a + b, 0), 5);
});

/* ---------- 真实项目库 ---------- */
function adapt(raw) {
  const en = raw.university_en || raw.university || '';
  return Object.assign({}, raw, {
    schoolZh: raw.university || '', schoolEn: en, program: raw.program_name || '',
    gpaReq: raw.gpa_requirement || {}, langReq: raw.language_requirement || {}, greReq: raw.gre_gmat_requirement || {},
    academicBackground: raw.academic_background || '',
    conds: (raw.conditions || []).map(c => {
      const o = { type: c.type, zh: c.label_zh || '', en: c.label_en || '', min: !!c.is_minimum, unit: c.unit || '' };
      if (c.type === 'english') { o.ielts = c.ielts; o.toefl = c.toefl; }
      else if (c.type === 'major') o.kw = c.keywords || [];
      else o.val = c.threshold_value;
      return o;
    })
  });
}
const programs = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')).programs.map(adapt);

test('20. 真实数据全量扫描：合法、可重复', () => {
  const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
  programs.forEach(p => {
    const m = scoreProgram(p, demoA, exps());
    if (m.pct != null) assert.ok(m.pct >= 0 && m.pct <= 100, p.id + ' 得分越界');
    assert.ok(['A', 'B', 'C', 'X', 'DOM'].includes(m.level), p.id + ' 适配等级非法');
    assert.ok(['safe', 'match', 'reach', 'weak', 'unfit', 'domestic', 'verify'].includes(m.tier));
    assert.strictEqual(Object.values(m.statusCounts).reduce((a, b) => a + b, 0), 5);
    assert.deepStrictEqual(scoreProgram(p, demoA, exps()), m);
  });
});

/* ---------- 输出 ---------- */
let failed = 0;
results.forEach(([ok, name, msg]) => {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '\n      → ' + msg));
  if (!ok) failed++;
});

/* ---------- 前后对比 ---------- */
const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
const demoExp = exps();
const rows = programs.map(p => ({ p, m: scoreProgram(p, demoA, demoExp) }));
const countBy = (arr, fn) => arr.reduce((o, x) => { const k = fn(x); o[k] = (o[k] || 0) + 1; return o; }, {});
const tierCount = countBy(rows, x => x.m.tier);
const levelCount = countBy(rows, x => x.m.level);
const qualCount = countBy(rows, x => x.m.qual);
const confCount = countBy(rows, x => x.m.confidence);
const avgCov = Math.round(rows.reduce((s, x) => s + x.m.coveragePct, 0) / rows.length);
const statusUse = {};
rows.forEach(x => Object.keys(x.m.statusCounts).forEach(k => { statusUse[k] = (statusUse[k] || 0) + x.m.statusCounts[k]; }));

console.log('\n===== v2 / v2.5 / v3.0 对比（示例画像 A，' + programs.length + ' 条） =====');
console.log('指标              v2       v2.5      v3.0');
console.log('相对稳妥          11       152       ' + (tierCount.safe || 0));
console.log('匹配              2        39        ' + (tierCount.match || 0));
console.log('冲刺              0        0         ' + (tierCount.reach || 0));
console.log('待核实(无法评分)  178      0         0');
console.log('暂不符合          3        3         ' + (tierCount.unfit || 0));
console.log('国内统考          100      100       100');
console.log('平均 Coverage     46%      46%       ' + avgCov + '%');
console.log('A 类明确适配      —        —         ' + (levelCount.A || 0));
console.log('B 类有条件适配    —        —         ' + (levelCount.B || 0));
console.log('C 类适配性较弱    —        —         ' + (levelCount.C || 0));
console.log('X 类明确不符合    —        —         ' + (levelCount.X || 0));
console.log('资格状态：' + JSON.stringify(qualCount));
console.log('可信度：' + JSON.stringify(confCount));
console.log('维度状态使用（项目次数）：' + JSON.stringify(statusUse));

/* ---------- 弱画像 ---------- */
const demoB = user({ major: '汉语言文学', gpa: '3.0', scale: '4.0', ielts: '', toefl: '', gre: '', quant: '2', fields: ['Humanities & Arts'], research: '', intern: '' });
const rowsB = programs.map(p => scoreProgram(p, demoB, { research: [], intern: [], competition: [] }));
console.log('\n弱画像 B：适配等级 ' + JSON.stringify(countBy(rowsB, x => x.level)) + '；匹配程度 ' + JSON.stringify(countBy(rowsB, x => x.tier)));

/* ---------- 抽检 20 条 ---------- */
console.log('\n===== 抽检 20 条（每 13 条取 1 条，含适配要素与依据） =====');
const sample = [];
for (let i = 0; i < programs.length && sample.length < 20; i += 13) sample.push(rows[i]);
sample.forEach(({ p, m }) => {
  const hd = m.hard.filter(h => h.state !== 'NA').map(h => `${h.key}:${h.state}`).join(',') || 'NA';
  console.log(`${p.id} ${p.schoolZh} ${p.program}｜${p.field}｜等级${m.level}｜${m.tier}｜${m.pct == null ? 'N/A' : m.pct}分｜${m.qual}｜${m.confidence}(${m.coveragePct}%)｜专业${m.fit.majorScore == null ? '?' : Math.round(m.fit.majorScore)}｜方向${m.fit.direction.status}｜硬性[${hd}]${m.fit.conflicts.length ? '｜冲突:' + m.fit.conflicts.map(c => c.key).join('+') : ''}`);
});

console.log('\n' + (failed ? failed + ' 项失败' : '全部 ' + results.length + ' 项通过'));
process.exit(failed ? 1 : 0);
