const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'garden.html'), 'utf8');

function harness(withQr = true) {
  const calls = [];
  const listeners = {};
  const nodes = Object.fromEntries(['student-qr-code', 'student-qr-large', 'student-qr-student-link', 'student-qr-card'].map(id => [id, {
    id, textContent: '', replaceChildren() { this.textContent = ''; }, focus() { this.focused = true; }
  }]));
  nodes['student-qr-modal'] = {
    open: false,
    addEventListener(type, fn) { listeners[type] = fn; },
    showModal() { this.open = true; },
    close() { this.open = false; if (listeners.close) listeners.close(); },
    getBoundingClientRect() { return { left: 10, right: 100, top: 10, bottom: 100 }; }
  };
  function QRCode(container, options) { calls.push({ id: container.id, ...options }); }
  QRCode.CorrectLevel = { M: 1 };
  const window = { location: { href: 'https://example.test/app/?room=class7&share=x&v=1#part' }, QRCode: withQr ? QRCode : undefined };
  const context = vm.createContext({ window, QRCode, URL, document: { getElementById: id => nodes[id] } });
  const functions = ['buildStudentQrUrl', 'renderStudentQrInto', 'renderStudentQrCode', 'openStudentQrModal', 'closeStudentQrModal', 'setupStudentQrModal'].map(name => {
    const match = html.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n        }`));
    assert.ok(match, name);
    return match[0];
  });
  vm.runInContext(`let studentQrUrl = ''; ${functions.join('\n')}`, context);
  return { nodes, calls, listeners, run: code => vm.runInContext(code, context) };
}

test('enlarged QR uses the same student URL and high contrast colors', () => {
  const { nodes, calls, run } = harness();
  run('setupStudentQrModal(); renderStudentQrCode(); openStudentQrModal()');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].text, 'https://example.test/app/?room=class7');
  assert.equal(calls[1].text, calls[0].text);
  assert.equal(calls[1].width, 512);
  assert.equal(calls[1].colorDark, '#000000');
  assert.equal(calls[1].colorLight, '#ffffff');
  assert.equal(nodes['student-qr-student-link'].href, calls[0].text);
  assert.equal(nodes['student-qr-modal'].open, true);
});

test('backdrop and close button close the dialog and restore focus', () => {
  const { nodes, listeners, run } = harness();
  run('setupStudentQrModal(); openStudentQrModal()');
  const dialog = nodes['student-qr-modal'];
  listeners.click({ target: dialog, clientX: 50, clientY: 50 });
  assert.equal(dialog.open, true);
  listeners.click({ target: dialog, clientX: 5, clientY: 50 });
  assert.equal(dialog.open, false);
  assert.equal(nodes['student-qr-card'].focused, true);
  run('openStudentQrModal(); closeStudentQrModal()');
  assert.equal(dialog.open, false);
  assert.match(html, /<dialog id="student-qr-modal"/);
  assert.match(html, /student-qr-close[^>]*closeStudentQrModal/);
});

test('student link remains available when the QR library fails to load', () => {
  const { nodes, run } = harness(false);
  run('renderStudentQrCode(); openStudentQrModal()');
  assert.match(nodes['student-qr-large'].textContent, /QR 無法產生/);
  assert.equal(nodes['student-qr-student-link'].href, 'https://example.test/app/?room=class7');
});
