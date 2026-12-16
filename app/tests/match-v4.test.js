/**
 * 匹配算法 v4.0 第三层（相对竞争力 + 推荐决策）单测
 * 运行：node app/tests/match-v4.test.js
 *
 * 第一层 / 第二层沿用 v3.0，本脚本只验证第三层新增内容：
 * 标准化差异 z、MAD 尺度、D_i、名额分配、候选池、帕累托、敏感性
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
  return { MATCH_CFG, scoreProgram, mV4Ref, mV4BuildScales, mV4Z, mV4D, mV4Recommend,
           mV4Order, mV4Compare, mV4Pareto, isDomesticExam };`)(t, isFilled, fnum, { lang: 'zh' });
const { MATCH_CFG, scoreProgram, mV4BuildScales, mV4Z, mV4D, mV4Recommend, mV4Order, mV4Compare, mV4Pareto } = api;

/* ---------- 数据 ---------- */
function adapt(raw) {
  return Object.assign({}, raw, {
    schoolZh: raw.university || '', schoolEn: raw.university_en || '', program: raw.program_name || '',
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
const scales = mV4BuildScales(programs);

function user(over) {
  return Object.assign({
    school: '', college: '', major: '金融学', level: 'Bachelor', year: '', enroll: '', grad: '', region: '',
    gpa: '3.8', scale: '4.0', rank: '', ielts: '7.0', toefl: '', gre: '325', planned: '',
    degreeTarget: 'Master', entryYear: '', interests: [], fields: ['Economics & Finance'], quant: '4', research: '1', intern: '1'
  }, over || {});
}
const exps = {
  research: [{ id: 'r1', title: '金融量化研究助理', org: '金融学院实验室', period: '2024.09 – 至今', body: '负责因子回测与数据分析，产出研究报告', tags: ['Finance'] }],
  intern: [{ id: 'i1', title: '量化研究实习生', org: '某资产管理公司', period: '2025.06 – 2025.09（12 周）', body: '搭建 Python 回测框架，完成 4 个因子组合检验', tags: ['Finance', 'Python'] }],
  competition: []
};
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
const demoA = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
const R = mV4Recommend(programs, demoA, exps, { scales });

const results = [];
function test(name, fn) {
  try { fn(); results.push([true, name, '']); }
  catch (e) { results.push([false, name, e.message]); }
}
const near = (a, b, eps = 0.02) => Math.abs(a - b) <= eps;

/* ---------- 尺度 ---------- */
test('1. 标准化尺度：同体系分桶、记录样本量与来源', () => {
  ['gpa:4.0', 'gpa:100', 'lang:IELTS', 'lang:TOEFL', 'gre:GRE', 'gre:GMAT'].forEach(k => {
    assert.ok(scales[k], '缺少尺度 ' + k);
    assert.ok(scales[k].sigma > 0, k + ' sigma 应大于 0');
    assert.ok(typeof scales[k].n === 'number', k + ' 应记录样本量');
    assert.ok(['mad', 'fallback-unstable', 'fallback-small-sample'].includes(scales[k].source), k + ' 来源非法');
  });
  assert.strictEqual(scales['lang:TOEFL'].source, 'fallback-unstable', '托福要求高度堆积在 79/80，MAD 不稳定，应回退备用尺度');
  assert.strictEqual(scales['lang:IELTS'].source, 'mad', '雅思要求应使用 MAD 实测尺度');
  assert.strictEqual(scales['gpa:4.0'].source, 'fallback-unstable', 'GPA 4.0 门槛 MAD=0，应回退备用尺度');
});

test('2. GPA z：学生 3.72 / 门槛 3.0 / σ=0.25 → +2.88', () => {
  const p = prog({ gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0 }, langReq: { display: '托福80(官网)' } });
  const z = mV4Z(p, demoA, scales, 'gpa');
  assert.ok(z, '应能计算 GPA z');
  assert.ok(near(z.z, (3.72 - 3.0) / 0.25), 'z 应为 ' + (3.72 - 3.0) / 0.25 + '，实际 ' + z.z);
  assert.strictEqual(z.type, 'minimum');
  assert.strictEqual(z.key, 'gpa:4.0');
});

test('3. 语言 z 与截断：102 vs 80、σ=7 → 3.14，按上限截到 3', () => {
  const p = prog({ langReq: { display: '托福80(官网)' } });
  const z = mV4Z(p, demoA, scales, 'lang');
  assert.ok(z);
  assert.ok(near(z.rawZ, (102 - 80) / 7, 0.03), 'raw z 应为 3.14，实际 ' + z.rawZ);
  assert.strictEqual(z.z, MATCH_CFG.V4.Z_CAP, '应截断到 Z_CAP');
});

test('4. 评分制度隔离：GPA 制式 / 托福-雅思 / GRE-GMAT 不互换', () => {
  const p100 = prog({ gpaReq: { display: '均分85+(官网)', normalized_value: 85 } });
  assert.strictEqual(mV4Z(p100, demoA, scales, 'gpa'), null, '4.0 制学生不应与百分制门槛直接比较');
  const pIeltsOnly = prog({ langReq: { display: '雅思6.5/托福80' } });
  const zIelts = mV4Z(pIeltsOnly, demoA, scales, 'lang');
  assert.ok(zIelts && zIelts.unit === 'TOEFL', '同一项目同时公布两种考试时，只用学生已考的同一种');
  const pToeflOnly = prog({ langReq: { display: '托福79(官网)' } });
  const userIelts = user({ ielts: '7.0', toefl: '', gre: '' });
  assert.strictEqual(mV4Z(pToeflOnly, userIelts, scales, 'lang'), null, '学生只有雅思、项目只有托福时不应强行换算');
  const pGreOnly = prog({ greReq: { display: '需提交GRE，参考320+' } });
  const userGmat = user({ gre: '650' });
  assert.strictEqual(mV4Z(pGreOnly, userGmat, scales, 'gre'), null, 'GMAT 不应与 GRE 参考分比较');
});

test('5. D_i = 有效维度加权平均（0.30/0.20）', () => {
  const p = prog({ gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0 }, langReq: { display: '托福80(官网)' } });
  const d = mV4D(p, demoA, scales);
  assert.strictEqual(d.n, 2);
  const zG = (3.72 - 3.0) / 0.25, zL = Math.min(3, (102 - 80) / 7);
  const expect = (0.30 * zG + 0.20 * zL) / 0.50;
  assert.ok(near(d.D, expect), 'D 应为 ' + expect.toFixed(2) + '，实际 ' + d.D);
  assert.strictEqual(d.basis, 'minimum');
  assert.strictEqual(d.coverage, 0.5);
});

test('6. 无任何可比较要求 → D=null，不伪造 0 分', () => {
  const p = prog({ gpaReq: { display: '2:1以上(官网)' }, langReq: { display: '雅思7.0(官网)' }, greReq: { display: '不要求GRE' } });
  const d = mV4D(p, user({ toefl: '102', ielts: '', gre: '' }), scales);
  assert.strictEqual(d.D, null);
  assert.strictEqual(d.n, 0);
  assert.strictEqual(d.basis, 'none');
});

/* ---------- 与前两层的一致性 ---------- */
test('7. 第一层 / 第二层不被第三层修改', () => {
  assert.deepStrictEqual(R.stats.level, { A: 68, B: 124, C: 0, X: 2, DOM: 100 });
  R.all.forEach(r => {
    const base = scoreProgram(r.p, demoA, exps);
    assert.strictEqual(r.m.level, base.level, r.p.id + ' 适配等级被修改');
    assert.strictEqual(r.m.pct, base.pct, r.p.id + ' 五维得分被修改');
    assert.strictEqual(r.m.qual, base.qual, r.p.id + ' 资格状态被修改');
  });
});

/* ---------- 名额与候选池 ---------- */
test('8. 正式推荐：名额不超限、总数 ≤ 18、只含 A/B', () => {
  assert.ok(R.stats.recCount <= MATCH_CFG.V4.MAX_REC, '推荐总数超过上限');
  assert.ok(R.rec.safe.length <= MATCH_CFG.V4.QUOTA.safe);
  assert.ok(R.rec.match.length <= MATCH_CFG.V4.QUOTA.match);
  assert.ok(R.rec.reach.length <= MATCH_CFG.V4.QUOTA.reach);
  Object.keys(R.rec).forEach(k => R.rec[k].forEach(r => {
    assert.ok(['A', 'B'].includes(r.m.level), k + ' 混入非 A/B 项目：' + r.p.id);
    assert.ok(r.v4.D != null, k + ' 混入无法计算 D 的项目：' + r.p.id);
  }));
});

test('9. FAIL / C / 国内统考 不进入推荐与候选池', () => {
  assert.strictEqual(R.stats.failInRec, 0);
  [...R.rec.safe, ...R.rec.match, ...R.rec.reach, ...R.pool].forEach(r => {
    assert.ok(!['C', 'X', 'DOM'].includes(r.m.level), r.p.id + ' 非法进入推荐/候选池');
    assert.notStrictEqual(r.m.qual, 'FAIL');
  });
});

test('10. 保底必须满足：A + PASS + D≥1 + Coverage≥60% + ≥2 维可比', () => {
  R.rec.safe.forEach(r => {
    assert.strictEqual(r.m.level, 'A');
    assert.strictEqual(r.m.qual, 'PASS');
    assert.ok(r.v4.D >= MATCH_CFG.V4.D_SAFE, r.p.id + ' D 不足');
    assert.ok(r.m.coverage >= MATCH_CFG.V4.SAFE_MIN_COVERAGE, r.p.id + ' Coverage 不足');
    assert.ok(r.v4.n >= MATCH_CFG.V4.SAFE_MIN_DIMS, r.p.id + ' 可比较维度不足');
  });
});

test('11. B 类不得进入保底；名额不足允许留空', () => {
  R.rec.safe.forEach(r => assert.strictEqual(r.m.level, 'A'));
  assert.ok(R.rec.safe.length <= MATCH_CFG.V4.QUOTA.safe);
  assert.ok(R.rec.match.length <= MATCH_CFG.V4.QUOTA.match);
  /* 未凑满时不得从候选池拉入不合格项目 */
  if (R.rec.safe.length < MATCH_CFG.V4.QUOTA.safe) {
    R.pool.forEach(r => assert.ok(!(r.m.level === 'A' && r.m.qual === 'PASS' && r.v4.D != null && r.v4.D >= MATCH_CFG.V4.D_SAFE && r.m.coverage >= MATCH_CFG.V4.SAFE_MIN_COVERAGE && r.v4.n >= MATCH_CFG.V4.SAFE_MIN_DIMS), '存在达标却未入选的保底候选：' + r.p.id));
  }
});

test('12. 候选池：覆盖剩余 A/B、必须给出未入选原因', () => {
  const recIds = new Set([...R.rec.safe, ...R.rec.match, ...R.rec.reach].map(r => r.p.id));
  const eligible = R.all.filter(r => ['A', 'B'].includes(r.m.level));
  assert.strictEqual(R.pool.length, eligible.length - recIds.size, '候选池数量应等于 A/B 总数减去正式推荐');
  R.pool.forEach(r => assert.ok(r.reason && r.reason.length > 4, r.p.id + ' 缺少未入选原因'));
});

/* ---------- 帕累托 ---------- */
test('13. 帕累托：只标记不删除，且只在同适配等级内比较', () => {
  const all = R.all.filter(r => ['A', 'B'].includes(r.m.level));
  assert.strictEqual(R.stats.dominated, all.filter(r => r.dominated).length);
  all.forEach(r => { if (r.dominated) assert.ok(r.by, r.p.id + ' 被支配但缺少支配者'); });
  const kept = new Set([...R.rec.safe, ...R.rec.match, ...R.rec.reach, ...R.pool].map(r => r.p.id));
  all.forEach(r => assert.ok(kept.has(r.p.id), r.p.id + ' 被帕累托删除'));
});

/* ---------- 排序方案 ---------- */
test('14. 方案A（词典序）与方案B（λ·D+(1-λ)·S）结果可复现', () => {
  const lex = mV4Order(R.all.filter(r => ['A', 'B'].includes(r.m.level)), 'lexicographic');
  const w = mV4Order(R.all.filter(r => ['A', 'B'].includes(r.m.level)), 'weighted', 0.5);
  assert.strictEqual(lex.length, w.length);
  assert.ok(lex.every((r, i) => r.p.id !== undefined && w[i].p.id !== undefined));
  const again = mV4Order(R.all.filter(r => ['A', 'B'].includes(r.m.level)), 'lexicographic');
  assert.deepStrictEqual(again.map(r => r.p.id), lex.map(r => r.p.id));
});

test('15. 同一输入重复计算 → 推荐名单一致', () => {
  const R2 = mV4Recommend(programs, demoA, exps, { scales });
  const ids = x => [...x.rec.safe, ...x.rec.match, ...x.rec.reach].map(r => r.p.id).join(',');
  assert.strictEqual(ids(R2), ids(R));
});

/* ---------- 输出 ---------- */
let failed = 0;
results.forEach(([ok, name, msg]) => {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '\n      → ' + msg));
  if (!ok) failed++;
});

