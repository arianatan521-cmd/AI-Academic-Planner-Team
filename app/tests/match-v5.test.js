/**
 * 匹配算法 v5.0 第二轴（项目严格度）单测
 * 运行：node app/tests/match-v5.test.js
 *
 * 第一、二层沿用 v3.0；第三层沿用 v4.0 的 D 与名额；
 * v5.0 新增：项目严格度 strict、二维象限、同 D 桶内按严格度排序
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
const engineCode = html.slice(i0 + MARK_START.length, i1);
const t = (zh, en) => (zh == null ? en : zh);
const isFilled = v => String(v == null ? '' : v).trim() !== '';
const fnum = v => { const n = parseFloat(String(v == null ? '' : v).trim()); return Number.isFinite(n) ? n : null; };
const api = new Function('t', 'isFilled', 'fnum', 'state', engineCode + `
  return { MATCH_CFG, scoreProgram, mV4Ref, mV4BuildScales, mV4D, mV4Z,
           mV5StrictBuckets, mV5Strictness, mV5Cuts, mV5Level, mV5Quadrant, mV5Compare, mV5Recommend };`)(t, isFilled, fnum, { lang: 'zh' });
const { MATCH_CFG, scoreProgram, mV4BuildScales, mV4D, mV5StrictBuckets, mV5Strictness, mV5Cuts, mV5Level, mV5Quadrant, mV5Compare, mV5Recommend } = api;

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
const buckets = mV5StrictBuckets(programs);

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
const demo = user({ school: 'Stanford University', major: 'B.S. Economics & Computer Science', gpa: '3.72', scale: '4.0', toefl: '102', ielts: '', gre: '328' });
const R = mV5Recommend(programs, demo, exps, { scales, buckets });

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
const results = [];
function test(name, fn) {
  try { fn(); results.push([true, name, '']); }
  catch (e) { results.push([false, name, e.message]); }
}

/* 1. 分位桶 */
test('1. 严格度分位桶：样本量与同学制分桶正确', () => {
  assert.ok(buckets['lang:TOEFL'].length >= 100, '托福要求样本应足够');
  assert.ok(buckets['lang:IELTS'].length >= 100, '雅思要求样本应足够');
  assert.ok(buckets['gre:GMAT'].length < MATCH_CFG.V5.MIN_GROUP_N, 'GMAT 样本不足，不应参与严格度');
  assert.ok(buckets['gre:GRE'].length < MATCH_CFG.V5.MIN_GROUP_N, 'GRE 样本不足，不应参与严格度');
});

/* 2. 严格度单调 */
test('2. 严格度随要求升高而升高（79 < 80 < 100）', () => {
  const mk = v => prog({ langReq: { display: '托福' + v + '(官网)' } });
  const s79 = mV5Strictness(mk(79), buckets).strict;
  const s80 = mV5Strictness(mk(80), buckets).strict;
  const s100 = mV5Strictness(mk(100), buckets).strict;
  assert.ok(s79 < s80 && s80 < s100, '严格度应单调：' + [s79, s80, s100].join(' < '));
});

/* 3. 只用足量样本组 */
test('3. 样本不足的维度不进入严格度（不制造分位）', () => {
  const p = prog({ langReq: { display: '托福90(官网)' }, greReq: { display: '需提交GRE，参考325+' } });
  const s = mV5Strictness(p, buckets);
  assert.ok(s.parts.every(x => x.dim !== 'gre'), 'GRE 只有 1 个样本，不应参与');
  assert.ok(s.parts.some(x => x.dim === 'lang'));
});

/* 4. 无要求 → null */
test('4. 无可比较要求时严格度为 null，不记为 0', () => {
  const p = prog({ gpaReq: { display: '2:1以上(官网)' }, langReq: { display: '' } });
  assert.strictEqual(mV5Strictness(p, buckets).strict, null);
});

/* 5. 切点 */
test('5. 严格度切点由数据决定（P33 < P67）', () => {
  assert.ok(R.cuts.n > 100);
  assert.ok(R.cuts.low < R.cuts.high, '切点顺序错误');
  assert.ok(R.cuts.low > 0 && R.cuts.high < 1);
});

