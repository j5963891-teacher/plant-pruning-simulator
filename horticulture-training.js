'use strict';
const $=id=>document.getElementById(id);
const key=q=>q.year+'-'+q.number;
const label=q=>q.year+' 年 '+(q.kind||'選擇題')+' 第 '+(q.originalNumber||q.number)+' 題';
const letters='ABCD';
const guestKey='academy.training.guest.v1';
let bank=[], index, user, token, historyRows=[], pending=[], saving=false, failed='', session=0, teacherView;
function el(tag,text,cls){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(cls)e.className=cls;
  return e;
}
function button(text,click,cls){
  const b=el('button',text,cls);
  b.onclick=click;
  return b;
}
async function api(path,data,auth=token){
  const headers=auth?{Authorization:'Bearer '+auth}:{};
  if(data)headers['Content-Type']='application/json';
  const r=await fetch('https://knowledge-shooter.onrender.com/api/training/'+path,{
    method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined,cache:'no-store',signal:AbortSignal.timeout(45000)
  });
  if(!r.ok){
    const error=Error(({401:'請重新登入',403:'沒有查看權限',409:'紀錄衝突',422:'答案尚未核定',503:'服務尚未就緒'})[r.status]||'服務錯誤 '+r.status);
    error.status=r.status;throw error;
  }
  return r.json();
}
function status(){
  $('who').textContent=user?.email||'訪客';
  $('teacher').hidden=user?.role!=='teacher';
  $('teacher-login').hidden=!!user;
  $('login').textContent=user?'登出':'學生登入';
  $('retry').hidden=!user||!failed;
  $('sync').textContent=user?(pending.length?pending.length+' 筆未同步　'+(failed||'傳送中…'):'雲端紀錄已載入，無待傳資料'):(failed||'訪客練習只存於此瀏覽器，不會併入登入帳號。');
}
async function flush(){
  if(!user||saving)return;
  const epoch=session;
  saving=true;
  failed='';
  status();
  try{
    while(pending.length){
      const {id,year,number,answer}=pending[0];
      const {attempt}=await api('attempts',{id,year,number,answer});
      if(epoch!==session)return;
      if(attempt?.id!==id||typeof attempt.correct!=='boolean')throw Error('伺服器尚未確認作答');
      Object.assign(pending.shift(),attempt);
      status();
    }
  }catch(e){if(epoch===session)failed=e.message}
  finally{if(epoch===session){saving=false;status();dashboard()}}
}
function record(q,answer){
  const row={year:q.year,number:q.number,answer,correct:q.answers.includes(answer)};
  historyRows.push(row);
  if(user){
    row.id=crypto.randomUUID();
    pending.push(row);
    if(!failed)flush();else status();
  }else{
    try{localStorage.setItem(guestKey,JSON.stringify(historyRows))}
    catch{failed='瀏覽器無法儲存，練習只保留到關閉頁面。';status()}
  }
}
function guest(){
  teacherView?.close();
  session++;
  user=token=null;
  pending=[];saving=false;failed='';
  historyRows=[];
  try{
    const rows=JSON.parse(localStorage.getItem(guestKey)||'[]');
    historyRows=rows.filter(r=>r&&index.has(key(r)));
  }catch{failed='無法讀取訪客紀錄。'}
  $('body').replaceChildren();
  status();dashboard();
}
window.addEventListener('beforeunload',e=>{if(pending.length){e.preventDefault();e.returnValue=true}});
function dialog(title){
  $('title').textContent=title;
  $('body').replaceChildren();
  $('modal').showModal();
  return $('body');
}
let gis;
async function login(renew=false,expectedRole=null){
  const body=dialog(expectedRole==='teacher'?'教師 Google 登入':'使用 Google 登入');
  const mount=el('div','正在連接登入服務…');
  body.append(mount,el('p','共用設備請於完成後登出。若 Google 顯示 invalid_client，請通知老師檢查網站授權來源。'));
  try{
    const {clientId}=await api('config',null,null);
    if(!clientId)throw Error('尚未設定登入服務');
    if(!window.google?.accounts?.id){
      gis??=new Promise((ok,no)=>{
        const script=el('script');
        script.onload=ok;script.onerror=()=>{gis=null;no(Error('無法載入 Google 登入'))};
        script.src='https://accounts.google.com/gsi/client';
        document.head.append(script);
      });
      await gis;
    }
    if(!mount.isConnected||!$('modal').open)return;
    google.accounts.id.initialize({client_id:clientId,callback:async({credential})=>{
      if(!mount.isConnected||!$('modal').open)return;
      mount.textContent='正在讀取學習紀錄…';
      try{
        const me=await api('me',null,credential);
        if(!mount.isConnected||!$('modal').open)return;
        if(!me.studentId||!Array.isArray(me.attempts))throw Error('登入回應格式錯誤');
        if(expectedRole==='teacher'&&me.role!=='teacher')throw Error('此帳號沒有教師後台權限，請使用設備組授權帳號');
        if(renew&&me.studentId!==user.studentId)throw Error('請使用原帳號同步');
        user=me;token=credential;failed='';
        const ids=new Set(me.attempts.map(a=>a.id));
        pending=pending.filter(a=>!ids.has(a.id));
        historyRows=me.attempts.concat(pending);
        $('modal').close();status();dashboard();flush();
        if(expectedRole==='teacher')teacherView.open();
      }catch(e){mount.textContent=e.message+'，請關閉後重試。'}
    }});
    mount.replaceChildren();
    google.accounts.id.renderButton(mount,{theme:'outline',size:'large',locale:'zh_TW'});
  }catch(e){mount.textContent=e.message}
}
function score(rows){
  return rows.length+' 次作答　'+(rows.length?Math.round(rows.filter(r=>r.correct).length*100/rows.length)+'% 正確':'尚無成績');
}
function latest(rows){return new Map(rows.map(a=>[key(a),a.correct]))}
function mistakes(rows){
  const map=latest(rows);
  return bank.filter(q=>map.get(key(q))===false);
}
teacherView=TrainingTeacherDashboard.create({
  root:$('teacher-panel'),
  fetchStudents:()=>api('teacher'),
  lookup:a=>index?.get(key(a)),
  questionLabel:label,
  onOpen:()=>{$('home').hidden=true;$('play').hidden=true},
  onClose:()=>{if(index)$('home').hidden=false},
  reauth:()=>login(true,'teacher')
});
$('teacher-login').onclick=()=>login(false,'teacher');
$('teacher').onclick=()=>{if(user?.role==='teacher')teacherView.open()};
$('modal').onclose=()=>$('body').replaceChildren();
$('login').onclick=()=>{
  if(!user)return login();
  if(!pending.length||confirm('尚有未同步紀錄，登出將捨棄這些紀錄。確定登出？')){
    window.google?.accounts.id.disableAutoSelect();guest();
  }
};
$('retry').onclick=()=>failed==='請重新登入'?login(true):flush();
const topics=['果樹','蔬菜','花卉'];
function pool(){return bank.filter(q=>(!+$('year').value||q.year===+$('year').value)&&(! $('kind').value||q.options.length===+$('kind').value))}
function dashboard(){
  const seen=latest(historyRows), done=bank.filter(q=>seen.has(key(q))).length;
  $('growth').textContent=['種子','萌芽','幼苗','開花','結果'][Math.floor(done*4/bank.length)]+'　'+Math.round(100*done/bank.length)+'%';
  $('bar').max=bank.length;$('bar').value=done;
  $('coverage').textContent='已練習 '+done+' / '+bank.length+' 題';
  $('numbers').textContent=score(historyRows);
  const wrong=mistakes(historyRows);
  $('review').textContent='重練錯題本 · '+wrong.length+' 題';
  $('review').disabled=!wrong.length;
  $('review').onclick=()=>start(wrong,wrong.length);
  const available=pool();
  $('available').textContent='符合條件 '+available.length+' 題';
  for(const b of $('quick').querySelectorAll('button'))b.disabled=+b.value>available.length;
  $('zones').replaceChildren();
  topics.forEach((topic,i)=>{
    const qs=pool().filter(q=>q.topic===topic);
    const card=el('article');
    card.style.setProperty('--tint',['#fff1ec','#edfae6','#fff0f7'][i]);
    const count=Math.min(qs.length,+$('limit').value);
    const b=button('開始練習 · '+count+' 題',()=>start(qs,count),'primary');
    b.disabled=!count;
    card.append(el('span',['🍎','🥕','🌸'][i],'icon'),el('h2',['果樹園區','蔬菜田區','花卉溫室'][i]),
      el('p','已練習 '+qs.filter(q=>seen.has(key(q))).length+' / '+qs.length+' 題'),b);
    $('zones').append(card);
  });
}
const notes={
 '115-1':'靠接時，砧木和接穗在癒合前各自保有根系。和實生繁殖相比，接穗能保留母株的品種特性。',
 '115-2':'把直立枝拉平，可緩和旺盛的頂端生長，讓枝條較有利於形成花芽。題目問的是拉枝目的。',
 '115-3':'嫁接時，下方提供根系的植株叫砧木，上方決定果實品種的枝條叫接穗。酸桔在本題扮演前者。',
 '115-19':'運銷量增加時，集貨與運輸等固定成本可由更多產品分攤，這是規模經濟的例子。',
 '115-20':'注意「一次澆夠」指讓介質均勻吸水，之後仍要排水，依乾濕程度決定下次澆水時間。',
 '115-31':'原卷修訂後，種植密度與適生氣候兩項敘述都列為正解。單選 B 或 C 都能得分。',
 '115-35':'睡蓮扎根於水底，葉片浮在水面。布袋蓮整株漂浮，屬於漂浮植物。',
 '115-36':'蕨類產生孢子的植株稱為孢子體。原葉體則是配子體，兩者分屬不同世代。',
 '115-37':'好光性指光照有利於種子發芽。彩葉草播種時要避免厚土遮光。'
};