const eligible = R.all.filter(r => ['A', 'B'].includes(r.m.level));
const recIds = new Set([...R.rec.safe, ...R.rec.match, ...R.rec.reach].map(r => r.p.id));

console.log('\n===== v3.0 / v4.0 对比（示例画像，294 条） =====');
console.log('指标                    v3.0      v4.0');
console.log('A 类明确适配             68       ' + R.stats.level.A);
console.log('B 类有条件适配           124      ' + R.stats.level.B);
console.log('C 类适配性较弱           0        ' + R.stats.level.C);
console.log('X 类明确不符合           2        ' + R.stats.level.X);
console.log('国内统考                 100      ' + R.stats.level.DOM);
console.log('A+B 可推荐范围           192      ' + eligible.length + '（第三层前）');
console.log('正式推荐                 —        ' + R.stats.recCount + '（冲刺 ' + R.rec.reach.length + ' / 匹配 ' + R.rec.match.length + ' / 保底 ' + R.rec.safe.length + '）');
console.log('候选池                   —        ' + R.stats.poolCount);
console.log('被帕累托标记             —        ' + R.stats.dominated);

console.log('\n===== 标准化尺度（MAD） =====');
Object.keys(R.scales).forEach(k => {
  const s = R.scales[k];
  console.log(k.padEnd(12) + 'σ=' + String(s.sigma).padEnd(6) + ' n=' + String(s.n).padEnd(4) + ' MAD=' + String(s.mad).padEnd(6) + ' P90-P10=' + String(s.robustRange).padEnd(5) + ' 来源=' + s.source);
});
console.log('维度可比数量分布：' + JSON.stringify(R.stats.dimsHist) + '；参考标准性质：' + JSON.stringify(R.stats.basisHist));
console.log('各类平均 Coverage：' + JSON.stringify(R.stats.avgCoverage) + '；资格分布：' + JSON.stringify(R.stats.qualInRec));

