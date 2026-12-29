(() => {
  'use strict';
  const $=id=>document.getElementById(id), key='chenhao-practice-v1';
  function valid(r){
    if(!r || !['互動遊戲','複習平台'].includes(r.type) || typeof r.title!=='string' ||
       !r.title.trim() || typeof r.description!=='string' || !r.description.trim()) return false;
    try {return new URL(r.url).protocol==='https:'} catch {return false}
  }
  let rows=(window.ACADEMY_PRACTICE||[]).filter(valid), editing=-1;
  try {const saved=JSON.parse(localStorage.getItem(key)); if(Array.isArray(saved)&&saved.every(valid)) rows=saved} catch {}
  const arena=window.ACADEMY_PRACTICE?.find(r=>r.url.endsWith('/arena'));
  try {
    if(arena && !localStorage.getItem('academy-arena-added')){
      if(!rows.some(r=>r.url===arena.url)) rows.unshift(arena);
      localStorage.setItem(key,JSON.stringify(rows));
      localStorage.setItem('academy-arena-added','1');
    }
  } catch {}
  const raid=window.ACADEMY_PRACTICE?.find(r=>r.url.endsWith('/raid'));
  try {
    if(raid && !localStorage.getItem('academy-raid-added')){
      if(!rows.some(r=>r.url===raid.url)) rows.unshift(raid);
      localStorage.setItem(key,JSON.stringify(rows));
      localStorage.setItem('academy-raid-added','1');
    }
  } catch {}
  const gardenCert=window.ACADEMY_PRACTICE?.find(r=>r.url==='https://techcerti.bookmarks.tw/exams/garden');
  try {
    if(gardenCert && !localStorage.getItem('academy-garden-cert-added')){
      if(!rows.some(r=>r.url===gardenCert.url)) rows.push(gardenCert);
      localStorage.setItem(key,JSON.stringify(rows));
      localStorage.setItem('academy-garden-cert-added','1');
    }
  } catch {}
  const horticulture=window.ACADEMY_PRACTICE?.find(r=>r.url==='https://j5963891-teacher.github.io/plant-pruning-simulator/horticulture-training.html');
  try {
    const prior=horticulture && rows.find(r=>r.url===horticulture.url && r.title==='園藝學科複習平台');
    if(prior){prior.title=horticulture.title;localStorage.setItem(key,JSON.stringify(rows))}
    if(horticulture && !localStorage.getItem('academy-horticulture-added')){
      if(!rows.some(r=>r.url===horticulture.url)) rows.unshift(horticulture);
      localStorage.setItem(key,JSON.stringify(rows));
      localStorage.setItem('academy-horticulture-added','1');
    }
  } catch {}
  function save(){try{localStorage.setItem(key,JSON.stringify(rows));return true}catch{$('notice').textContent='無法儲存，請匯出清單。';return false}}
  function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
  function reset(){editing=-1;$('form').reset();$('save').textContent='新增項目';$('cancel').hidden=true}
  function render(){
    const q=$('search').value.trim().toLowerCase(), f=$('filter').value;
    const list=rows.map((r,i)=>({r,i})).filter(({r})=>(f==='全部'||r.type===f)&&(r.title+' '+r.type+' '+r.description).toLowerCase().includes(q));
    $('count').textContent='顯示 '+list.length+' / '+rows.length+' 個項目';
    const out=$('cards');out.replaceChildren();
    if(!list.length)out.append(el('p','找不到符合條件的項目。','muted'));
    for(const {r,i} of list){
      const c=el('article',undefined,'card');const game=new URL(r.url);
      if(game.hostname==='knowledge-shooter.onrender.com') c.setAttribute('data-game',game.pathname);
      c.append(el('span',r.type,'tag'),el('h2',r.title),el('p',r.description));
      const a=el('a',r.type==='互動遊戲'?'進入挑戰 ↗':'開始複習 ↗','launch');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';c.append(a);
      if($('manage').open){
        const bar=el('div',undefined,'actions'), edit=el('button','編輯'), del=el('button','移除');
        edit.onclick=()=>{editing=i;$('name').value=r.title;$('type').value=r.type;$('desc').value=r.description;$('url').value=r.url;$('save').textContent='儲存修改';$('cancel').hidden=false;$('manage').scrollIntoView()};
        del.onclick=()=>{if(confirm('確定移除「'+r.title+'」？')){rows.splice(i,1);reset();save();render()}};
        bar.append(edit,del);c.append(bar);
      }out.append(c);
    }
  }
  $('search').oninput=render;$('filter').onchange=render;$('manage').ontoggle=render;$('cancel').onclick=reset;
  $('form').onsubmit=e=>{
    e.preventDefault();
    const r={title:$('name').value.trim(),type:$('type').value,description:$('desc').value.trim(),url:$('url').value.trim()};
    if(!valid(r)){$('notice').textContent='請填寫完整資料與 HTTPS 網址。';return}
    if(editing<0)rows.push(r);else rows[editing]=r;
    const ok=save();reset();$('search').value='';$('filter').value='全部';render();if(ok)$('notice').textContent='已儲存項目。';
  };
  $('export').onclick=()=>{
    const u=URL.createObjectURL(new Blob(['window.ACADEMY_PRACTICE = '+JSON.stringify(rows,null,2)+';\n'],{type:'text/javascript'}));
    const a=el('a');a.href=u;a.download='practice-data.js';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
    $('notice').textContent='已匯出修煉清單。';
  };
  render();
})();
