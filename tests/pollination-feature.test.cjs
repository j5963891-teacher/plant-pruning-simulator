const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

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