const dump = (cat, arr) => {
  console.log('\n--- ' + cat + '（' + arr.length + '）---');
  arr.forEach((r, i) => console.log((i + 1) + '. ' + r.p.id + ' ' + r.p.schoolZh + ' ' + r.p.program + '｜' + r.m.level + '/' + r.m.qual + '｜S=' + r.m.pct + '｜D=' + r.v4.D + '（' + r.v4.basis + '，' + r.v4.n + '维）｜cov=' + r.m.coveragePct + '%'));
};
dump('冲刺', R.rec.reach);
dump('匹配', R.rec.match);
dump('保底', R.rec.safe);
console.log('\n--- 候选池前 12（含未入选原因）---');
R.pool.slice(0, 12).forEach(r => console.log(r.p.id + ' ' + r.p.schoolZh + ' ' + r.p.program + '｜' + r.m.level + '｜S=' + r.m.pct + '｜D=' + r.v4.D + '｜cov=' + r.m.coveragePct + '%｜' + r.reason));

/* 敏感性：σ × 0.5 / × 2 */
const scaleCopy = f => {
  const s = JSON.parse(JSON.stringify(scales));
  Object.keys(s).forEach(k => { s[k].sigma = Math.round(s[k].sigma * f * 100) / 100; });
  return s;
};
const recIdsOf = X => new Set([...X.rec.safe, ...X.rec.match, ...X.rec.reach].map(r => r.p.id));
const overlap = (a, b) => { let n = 0; a.forEach(id => { if (b.has(id)) n++; }); return a.size ? Math.round(n / a.size * 100) : 0; };
const baseIds = recIdsOf(R);
const RX = [0.5, 2].map(f => ({ f, X: mV4Recommend(programs, demoA, exps, { scales: scaleCopy(f) }) }));
console.log('\n===== 敏感性 =====');
RX.forEach(({ f, X }) => console.log('σ×' + f + '：推荐 ' + X.stats.recCount + ' 个，与基准重合 ' + overlap(baseIds, recIdsOf(X)) + '%'));
[0, 0.3, 0.5, 0.7, 1].forEach(l => {
  const X = mV4Recommend(programs, demoA, exps, { scales, SCHEME: 'weighted', LAMBDA: l });
  console.log('方案B λ=' + l + '：推荐 ' + X.stats.recCount + ' 个，与方案A 重合 ' + overlap(baseIds, recIdsOf(X)) + '%');
});