/* 6. 象限 */
test('6. 二维象限判定（D × 严格度）', () => {
  const cuts = { low: 0.4, high: 0.7 };
  assert.strictEqual(mV5Quadrant(1.2, 0.8, cuts), 'value');
  assert.strictEqual(mV5Quadrant(0.2, 0.9, cuts), 'value');
  assert.strictEqual(mV5Quadrant(1.2, 0.5, cuts), 'safe');
  assert.strictEqual(mV5Quadrant(0.2, 0.3, cuts), 'match');
  assert.strictEqual(mV5Quadrant(-0.5, 0.9, cuts), 'reach');
  assert.strictEqual(mV5Quadrant(null, 0.9, cuts), 'unknown');
  assert.strictEqual(mV5Quadrant(1.2, null, cuts), 'unknown');
});

/* 7. 同 D 桶内按严格度排序 */
test('7. 同 D 分桶内，严格度更高的项目排前', () => {
  const a = { m: { level: 'A', qual: 'PASS', coverage: 0.55, score: 90 }, v4: { D: 0.80 }, v5: { strict: 0.3 } };
  const b = { m: { level: 'A', qual: 'PASS', coverage: 0.55, score: 90 }, v4: { D: 0.78 }, v5: { strict: 0.8 } };
  assert.ok(mV5Compare(b, a) < 0, '同桶内高严格度应排前');
});

/* 8. 前两层不变 */
test('8. 第一层 / 第二层与 v3.0 一致', () => {
  assert.deepStrictEqual(R.stats.level, { A: 68, B: 124, C: 0, X: 2, DOM: 100 });
  R.all.forEach(r => {
    const base = scoreProgram(r.p, demo, exps);
    assert.strictEqual(r.m.level, base.level);
    assert.strictEqual(r.m.pct, base.pct);
    assert.strictEqual(r.m.qual, base.qual);
  });
});

/* 9. 名额与排除 */
test('9. 名额不超限；C/X 与 FAIL 不进入推荐/候选池（国内统考按默认分溢出进候选池属预期）', () => {
  assert.ok(R.stats.recCount <= MATCH_CFG.V4.MAX_REC);
  assert.ok(R.rec.safe.length <= MATCH_CFG.V4.QUOTA.safe);
  assert.ok(R.rec.match.length <= MATCH_CFG.V4.QUOTA.match);
  assert.ok(R.rec.reach.length <= MATCH_CFG.V4.QUOTA.reach);
  assert.strictEqual(R.stats.failInRec, 0);
  [...R.rec.safe, ...R.rec.match, ...R.rec.reach, ...R.pool].forEach(r => {
    assert.ok(['A', 'B', 'DOM'].includes(r.m.level), r.p.id + ' level=' + r.m.level);
    assert.notStrictEqual(r.m.qual, 'FAIL');
  });
});

/* 10. 保底条件 */
test('10. 保底仍要求 A + PASS + D≥1 + Coverage≥60% + ≥2 维', () => {
  R.rec.safe.forEach(r => {
    assert.strictEqual(r.m.level, 'A');
    assert.strictEqual(r.m.qual, 'PASS');
    assert.ok(r.v4.D >= MATCH_CFG.V4.D_SAFE);
    assert.ok(r.m.coverage >= MATCH_CFG.V4.SAFE_MIN_COVERAGE);
    assert.ok(r.v4.n >= MATCH_CFG.V4.SAFE_MIN_DIMS);
  });
});

/* 11. 候选池 */
test('11. 候选池覆盖剩余 A/B 且逐条有原因', () => {
  const recIds = new Set([...R.rec.safe, ...R.rec.match, ...R.rec.reach].map(r => r.p.id));
  const abEligible = R.all.filter(r => ['A', 'B'].includes(r.m.level));
  const domShown = new Set([].concat(R.domDefault.safe, R.domDefault.match, R.domDefault.reach).map(r => r.p.id));
  const domOverflow = R.domDefaultRows.filter(r => !domShown.has(r.p.id));
  const abInPool = R.pool.filter(r => ['A', 'B'].includes(r.m.level));
  assert.strictEqual(abInPool.length, abEligible.length - recIds.size);
  assert.strictEqual(R.pool.length, abInPool.length + domOverflow.length);
  R.pool.forEach(r => assert.ok(r.reason && r.reason.length > 4, r.p.id + ' 缺少原因'));
});

/* 12. 可复现 */
test('12. 重复计算推荐名单一致', () => {
  const R2 = mV5Recommend(programs, demo, exps, { scales, buckets });
  const ids = x => [...x.rec.safe, ...x.rec.match, ...x.rec.reach].map(r => r.p.id).join(',');
  assert.strictEqual(ids(R2), ids(R));
});

