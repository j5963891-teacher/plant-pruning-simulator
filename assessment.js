(() => {
  'use strict';
  const $=id=>document.getElementById(id), bank=window.ASSESSMENT_BANK;
  const subjects=Object.keys(bank);
  let records=[], active=null, last=null, authenticated=false, generation=0;
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
  const status=s=>{$('status').textContent=s};
  function options(node,items){node.replaceChildren();for(const [value,label] of items){const o=el('option',label);o.value=value;node.append(o)}}
  options($('subject'),subjects.map(s=>[s,s]));
  function valid(r){
    return !!r && r.version===1 && typeof r.id==='string' && r.id.length<=80 &&
      typeof r.classCode==='string' && /^[\p{L}\p{N}_-]{1,24}$/u.test(r.classCode) &&
      Number.isInteger(r.seat) && r.seat>=1 && r.seat<=99 && subjects.includes(r.subject) &&
      typeof r.unit==='string' && r.unit.trim().length>0 && r.unit.length<=40 &&
      ['pre','post'].includes(r.phase) && Number.isFinite(Date.parse(r.date)) &&
      Number.isInteger(r.score) && r.score>=0 && r.score<=100 &&
      [4,15].includes(r.total??4) && Array.isArray(r.missed) &&
      r.missed.every(t=>typeof t==='string' && t.length<=40) && r.missed.length<=(r.total??4);
  }
  async function merge(list){
    if(!authenticated)throw Error('請先登入。');
    if(!Array.isArray(list)||!list.every(valid))throw Error('invalid');
    const next=records.slice(),ids=new Set(next.map(r=>r.id));let n=0;
    for(const r of list)if(!ids.has(r.id)){next.push(r);ids.add(r.id);n++}
    await AssessmentAuth.save(next);if(!authenticated)throw Error('請重新登入。');
    records=next;renderTeacher();return {n};
  }
  function encode(r){
    const bytes=new TextEncoder().encode(JSON.stringify(r));
    return 'CHEN1.'+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
  }
  function decode(s){
    if(!s.startsWith('CHEN1.')||s.length>20000)throw Error('invalid');
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.slice(6)),c=>c.charCodeAt(0))));
  }
  function download(name,data,type){
    const u=URL.createObjectURL(new Blob([data],{type})),a=el('a');
    a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  }
  function mode(teacher){
    generation++;authenticated=false;records=[];AssessmentAuth.logout();
    $('teacherData').hidden=true;$('teacherLogin').hidden=false;
    $('rows').replaceChildren();$('summary').textContent='';$('importCode').value='';
    $('googleButton').replaceChildren();$('loginMessage').textContent='';
    $('student').hidden=teacher;$('teacher').hidden=!teacher;
    $('studentMode').setAttribute('aria-pressed',String(!teacher));
    $('teacherMode').setAttribute('aria-pressed',String(teacher));
    status('');if(teacher){
      const current=generation;
      AssessmentAuth.mount(saved=>{
        if(current!==generation)return;
        records=saved.filter(valid);authenticated=true;$('teacherLogin').hidden=true;$('teacherData').hidden=false;renderTeacher();
      },message=>{if(current===generation)$('loginMessage').textContent=message});
    }
  }
  $('studentMode').onclick=()=>mode(false);$('teacherMode').onclick=()=>mode(true);
  $('logout').onclick=()=>mode(true);
  $('start').onclick=()=>{
    const classCode=$('classCode').value.trim(),seat=Number($('seat').value),unit=$('unit').value.trim();
    if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(classCode)||!Number.isInteger(seat)||seat<1||seat>99||!unit){
      status('請填寫班級代碼、1 至 99 的座號及單元代碼。');return;
    }
    active={classCode,seat,unit,subject:$('subject').value,phase:$('phase').value};
    const phase=active.phase==='pre'?1:2, qbox=$('questions');qbox.replaceChildren();
    bank[active.subject].forEach((pair,i)=>{
      const [q,choices]=pair[phase],fs=el('fieldset'),legend=el('legend',(i+1)+'. '+q);
      fs.append(legend);
      choices.split('|').forEach((choice,j)=>{
        const label=el('label'),radio=el('input');label.className='choice';
        radio.type='radio';radio.name='q'+i;radio.value=String(j);radio.required=true;
        label.append(radio,document.createTextNode(choice));fs.append(label);
      });qbox.append(fs);
    });
    $('setup').hidden=true;$('result').hidden=true;$('quiz').hidden=false;status('請完成所有題目。');
  };
  $('quiz').onsubmit=e=>{
    e.preventDefault();if(!active)return;
    const phase=active.phase==='pre'?1:2,missed=[],review=[];let correct=0;
    for(const [i,pair] of bank[active.subject].entries()){
      const chosen=$('quiz').querySelector('input[name="q'+i+'"]:checked');
      if(!chosen){status('請完成所有題目。');return}
      const [,choices,answer]=pair[phase],ok=Number(chosen.value)===answer;
      if(ok)correct++;else missed.push(pair[0]);
      review.push((i+1)+'. '+pair[0]+'　'+(ok?'答對':'答錯，正解為 '+choices.split('|')[answer]));
    }
    const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    const total=bank[active.subject].length;
    last={version:1,id,...active,date:new Date().toISOString(),total,score:Math.round(correct*100/total),missed};
    $('score').textContent=(active.phase==='pre'?'前測':'後測')+'結果　'+correct+'/'+total+' 題，'+last.score+' 分';
    $('review').replaceChildren(...review.map(t=>el('p',t)));
    $('resultCode').value=encode(last);$('quiz').hidden=true;$('result').hidden=false;
    status('請將紀錄碼或下載檔案交給老師。');active=null;
  };
  $('again').onclick=()=>{$('result').hidden=true;$('setup').hidden=false;status('')};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('resultCode').value);status('紀錄碼已複製。')}
    catch{$('resultCode').focus();$('resultCode').select();status('請手動複製已選取的紀錄碼。')}
  };
  $('download').onclick=()=>{if(last)download('assessment-'+last.classCode+'-'+last.seat+'-'+last.phase+'.json',JSON.stringify(last,null,2),'application/json')};
  $('import').onclick=async()=>{
    try{const r=decode($('importCode').value.trim());const {n}=await merge([r]);$('importCode').value='';status(n?'已匯入 1 筆紀錄。':'此紀錄已存在。')}
    catch(e){status(e.message==='invalid'?'紀錄碼格式錯誤。':e.message||'匯入失敗。')}
  };
  $('choose').onclick=()=>$('files').click();
  $('files').onchange=async()=>{
    let n=0,failed=0;
    for(const f of $('files').files)try{
      if(f.size>1000000)throw Error('size');
      const data=JSON.parse(await f.text()),result=await merge(Array.isArray(data)?data:[data]);n+=result.n;
    }catch{failed++}
    $('files').value='';status('已匯入 '+n+' 筆，無法讀取 '+failed+' 個檔案。');
  };
  function comparisons(){
    const groups=new Map();
    for(const r of records){
      const k=JSON.stringify([r.classCode,r.seat,r.subject,r.unit]);
      if(!groups.has(k))groups.set(k,{classCode:r.classCode,seat:r.seat,subject:r.subject,unit:r.unit});
      const g=groups.get(k),old=g[r.phase];
      if(!old||Date.parse(r.date)>=Date.parse(old.date))g[r.phase]=r;
    }
    return Array.from(groups.values()).map(g=>{
      const pre=g.pre?.score??null;
      const post=g.post&&(!g.pre||Date.parse(g.post.date)>=Date.parse(g.pre.date))?g.post.score:null;
      const missed=post!==null?(g.post.missed.join('、')||'無'):'—';
      const comparable=pre!==null&&post!==null&&(g.pre.total??4)===(g.post.total??4);
      return {...g,pre,post,missed,delta:comparable?post-pre:null};
    }).sort((a,b)=>a.classCode.localeCompare(b.classCode,'zh-Hant')||a.seat-b.seat||a.subject.localeCompare(b.subject,'zh-Hant')||a.unit.localeCompare(b.unit,'zh-Hant'));
  }
  function renderTeacher(){
    const oldClass=$('filterClass').value,oldSub=$('filterSubject').value;
    const classes=[...new Set(records.map(r=>r.classCode))].sort();
    options($('filterClass'),[['','全部班級'],...classes.map(c=>[c,c])]);
    options($('filterSubject'),[['','全部學科'],...subjects.map(s=>[s,s])]);
    if(classes.includes(oldClass))$('filterClass').value=oldClass;
    if(subjects.includes(oldSub))$('filterSubject').value=oldSub;
    drawRows();
  }
  function filtered(){return comparisons().filter(g=>(!$('filterClass').value||g.classCode===$('filterClass').value)&&(!$('filterSubject').value||g.subject===$('filterSubject').value))}
  const show=n=>n===null?'未完成':n+' 分';
  function drawRows(){
    const list=filtered(),pairs=list.filter(g=>g.delta!==null),body=$('rows');body.replaceChildren();
    const avg=pairs.length?(pairs.reduce((n,g)=>n+g.delta,0)/pairs.length).toFixed(1):'—';
    $('summary').textContent='共 '+list.length+' 組紀錄，完成前後測 '+pairs.length+' 組，平均進步 '+avg+' 百分點。';
    for(const g of list){
      const tr=el('tr');
      for(const v of [g.classCode,g.seat,g.subject,g.unit,show(g.pre),show(g.post),g.delta===null?'—':(g.delta>0?'+':'')+g.delta,g.missed])tr.append(el('td',String(v)));
      body.append(tr);
    }
  }
  $('filterClass').onchange=drawRows;$('filterSubject').onchange=drawRows;
  $('csv').onclick=()=>{
    const rows=[['班級','座號','學科','單元','前測','後測','進步百分點','後測待加強'],...filtered().map(g=>[g.classCode,g.seat,g.subject,g.unit,g.pre??'',g.post??'',g.delta??'',g.missed])];
    const cell=v=>{let s=String(v);if(/^[=+@\t\r\n-]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
    download('學科前後測比較.csv','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
  };
  $('backup').onclick=()=>download('學科前後測紀錄.json',JSON.stringify(records,null,2),'application/json');
})();
