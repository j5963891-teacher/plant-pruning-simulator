// The scene uses qualitative signals in the range 0–100. Coordinates are SVG units.
(function (root) {
    const bounded = value => Math.max(0, Math.min(100, Number(value) || 0));
    const mix = (a, b, amount) => {
        const t = Math.max(0, Math.min(1, amount));
        const channel = i => Math.round(a[i] + (b[i] - a[i]) * t);
        return `rgb(${channel(0)},${channel(1)},${channel(2)})`;
    };
    const point = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;

    function createHormoneSceneFrame(raw, model, context) {
        const v = Object.fromEntries(['auxin', 'ga', 'cytokinin', 'ethylene', 'aba', 'br'].map(k => [k, bounded(raw[k])]));
        const buds = bounded(model.buds) / 100;
        const injury = bounded(model.injury) / 100;
        const retardant = bounded(model.retardant);
        const branchCue = Math.min(1, bounded(model.branchResponse) / 12);
        const effectiveGa = Number.isFinite(model.effectiveGa) ? bounded(model.effectiveGa) : v.ga;
        const wilt = v.aba / 100;
        const aging = Math.min(1, (v.ethylene * 0.75 + bounded(model.senescence) * 0.25) / 100);
        const leafColor = mix([92, 158, 69], [220, 163, 54], Math.min(1, aging + injury * 0.65));
        const fruitColor = mix([107, 164, 72], [224, 89, 48], v.ethylene / 100);
        const leafSize = (0.72 + v.br * 0.0065) * (1 - injury * 0.38);
        const internode = Math.max(15, 35 + effectiveGa * 0.43 + v.br * 0.18 - v.aba * 0.055 - retardant * 0.10 - injury * 7);
        const nodes = [{ x: 310, y: 455 }];
        for (let i = 1; i <= 4; i++) {
            nodes.push({ x: 310 + Math.sin(i * 1.4) * 5, y: 455 - internode * i });
        }
        const leaf = (x, y, direction, size, color = leafColor) => {
            const angle = direction > 0 ? -28 + 75 * wilt : 208 - 75 * wilt;
            return `<g transform="translate(${point(x, y)}) rotate(${angle.toFixed(1)}) scale(${(size * leafSize).toFixed(2)})">
                <path d="M0 0 C14 -22 43 -26 66 -4 C49 15 20 20 0 0Z" fill="${color}" stroke="#427039" stroke-width="1.8"/>
                <path d="M0 0 Q30 -3 60 -4 M20 -2 l10 -11 M35 -3 l9 8" fill="none" stroke="#527b3c" stroke-width="1.3" opacity=".8"/>
                <g opacity="${injury.toFixed(2)}" fill="#915329"><ellipse cx="40" cy="-12" rx="5" ry="3"/><ellipse cx="51" cy="-5" rx="3" ry="2"/></g>
            </g>`;
        };
        let plant = '';
        const rootLength = (30 + v.auxin * 0.24 + v.br * 0.12) * (1 - injury * 0.4);
        for (let i = -2; i <= 2; i++) {
            const x = 310 + i * 8;
            plant += `<path d="M${point(x, 458)} Q${point(x + i * 11, 480)} ${point(x + i * 19, 460 + rootLength - Math.abs(i) * 5)}" fill="none" stroke="#976d43" stroke-width="${(4 - Math.abs(i) * 0.65).toFixed(1)}" stroke-linecap="round"/> `;
        }
        plant += `<path d="M${nodes.map(n => point(n.x, n.y)).join(' L')}" fill="none" stroke="#47743b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`;
        for (let i = 1; i <= 3; i++) {
            const n = nodes[i];
            const dir = i % 2 ? -1 : 1;
            const length = (7 + buds * 105) * (1 - injury * 0.5);
            const endX = n.x + dir * length;
            const endY = n.y - 12 - length * 0.56;
            plant += `<path d="M${point(n.x, n.y)} Q${point(n.x + dir * length * 0.52, n.y - length * 0.12)} ${point(endX, endY)}" fill="none" stroke="#588341" stroke-width="${(4 + buds * 3).toFixed(1)}" stroke-linecap="round"/>
                <ellipse cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" rx="${(3 + buds * 4).toFixed(1)}" ry="${(4 + buds * 5).toFixed(1)}" fill="#94b94f" stroke="#527739" stroke-width="1.5"/> `;
            plant += leaf(n.x, n.y, -dir, 0.76);
            plant += leaf(endX, endY, dir, 0.12 + buds * 0.66);
            if (buds > 0.25) plant += leaf(n.x + dir * length * 0.57, n.y - length * 0.23, -dir, (buds - 0.25) * 0.64);
            if (branchCue > 0 && (i === 1 || i === 2)) {
                const shootX = n.x - dir * 30 * branchCue;
                const shootY = n.y - 25 * branchCue;
                plant += `<g data-branch-cue="treatment"><path d="M${point(n.x, n.y)} Q${point(n.x - dir * 18 * branchCue, n.y - 6 * branchCue)} ${point(shootX, shootY)}" fill="none" stroke="#588341" stroke-width="${(3 * branchCue).toFixed(1)}" stroke-linecap="round"/>`;
                plant += leaf(shootX, shootY, -dir, 0.48 * branchCue) + '</g>';
            }
        }
        const tip = nodes[4];
        const tipSize = (6 + bounded(model.apical) * 0.10) * (1 - injury * 0.45);
        if (context === 'pruning') {
            plant += `<ellipse cx="${tip.x.toFixed(1)}" cy="${tip.y.toFixed(1)}" rx="7" ry="4" fill="#d6ad72" stroke="#805c37" stroke-width="2"/>`;
        } else {
            const tipY = tip.y - bounded(model.apical) * 0.35;
            plant += `<path d="M${point(tip.x, tip.y)} L${point(tip.x, tipY)}" stroke="#47743b" stroke-width="7" stroke-linecap="round"/>`;
            plant += leaf(tip.x, tipY + 7, -1, 0.62) + leaf(tip.x, tipY + 7, 1, 0.62);
            plant += `<ellipse cx="${tip.x.toFixed(1)}" cy="${(tipY - 5).toFixed(1)}" rx="${(tipSize * 0.6).toFixed(1)}" ry="${tipSize.toFixed(1)}" fill="#a3c65b" stroke="#4d7735" stroke-width="2"/>`;
        }
        const guideTop = nodes[3].y, guideBottom = nodes[2].y;
        plant += `<path d="M112 ${guideTop.toFixed(1)} h12 M118 ${guideTop.toFixed(1)} V${guideBottom.toFixed(1)} M112 ${guideBottom.toFixed(1)} h12" stroke="#71846b" stroke-width="2" fill="none"/>
            <text x="105" y="${((guideTop + guideBottom) / 2 + 5).toFixed(1)}" text-anchor="end" font-size="15" fill="#52644e">節間</text>`;
        const fruitX = nodes[2].x + 34;
        const fruitY = nodes[2].y + 11;
        plant += `<path d="M${point(nodes[2].x, nodes[2].y)} Q${point(fruitX, fruitY - 19)} ${point(fruitX, fruitY - 8)}" fill="none" stroke="#567c3b" stroke-width="3"/>
            <circle cx="${fruitX.toFixed(1)}" cy="${fruitY.toFixed(1)}" r="${(11 + bounded(model.fruit) * 0.09).toFixed(1)}" fill="${fruitColor}" stroke="#997036" stroke-width="2"/>
            <path d="M${point(fruitX - 7, fruitY - 10)} l7 4 7 -4 -7 1Z" fill="#547c37"/> `;
        if (aging > 0.3) {
            const drop = Math.min(1, (aging - 0.3) / 0.7);
            plant += `<g transform="translate(${(165 - drop * 18).toFixed(1)} ${(365 + drop * 72).toFixed(1)}) rotate(${(15 + drop * 65).toFixed(1)}) scale(${(0.35 + drop * 0.28).toFixed(2)})">
                <path d="M0 0 C14 -22 43 -26 66 -4 C49 15 20 20 0 0Z" fill="#cf9a36" stroke="#997036" stroke-width="2"/></g>`;
        }
        const gap = 1.5 + (100 - v.aba) * 0.20;
        const left = 637 - gap - 11, right = 637 + gap + 11;
        let stoma = `<rect x="528" y="92" width="218" height="208" rx="18" fill="#f7faf1" stroke="#c6d8bc" stroke-width="2"/>
            <text x="637" y="119" text-anchor="middle" font-size="17" font-weight="700" fill="#355139">氣孔示意</text>
            <ellipse cx="637" cy="182" rx="${(gap + 6).toFixed(1)}" ry="28" fill="#35523c"/>
            <ellipse cx="${left.toFixed(1)}" cy="182" rx="13" ry="31" transform="rotate(-12 ${left.toFixed(1)} 182)" fill="#87b660" stroke="#4e793e" stroke-width="2"/>
            <ellipse cx="${right.toFixed(1)}" cy="182" rx="13" ry="31" transform="rotate(12 ${right.toFixed(1)} 182)" fill="#87b660" stroke="#4e793e" stroke-width="2"/>
            <text x="637" y="237" text-anchor="middle" font-size="15" fill="#355139">${v.aba > 65 ? '開口較小' : v.aba < 34 ? '開口較大' : '開口中等'}</text>
            <text x="637" y="265" text-anchor="middle" font-size="12" fill="#566351">ABA 訊號與氣孔調節</text>`;
        if (context === 'dormancy') {
            stoma += `<ellipse cx="635" cy="425" rx="16" ry="9" fill="#a47a45" stroke="#795b36" stroke-width="2"/>
                <g transform="translate(635 418) scale(1 ${(0.12 + bounded(model.germination) / 100).toFixed(2)})">
                    <path d="M0 0 Q-5 -22 2 -48" stroke="#568641" stroke-width="4" fill="none"/>
                    <ellipse cx="-7" cy="-37" rx="11" ry="5" transform="rotate(28 -7 -37)" fill="#78a84c"/>
                    <ellipse cx="9" cy="-48" rx="11" ry="5" transform="rotate(-28 9 -48)" fill="#78a84c"/>
                </g><text x="635" y="450" text-anchor="middle" font-size="14" fill="#566351">種子萌發示意</text>`;
        }
        return { plant, stoma };
    }

    let current, target, frameId = 0;
    function updateHormoneScene(values, model, context) {
        const plant = root.document.getElementById('hormone-scene-plant');
        const stoma = root.document.getElementById('hormone-scene-stoma');
        if (!plant || !stoma) return;
        target = { values: { ...values }, model: { ...model }, context };
        const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const paint = () => {
            frameId = 0;
            if (!current || reduced) current = { values: { ...target.values }, model: { ...target.model } };
            let remaining = 0;
            for (const group of ['values', 'model']) {
                for (const key of Object.keys(target[group])) {
                    const delta = target[group][key] - current[group][key];
                    current[group][key] += delta * 0.26;
                    remaining = Math.max(remaining, Math.abs(delta));
                }
            }
            const scene = createHormoneSceneFrame(current.values, current.model, target.context);
            plant.innerHTML = scene.plant;
            stoma.innerHTML = scene.stoma;
            if (remaining > 0.15 && !reduced) frameId = root.requestAnimationFrame(paint);
        };
        if (!frameId) {
            if (reduced || !current) paint();
            else frameId = root.requestAnimationFrame(paint);
        }
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { createHormoneSceneFrame };
    if (root) root.updateHormoneScene = updateHormoneScene;
})(typeof window !== 'undefined' ? window : null);
