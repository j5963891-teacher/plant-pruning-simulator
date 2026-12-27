const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'garden.html'), 'utf8');

function harness() {
  const nodes = new Map();
  function node(id) {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, {
        id, value: '', textContent: '', innerHTML: '', style: {}, attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        classList: {
          add: name => classes.add(name),
          remove: name => classes.delete(name),
          contains: name => classes.has(name),
          toggle(name, force) { if (force) classes.add(name); else classes.delete(name); }
        }
      });
    }
    return nodes.get(id);
  }
  const pairs = ['pair-auxin-high', 'pair-cytokinin-high', 'pair-ga-high', 'pair-aba-high'].map(node);
  const document = { getElementById: node, querySelectorAll: () => pairs };
  const scenes = [];
  const context = vm.createContext({ document, updateHormoneScene: (values, model, context) => scenes.push({ values, model, context }) });
  const constants = ['HORMONE_SLIDERS', 'HORMONE_SCENARIO_PRESETS', 'HORMONE_CONTEXT_LABELS', 'HORMONE_TEACHING_PRESETS'].map(name => {
    const match = html.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n        };`));
    assert.ok(match, name);
    return match[0];
  });
  const functions = ['clampHormoneSignal', 'calculateHormoneModel', 'hormoneSignalWord', 'buildHormoneRelationshipInsights', 'renderHormoneRelationships', 'updateHormoneModel', 'clearHormonePairSelection', 'setHormonePreset', 'selectHormoneTeaching', 'applyHormonePair', 'updateDwarfControls', 'setDwarfTreatment', 'toggleDwarfTreatment', 'resetDwarfTreatment', 'resetHormoneModel'].map(name => {
    const match = html.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n        }`));
    assert.ok(match, name);
    return match[0];
  });
  vm.runInContext(`${constants.join('\n')} let selectedHormoneKey = 'auxin', selectedHormonePair = '', dwarfSignal = 0, dwarfTreatmentEnabled = false; ${functions.join('\n')}`, context);
  return { node, scenes, run: code => vm.runInContext(code, context) };
}

test('each hormone loads a scenario, updates the plant and marks its button', () => {
  const { node, scenes, run } = harness();
  for (const key of ['auxin', 'ga', 'cytokinin', 'ethylene', 'aba', 'br']) {
    run(`selectHormoneTeaching('${key}')`);
    assert.equal(node(`hormone-select-${key}`).attributes['aria-pressed'], 'true');
    assert.ok(node('hormone-selected-explanation').textContent.length > 10);
    assert.ok(node('hormone-output-elongation').textContent);
    assert.ok(scenes.at(-1).model.elongation >= 0);
    assert.equal(scenes.at(-1).values[key], 78);
  }
  assert.ok(node('hormone-br-readout').textContent);
});

test('dwarf treatment presets, slider and reset update the scene and controls', () => {
  const { node, scenes, run } = harness();
  run('toggleDwarfTreatment()');
  assert.equal(node('dwarf-toggle').attributes['aria-expanded'], 'true');
  assert.equal(node('dwarf-preset-moderate').attributes['aria-pressed'], 'true');
  assert.equal(scenes.at(-1).model.retardant, 45);
  assert.equal(scenes.at(-1).model.injury, 0);
  run('setDwarfTreatment(90)');
  assert.equal(node('dwarf-preset-excess').attributes['aria-pressed'], 'true');
  assert.ok(scenes.at(-1).model.injury > 0);
  assert.match(node('dwarf-explanation').textContent, /受損/);
  run('setDwarfTreatment(72)');
  assert.equal(node('dwarf-readout').textContent, '72');
  assert.equal(node('dwarf-preset-excess').attributes['aria-pressed'], 'false');
  run('resetDwarfTreatment()');
  assert.equal(node('dwarf-toggle').attributes['aria-expanded'], 'false');
  assert.equal(scenes.at(-1).model.retardant, 0);
});

test('paired examples change branching and stress outputs', () => {
  const { node, run } = harness();
  run("applyHormonePair('auxinHigh')");
  const apical = parseInt(node('hormone-output-apical').textContent.match(/\d+/)[0]);
  run("applyHormonePair('cytokininHigh')");
  assert.ok(parseInt(node('hormone-output-apical').textContent.match(/\d+/)[0]) < apical);
  assert.equal(node('pair-cytokinin-high').classList.contains('active'), true);
  run("applyHormonePair('gaHigh')");
  const stress = parseInt(node('hormone-output-stress').textContent.match(/\d+/)[0]);
  const germination = parseInt(node('hormone-output-germination').textContent.match(/\d+/)[0]);
  run("applyHormonePair('abaHigh')");
  assert.ok(parseInt(node('hormone-output-stress').textContent.match(/\d+/)[0]) > stress);
  assert.ok(parseInt(node('hormone-output-germination').textContent.match(/\d+/)[0]) < germination);
  assert.match(node('hormone-pair-explanation').textContent, /休眠/);
});

test('header and hormone selectors provide narrow screen wrapping rules', () => {
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1.0"/);
  assert.match(html, /@media \(max-width: 640px\)/);
  assert.match(html, /grid-cols-2 sm:grid-cols-3 lg:grid-cols-6/);
  assert.match(html, /id="feature-module-nav" class="flex flex-wrap/);
});