/* 人工抽检 20 条 */
console.log('\n===== 人工抽检 20 条（A/B 每 9 条取 1，另加 C/X 与无权重要求项目）=====');
const picks = [];
for (let i = 0; i < eligible.length && picks.length < 18; i += 9) picks.push(eligible[i]);
R.all.filter(r => r.m.level === 'X').slice(0, 1).forEach(r => picks.push(r));
R.all.filter(r => r.v4.D == null && ['A', 'B'].includes(r.m.level)).slice(0, 1).forEach(r => picks.push(r));
picks.slice(0, 20).forEach(r => {
  const cat = ['safe', 'match', 'reach'].find(k => R.rec[k].some(x => x.p.id === r.p.id));
  const inPool = R.pool.some(x => x.p.id === r.p.id);
  console.log([
    r.p.id, r.p.schoolZh + ' ' + r.p.program, '等级' + r.m.level, r.m.tier,
    'S=' + (r.m.pct == null ? 'N/A' : r.m.pct), 'D=' + (r.v4.D == null ? 'N/A(' + r.v4.basis + ')' : r.v4.D + 'σ/' + r.v4.n + '维/' + r.v4.basis),
    'cov=' + r.m.coveragePct + '%', r.m.qual,
    cat ? '推荐:' + cat : inPool ? '候选池:' + r.reason : '不进入推荐（' + r.m.level + '）',
    r.dominated ? '被支配' : ''
  ].filter(Boolean).join('｜'));
});

console.log('\n' + (failed ? failed + ' 项失败' : '全部 ' + results.length + ' 项通过'));
process.exit(failed ? 1 : 0);
