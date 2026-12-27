const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'garden.html'), 'utf8');
const appsScript = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');

function loadHelper(name) {
  const pattern = new RegExp(`function ${name}\\([\\s\\S]*?\\n        }`);
  const match = html.match(pattern);
  assert.ok(match, `expected ${name} to be defined`);
  return vm.runInNewContext(`(${match[0]})`, { URL });
}

test('cross label places the maternal parent before the paternal parent', () => {
  const buildPollinationCrossLabel = loadHelper('buildPollinationCrossLabel');
  assert.equal(buildPollinationCrossLabel('紫花母本', '粉紅花父本'), '紫花母本 × 粉紅花父本');
});

test('student QR URL retains class settings and removes the page fragment', () => {
  const buildStudentQrUrl = loadHelper('buildStudentQrUrl');
  const result = buildStudentQrUrl({ href: 'https://example.test/app/?api=https%3A%2F%2Fscript.test%2Fexec&room=class-7&share=student-data&v=cache#old' });
  assert.equal(result, 'https://example.test/app/?api=https%3A%2F%2Fscript.test%2Fexec&room=class-7');
});

test('both flowers expose anther and stigma targets for reciprocal pollination', () => {
  for (const id of ['left-anther-target', 'left-stigma-target', 'right-anther-target', 'right-stigma-target']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /beginPollinationToolDrag/);
  assert.match(html, /handlePollinationPointerMove/);
});

test('a Padlet upload guard allows only one submission while a request is in flight', () => {
  const beginFunction = html.match(/function beginShareSubmission\([\s\S]*?\n        }/);
  const finishFunction = html.match(/function finishShareSubmission\([\s\S]*?\n        }/);
  assert.ok(beginFunction, 'expected beginShareSubmission to be defined');
  assert.ok(finishFunction, 'expected finishShareSubmission to be defined');
  const context = vm.createContext({});
  vm.runInContext(`let shareSubmissionInProgress = false; ${beginFunction[0]} ${finishFunction[0]}`, context);
  assert.equal(vm.runInContext('beginShareSubmission()', context), true);
  assert.equal(vm.runInContext('beginShareSubmission()', context), false);
  vm.runInContext('finishShareSubmission()', context);
  assert.equal(vm.runInContext('beginShareSubmission()', context), true);
});

test('the submit button exposes in-flight state to students', () => {
  assert.match(html, /id="btn-submit-wall"/);
  assert.match(html, /setAttribute\('aria-busy', 'true'\)/);
  assert.match(html, /正在準備圖片並送到 Padlet/);
});

test('hormone learning module is reachable from the shared module navigation', () => {
  assert.match(html, /id="tab-hormones"[^>]*switchFeature\('hormones'\)/);
  assert.match(html, /<main id="hormone-view"/);
  assert.match(html, /開啟植物荷爾蒙互動模擬/);
  assert.match(html, /id="hormone-back-pruning"[^>]*switchFeature\('pruning'\)/);
  for (const id of ['hormone-auxin', 'hormone-ga', 'hormone-cytokinin', 'hormone-ethylene', 'hormone-aba', 'hormone-br']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  for (const id of ['auxin', 'ga', 'cytokinin', 'ethylene', 'aba', 'br']) {
    assert.match(html, new RegExp(`id="hormone-select-${id}"`));
  }
  for (const id of ['pair-auxin-high', 'pair-cytokinin-high', 'pair-ga-high', 'pair-aba-high']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /晨皓老師的植物診療師學院/);
  assert.match(html, /低濃度下調節生長與發育/);
  assert.match(html, /外施天然激素也可作為生長調節劑/);
  assert.match(html, /油菜素內酯（BR；別名蕓苔素內酯）/);
  assert.match(html, /「花粉素」不是此激素的標準名稱/);
  assert.match(html, /激勃素/);
  assert.match(html, /簡化教學模型/);
  assert.match(html, /多效唑/);
  assert.match(html, /乙烯利/);
  assert.match(html, /定性教學模型.*施藥建議/);
});

test('Padlet post subject identifies the student by name and seat without storing them in submissions', () => {
  const cleanLabel = appsScript.match(/function cleanPadletLabel_\([\s\S]*?\n}/);
  const buildSubject = appsScript.match(/function buildPadletPostSubject_\([\s\S]*?\n}/);
  assert.ok(cleanLabel, 'expected cleanPadletLabel_ to be defined');
  assert.ok(buildSubject, 'expected buildPadletPostSubject_ to be defined');
  const context = vm.createContext({});
  const subject = vm.runInContext(`${cleanLabel[0]} ${buildSubject[0]}; buildPadletPostSubject_({modeName:'杯狀形', year:4, id:'submission_1234'}, '王\\n小明', ' 05 ')`, context);
  assert.equal(subject, '整枝修剪成果｜王小明｜05號｜杯狀形｜第 4 年｜1234');
  const sanitizeFunction = appsScript.match(/function sanitizeSubmission_\([\s\S]*?\n}/);
  assert.ok(sanitizeFunction);
  assert.match(sanitizeFunction[0], /studentName:\s*'學生'/);
  assert.match(sanitizeFunction[0], /seat:\s*''/);
  assert.match(html, /studentName:\s*payload\.studentName/);
  assert.match(html, /studentSeat:\s*payload\.seat/);
});