function feedback(q,a){
  const correct=q.answers.includes(a);
  const box=el('aside',null,correct?'good':'bad');
  box.append(el('b',(correct?'答對了':'再試一次')+' · 你選了 '+a),
    el('p',(q.answers.length>1?'以下選項均給分':'正確答案')+'　'+q.answers.map(l=>l+' '+q.options[letters.indexOf(l)]).join(' ／ ')),
    el('small',q.source),el('div','原卷出處與註記 '+(q.explanation||'未提供')));
  if(notes[key(q)])box.insertBefore(el('p','觀念解析　'+notes[key(q)]),box.querySelector('small'));
  return box;
}
function start(source,count){
  const qs=source.slice();
  for(let i=qs.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [qs[i],qs[j]]=[qs[j],qs[i]];
  }
  qs.length=Math.min(count,qs.length);
  const exam=$('mode').selectedIndex===1, play=$('play'), answers=[];
  let pos=0;
  $('home').hidden=true;play.hidden=false;
  $('login').disabled=$('teacher').disabled=$('teacher-login').disabled=true;
  function leave(){
    play.hidden=true;play.replaceChildren();$('home').hidden=false;
    $('login').disabled=$('teacher').disabled=$('teacher-login').disabled=false;
    dashboard();window.scrollTo(0,0);
  }
  function finish(){
    if(exam)qs.forEach((q,i)=>record(q,answers[i]));
    const wrong=qs.filter((q,i)=>!q.answers.includes(answers[i]));
    play.replaceChildren(el('h1','答對 '+(qs.length-wrong.length)+' / '+qs.length+' 題'),button('返回訓練首頁',leave));
    if(wrong.length)play.append(button('重練本回錯題',()=>start(wrong,wrong.length),'primary'));
    qs.forEach((q,i)=>{
      const card=el('article');
      card.append(el('b',(i+1)+'. '+q.question),feedback(q,answers[i]));
      play.append(card);
    });
    play.focus();window.scrollTo(0,0);
  }
  function draw(){
    const q=qs[pos], card=el('article');
    play.replaceChildren(button('結束練習',()=>{if(!exam||confirm('未交卷的作答將不計分，確定離開？'))leave()}),card);
    card.append(el('small',q.topic+' · '+label(q)+'　｜　'+(pos+1)+' / '+qs.length),el('h2',q.question));
    const next=button(pos+1===qs.length?(exam?'交卷':'查看成績'):'下一題',()=>{if(++pos===qs.length)finish();else draw()},'primary');
    next.disabled=!answers[pos];
    const choices=q.options.map((opt,i)=>button(letters[i]+'　'+opt,()=>{
      answers[pos]=letters[i];next.disabled=false;
      if(exam)choices.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
      else{
        record(q,answers[pos]);
        choices.forEach((b,j)=>{
          b.disabled=true;
          if(q.answers.includes(letters[j]))b.classList.add('good');else if(i===j)b.classList.add('bad');
        });
        card.append(feedback(q,answers[pos]));
        next.focus({preventScroll:true});
      }
    },'choice'));
    if(exam)choices.forEach((b,j)=>b.setAttribute('aria-pressed',answers[pos]===letters[j]));
    card.append(...choices);
    if(exam&&pos)play.append(button('上一題',()=>{pos--;draw()}));
    play.append(next);play.focus();window.scrollTo(0,0);
  }
  draw();
}
async function init(){
  try{
    const r=await fetch('training-bank.json?v=7');
    if(!r.ok)throw Error();
    bank=await r.json();
  }catch{bank=(await api('questions')).questions}
  if(!bank.length)throw Error();
  index=new Map(bank.map(q=>[key(q),q]));
  $('year').add(new Option('全部年度','0'));
  for(const y of new Set(bank.map(q=>q.year)))$('year').add(new Option(y+' 年',y));
  for(const n of [10,20,30,40,50]){
    $('limit').add(new Option(n+' 題',n));
    const b=button(n+' 題',()=>start(pool(),n));b.value=n;$('quick').append(b);
  }
  $('year').onchange=()=>{
    const year=+$('year').value;
    const tf=bank.some(q=>(!year||q.year===year)&&q.options.length===2);
    $('kind').options[2].disabled=!tf;
    if(!tf)$('kind').value='';
    dashboard();
  };
  $('kind').onchange=$('limit').onchange=dashboard;
  $('scope').textContent='101–115 年合輯，共 '+bank.length+' 題。101、102 年僅收單選。103、104 年另含是非題，○ 選 A，× 選 B。歷屆試題依當年解答計分，統計及用藥資訊僅供試題複習。';
  guest();$('home').hidden=false;
}
init().catch(()=>{$('sync').textContent='題庫暫時無法載入，請重新整理。';$('login').disabled=true});
