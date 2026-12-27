const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHormoneSceneFrame } = require('../hormone-scene.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'garden.html'), 'utf8');

function getModel() {
  const constants = ['HORMONE_SLIDERS', 'HORMONE_SCENARIO_PRESETS'].map(name => {
    const match = html.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n        };`));
    assert.ok(match);
    return match[0];
  });
  const functions = ['clampHormoneSignal', 'calculateHormoneModel'].map(name => {
    const match = html.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n        }`));
    assert.ok(match);
    return match[0];
  });
  return vm.runInNewContext(`${constants.join('\n')}\n${functions.join('\n')}\ncalculateHormoneModel`);
}

test('all six signals change the rendered scene continuously', () => {
  const model = getModel();
  for (const key of ['auxin', 'ga', 'cytokinin', 'ethylene', 'aba', 'br']) {
    const frames = [0, 50, 100].map(value => {
      const signals = { auxin: 50, ga: 50, cytokinin: 50, ethylene: 25, aba: 25, br: 50, [key]: value };
      return createHormoneSceneFrame(signals, model(signals, 'growth'), 'growth');
    });
    const part = key === 'aba' ? 'stoma' : 'plant';
    assert.notEqual(frames[0][part], frames[1][part], key);
    assert.notEqual(frames[1][part], frames[2][part], key);
    assert.doesNotMatch(frames.map(frame => frame.plant + frame.stoma).join(''), /NaN|Infinity/);
  }
});

test('pruning and dormancy show their own visual structures', () => {
  const signals = { auxin: 30, ga: 75, cytokinin: 75, ethylene: 20, aba: 25, br: 50 };
  const model = getModel();
  const pruned = createHormoneSceneFrame(signals, model(signals, 'pruning'), 'pruning');
  const dormant = createHormoneSceneFrame(signals, model(signals, 'dormancy'), 'dormancy');
  assert.match(pruned.plant, /#d6ad72/);
  assert.match(dormant.stoma, /種子萌發示意/);
  assert.match(html, /src="hormone-scene.js"/);
  assert.match(html, /class="hormone-workbench"/);
});

test('dwarf treatment shortens internodes and excess damages new growth', () => {
  const model = getModel();
  const signals = { auxin: 45, ga: 75, cytokinin: 65, ethylene: 15, aba: 20, br: 50 };
  const states = [0, 45, 90].map(treatment => {
    const result = model(signals, 'growth', treatment);
    const scene = createHormoneSceneFrame(signals, result, 'growth');
    const guide = scene.plant.match(/M118 ([0-9.]+) V([0-9.]+)/);
    assert.ok(guide);
    return { result, scene, internode: Number(guide[2]) - Number(guide[1]) };
  });
  assert.ok(states[0].internode > states[1].internode);
  assert.ok(states[1].result.effectiveGa < states[0].result.effectiveGa);
  assert.equal(states[1].result.injury, 0);
  assert.ok(states[1].result.buds > states[0].result.buds);
  assert.ok(states[1].result.branchResponse > states[2].result.branchResponse);
  assert.ok(states[2].result.buds < states[1].result.buds);
  assert.doesNotMatch(states[0].scene.plant, /data-branch-cue/);
  assert.match(states[1].scene.plant, /data-branch-cue="treatment"/);
  assert.ok(model(signals, 'growth', 60).branchResponse <= 12);
  assert.equal(model(signals, 'growth', 100).branchResponse, 0);
  assert.ok(states[2].result.injury > 0);
  assert.notEqual(states[1].scene.plant, states[2].scene.plant);
  assert.match(states[2].scene.plant, /fill="#915329"/);
  assert.doesNotMatch(states[2].scene.plant, /NaN|Infinity/);
  assert.equal(model(signals, 'growth', 1000).retardant, 100);
  assert.equal(model(signals, 'growth', -10).retardant, 0);
});
