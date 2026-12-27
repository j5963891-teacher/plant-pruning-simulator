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
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.every(valid)) records = saved.map(clean);
  } catch {}
  let selected = '全部', editing = -1;
  function persist() {
    try { localStorage.setItem(key, JSON.stringify(records)); }
    catch { $('notice').textContent = '瀏覽器無法儲存，請立即匯出資料。'; return false; }
    return true;
  }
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
        if ($('manager').open) {
          const edit = el('button','編輯');
          edit.onclick = () => {
            editing=i; $('subject').value=r.subject; $('chapter').value=r.chapter;
            $('title').value=r.title; $('url').value=r.url;
            $('save').textContent='儲存修改'; $('cancel').hidden=false;
            $('manager').open=true; $('manager').scrollIntoView({behavior:'smooth'});
          };
          const del = el('button','移除','danger');
          del.onclick = () => {
            if (!confirm('確定從教材庫移除「'+r.title+'」？')) return;
            records.splice(i,1); reset(); persist(); render(); $('notice').textContent='已移除教材。';
          };
          actions.append(edit,del);
        }
        card.append(actions); grid.append(card);
      }
    }
  }
  function reset() {
    editing=-1; $('editor').reset(); $('save').textContent='新增教材'; $('cancel').hidden=true;
  }
  $('search').addEventListener('input',render);
  $('clear').onclick=()=>{ $('search').value=''; render(); $('search').focus(); };
  $('manager').addEventListener('toggle',render);
  $('cancel').onclick=reset;
  $('editor').onsubmit=e=>{
    e.preventDefault();
    const r = {subject:$('subject').value,chapter:$('chapter').value.trim(),
      title:$('title').value.trim(),url:$('url').value.trim()};
    if (!valid(r)) { $('notice').textContent='請填寫名稱、章節及 Canva 公開檢視網址（canva.link 或 Canva /view）。'; return; }
    if (editing < 0 && records.some(x=>x.url===r.url)) { $('notice').textContent='此連結已存在。'; return; }
    const wasEditing=editing>=0;
    if (wasEditing) records[editing]=r; else records.push(r);
    const saved=persist(); reset(); selected=r.subject; $('search').value=''; render();
    if (saved) $('notice').textContent=wasEditing?'已儲存修改。':'已新增教材。';
  };
  function download(name,body,type) {
    const url=URL.createObjectURL(new Blob([body],{type}));
    const a=el('a'); a.href=url; a.download=name; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('export').onclick=()=>{
    download('library-data.js','window.ACADEMY_LIBRARY = '+JSON.stringify(records,null,2)+';\n','text/javascript');
    $('notice').textContent='已匯出 library-data.js，可用於網站部署。';
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const f=$('file').files[0]; if (!f) return;
    try {
      let t=(await f.text()).trim();
      if (t.startsWith('window.ACADEMY_LIBRARY')) t=t.slice(t.indexOf('=')+1).trim().replace(/;$/,'');
      const data=JSON.parse(t);
      if (!Array.isArray(data) || !data.every(valid)) throw Error('invalid');
      if (confirm('匯入會取代目前此瀏覽器的教材清單，是否繼續？')) {
        records=data.map(clean); reset(); persist(); render(); $('notice').textContent='已匯入教材。';
      }
    } catch { $('notice').textContent='匯入失敗，請使用有效的教材資料檔。'; }
    finally { $('file').value=''; }
  };
  render();
})();