/* 13. 敏感性：D 分桶宽度变化 */
test('13. 分桶宽度 0.1 / 0.5 下推荐名单保持稳定（重合 ≥ 70%）', () => {
  const ids = x => new Set([...x.rec.safe, ...x.rec.match, ...x.rec.reach].map(r => r.p.id));
  const base = ids(R);
  [0.1, 0.5].forEach(b => {
    const X = mV5Recommend(programs, demo, exps, { scales, buckets, D_BUCKET: b });
    const x = ids(X);
    let hit = 0; base.forEach(id => { if (x.has(id)) hit++; });
    const ov = Math.round(hit / base.size * 100);
    assert.ok(ov >= 70, 'D_BUCKET=' + b + ' 重合仅 ' + ov + '%');
  });
});

let failed = 0;
results.forEach(([ok, name, msg]) => {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '\n      → ' + msg));
  if (!ok) failed++;
});

const eligible = R.all.filter(r => ['A', 'B'].includes(r.m.level));
console.log('\n===== v4.0 / v5.0 对比（示例画像） =====');
console.log('A/B 可推荐范围：', eligible.length);
console.log('正式推荐：', R.stats.recCount, '（冲刺', R.rec.reach.length, '/ 匹配', R.rec.match.length, '/ 保底', R.rec.safe.length, '）');
console.log('候选池：', R.stats.poolCount);
console.log('严格度切点：P33=' + R.cuts.low + ' / P67=' + R.cuts.high + '（n=' + R.cuts.n + '，中位 ' + R.cuts.median + '）');
console.log('严格度等级分布：', JSON.stringify(R.stats.strictLevel));
console.log('全库象限分布：', JSON.stringify(R.stats.quadrants));
console.log('推荐内象限分布：', JSON.stringify(R.stats.quadrantsInRec));
console.log('各类平均严格度：', JSON.stringify(R.stats.avgStrict));
console.log('各类平均 Coverage：', JSON.stringify(R.stats.avgCoverage));

const dump = (cat, arr) => {
  console.log('\n--- ' + cat + '（' + arr.length + '）---');
  arr.forEach((r, i) => console.log((i + 1) + '. ' + r.p.id + ' ' + r.p.schoolZh + ' ' + r.p.program + '｜' + r.m.level + '/' + r.m.qual +
    '｜S=' + r.m.pct + '｜D=' + r.v4.D + '｜严格度=' + (r.v5.strict == null ? 'N/A' : r.v5.strict) + '（' + (r.strictLevel || '') + '）' +
    '｜象限=' + r.quadrant + '｜cov=' + r.m.coveragePct + '%'));
};
dump('冲刺', R.rec.reach);
dump('匹配', R.rec.match);
dump('保底', R.rec.safe);

console.log('\n--- 候选池前 12 ---');
R.pool.slice(0, 12).forEach(r => console.log(r.p.id + ' ' + r.p.schoolZh + ' ' + r.p.program + '｜S=' + r.m.pct + '｜D=' + r.v4.D +
  '｜严格度=' + (r.v5.strict == null ? 'N/A' : r.v5.strict) + '｜' + r.quadrant + '｜' + r.reason));

console.log('\n===== 人工抽检 20 条 =====');
const picks = [];
for (let i = 0; i < eligible.length && picks.length < 18; i += 9) picks.push(eligible[i]);
R.all.filter(r => r.m.level === 'X').slice(0, 1).forEach(r => picks.push(r));
R.all.filter(r => r.m.level === 'A' && r.v5.strict != null && r.quadrant === 'value').slice(0, 1).forEach(r => picks.push(r));
picks.slice(0, 20).forEach(r => {
  const cat = ['safe', 'match', 'reach'].find(k => R.rec[k].some(x => x.p.id === r.p.id));
  console.log([r.p.id, r.p.schoolZh + ' ' + r.p.program, '等级' + r.m.level, r.m.tier,
    'S=' + (r.m.pct == null ? 'N/A' : r.m.pct), 'D=' + (r.v4.D == null ? 'N/A' : r.v4.D),
    '严格度=' + (r.v5.strict == null ? 'N/A' : r.v5.strict + '/' + r.strictLevel),
    '象限=' + r.quadrant, 'cov=' + r.m.coveragePct + '%',
    cat ? '推荐:' + cat : '候选/不推荐'].join('｜'));
});

console.log('\n' + (failed ? failed + ' 项失败' : '全部 ' + results.length + ' 项通过'));
process.exit(failed ? 1 : 0);
