/**
 * 考试成绩「正式 / 预期」状态单测（纯规则，不依赖浏览器）
 * 运行：node app/tests/match-score-status.test.js
 *
 * 覆盖：正式成绩 / 预期成绩 / 未提供 / 混合 / GRE-GMAT 非必需 / 无语言要求 /
 *       旧数据无状态兼容 / 预期成绩不得判定为正式资格已确认。
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const HTML_PATH = path.join(__dirname, '..', 'index.html');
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
  return { scoreProgram, mExamStatus, mUserGre, mParseGreReq };`)(t, isFilled, fnum, { lang: 'zh' });
const { scoreProgram, mExamStatus, mUserGre } = api;

function user(over) {
  return Object.assign({
    school: '', college: '', major: '金融学', level: 'Bachelor', year: '', enroll: '', grad: '', region: '',
    gpa: '3.8', scale: '4.0', rank: '', ielts: '7.0', toefl: '', gre: '325',
    ieltsStatus: '', toeflStatus: '', greStatus: '', gmatStatus: '',
    degreeTarget: 'Master', entryYear: '', interests: [], fields: ['Economics & Finance'], quant: '4', research: '1', intern: '1'
  }, over || {});
}
function prog(over) {
  return Object.assign({
    id: 'st-1', schoolZh: '测试大学', schoolEn: 'Test University', region: 'UK', country: 'United Kingdom',
    degree: 'Master', program: 'MSc Finance', field: 'Economics & Finance',
    gpaReq: { display: 'GPA3.0+(官网)', normalized_value: 3.0, scale: null, official_text: 'GPA3.0+(官网)' },
    langReq: { display: '雅思6.5/托福90', normalized_value: 6.5, scale: null, official_text: '雅思6.5/托福90' },
    greReq: { display: '全日制需提交GMAT/GRE(官网)；参考GMAT650+/GRE320+', normalized_value: null, scale: null, official_text: '' },
    academicBackground: '', description: '', conds: []
  }, over || {});
}
const dim = (m, k) => m.dims.find(d => d.key === k);
const hard = (m, k) => m.hard.find(h => h.key === k);

const results = [];
function test(name, fn) {
  try { fn(); results.push([true, name, '']); }
  catch (e) { results.push([false, name, e.message]); }
}

test('1. 正式 IELTS 达到要求 → 资格确认(PASS)、A 类', () => {
  const m = scoreProgram(prog(), user({ ielts: '7.0' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'PASS');
  assert.strictEqual(m.qual, 'PASS');
});

test('2. 正式 IELTS 未达到要求 → 资格不符(FAIL)', () => {
  const m = scoreProgram(prog(), user({ ielts: '5.5' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'FAIL');
  assert.strictEqual(m.qual, 'FAIL');
  assert.strictEqual(m.level, 'X');
});

test('3. 预期 IELTS 达到要求 → 资格待核实(UNVERIFIED)，评分仍参与', () => {
  const m = scoreProgram(prog(), user({ ielts: '7.0', ieltsStatus: 'expected' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'EXPECTED');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.strictEqual(dim(m, 'lang').valid, true);
  assert.strictEqual(dim(m, 'lang').expected, true);
  assert.ok(dim(m, 'lang').score >= 70, '预期达标应参与评分且 ≥70');
});

test('4. 预期 IELTS 未达到要求 → 资格待核实，提示存在差距', () => {
  const m = scoreProgram(prog(), user({ ielts: '5.5', ieltsStatus: 'expected' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'EXPECTED');
  assert.strictEqual(m.qual, 'UNVERIFIED');
  assert.ok(hard(m, 'lang').why.includes('差距'), '应提示预计存在差距');
  assert.notStrictEqual(m.level, 'X', '预期未达标不应直接判为不符合');
});

test('5. 未提供 IELTS → 资格待核实(UNKNOWN，不判不符合)', () => {
  const m = scoreProgram(prog(), user({ ielts: '', toefl: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'UNKNOWN');
  assert.strictEqual(m.qual, 'UNVERIFIED');
});

test('6. 正式成绩与预期成绩混合 → 预期项使资格待核实', () => {
  // 正式 IELTS 达标 + 预期 GRE → GRE 项为 EXPECTED，整体 UNVERIFIED
  const m = scoreProgram(prog(), user({ ielts: '7.0', gre: '325', greStatus: 'expected' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'PASS');
  assert.strictEqual(hard(m, 'gre').state, 'EXPECTED');
  assert.strictEqual(m.qual, 'UNVERIFIED');
});

test('7. GRE/GMAT 非必需项目 → 无成绩不构成淘汰', () => {
  const p = prog({ greReq: { display: '不要求 GMAT/GRE', normalized_value: null, scale: null, official_text: '不要求 GMAT/GRE' } });
  const m = scoreProgram(p, user({ gre: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'gre').state, 'NA');
  assert.strictEqual(m.qual, 'PASS');
});

test('8. 项目没有明确语言要求 → 无语言成绩不构成淘汰', () => {
  const p = prog({ langReq: { display: '', normalized_value: null, scale: null, official_text: '' } });
  const m = scoreProgram(p, user({ ielts: '', toefl: '' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'NA');
  assert.strictEqual(m.qual, 'PASS');
});

test('9. 旧版画像只有分数无状态 → 按正式成绩处理', () => {
  const u = user({ ielts: '7.0' });
  delete u.ieltsStatus; delete u.toeflStatus; delete u.greStatus; delete u.gmatStatus;
  assert.strictEqual(mExamStatus(u, 'ielts'), 'official');
  const m = scoreProgram(prog(), u, { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'lang').state, 'PASS');
  assert.strictEqual(m.qual, 'PASS');
});

test('10. 预期成绩不会被判定为正式资格已确认', () => {
  const m = scoreProgram(prog(), user({ ielts: '7.0', ieltsStatus: 'expected' }), { research: [], intern: [], competition: [] });
  assert.notStrictEqual(m.qual, 'PASS');
  assert.strictEqual(m.qual, 'UNVERIFIED');
});

test('11. 预期成绩不改变竞争力评分值（与正式同分）', () => {
  const official = scoreProgram(prog(), user({ ielts: '7.0' }), { research: [], intern: [], competition: [] });
  const expected = scoreProgram(prog(), user({ ielts: '7.0', ieltsStatus: 'expected' }), { research: [], intern: [], competition: [] });
  assert.strictEqual(dim(expected, 'lang').score, dim(official, 'lang').score);
});

test('12. gmat 字段（gre 为空）按 GMAT 识别，预期状态生效', () => {
  const u = user({ gre: '', gmat: '650', gmatStatus: 'expected' });
  const ug = mUserGre(u);
  assert.strictEqual(ug.exam, 'GMAT');
  assert.strictEqual(ug.status, 'expected');
  const m = scoreProgram(prog(), u, { research: [], intern: [], competition: [] });
  assert.strictEqual(hard(m, 'gre').state, 'EXPECTED');
});

let pass = 0;
results.forEach(([ok, name, msg]) => { if (ok) pass++; else console.log('  ✗ ' + name + '：' + msg); });
console.log('成绩状态单测：' + pass + ' / ' + results.length + ' 通过');
if (pass !== results.length) process.exit(1);
