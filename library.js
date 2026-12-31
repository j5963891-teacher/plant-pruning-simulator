(() => {
  'use strict';
  const subjects = ['生物','農業概論','園藝概論','植物識別'];
  const key = 'chenhao-academy-library-v1';
  const $ = id => document.getElementById(id);
  const valid = r => {
    if (!r || !subjects.includes(r.subject) || typeof r.title !== 'string' ||
        !r.title.trim() || typeof r.chapter !== 'string' || !r.chapter.trim() ||
        typeof r.url !== 'string') return false;
    try {
      const u = new URL(r.url);
      return u.protocol === 'https:' && (u.hostname === 'canva.link' ||
        (u.hostname === 'www.canva.com' && /^\/design\/[^/]+\/.*view\/?$/.test(u.pathname)));
    } catch { return false; }
  };
  const clean = r => ({subject:r.subject,chapter:r.chapter.trim(),title:r.title.trim(),url:r.url.trim()});
  let records = (window.ACADEMY_LIBRARY || []).filter(valid).map(clean);
  let selected = '全部', editing = -1;
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  const chapterNumber = s => Number((s.match(/\d+/) || [])[0] || 9999);
  function render() {
    $('tabs').replaceChildren();
    for (const s of ['全部', ...subjects]) {
      const b = el('button',s);
      b.type = 'button';
      b.setAttribute('aria-pressed',String(s === selected));
      b.onclick = () => { selected = s; render(); };
      $('tabs').append(b);
    }
    const terms = $('search').value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    const matches = records.map((r,i)=>({r,i})).filter(({r}) =>
      (selected === '全部' || selected === r.subject) &&
      terms.every(t => (r.subject+' '+r.chapter+' '+r.title).toLocaleLowerCase().includes(t)));
    $('count').textContent = '顯示 '+matches.length+' / '+records.length+' 份簡報';
    const out = $('results'); out.replaceChildren();
    if (!matches.length) { out.append(el('p','找不到符合條件的教材，請調整搜尋字詞。','muted')); return; }
    for (const s of subjects) {
      const group = matches.filter(x=>x.r.subject === s)
        .sort((a,b)=>chapterNumber(a.r.chapter)-chapterNumber(b.r.chapter) || a.r.chapter.localeCompare(b.r.chapter,'zh-Hant'));
      if (!group.length) continue;
      out.append(el('h2',s,'chapter'));
      const grid = el('div',undefined,'grid'); out.append(grid);
      for (const {r,i} of group) {
        const card = el('article',undefined,'card');
        card.setAttribute('data-book',s);
        card.append(el('span',r.chapter,'tag'),el('h3',r.title));
        const actions = el('div',undefined,'actions');
        const a = el('a','開啟公開檢視 ↗','open');
        a.href = r.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        actions.append(a);
        card.append(actions); grid.append(card);
      }
    }
  }
  $('search').addEventListener('input',render);
  $('clear').onclick=()=>{ $('search').value=''; render(); $('search').focus(); };
  render();
})();
