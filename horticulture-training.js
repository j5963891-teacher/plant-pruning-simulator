(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const groups={
    '栽培管理':['栽培介質','介質','光照','澆水'],
    '繁殖與修剪':['繁殖','修剪','修剪工具','授粉'],
    '植物生理':['激素','激勃素','離層酸','乙烯','細胞分裂素','花粉素'],
    '花卉管理':['花卉管理']
  };
  const notes={
    '栽培介質':'介質需要兼顧空氣與水分，讓根部能呼吸並吸水。',
    '介質':'排水不良會降低根域氧氣供應，增加傷根風險。',
    '光照':'光照環境改變時，逐步調整有助於減少葉片受傷。',
    '澆水':'澆水應依介質乾濕、排水和植株需求判斷。',
    '繁殖':'扦插利用植物器官再生，嫁接則結合接穗與砧木。',
    '修剪':'移除頂芽可能減弱頂端優勢，使部分側芽較易萌發。',
    '修剪工具':'清潔消毒工具可降低病原隨操作傳播的風險。',
    '授粉':'授粉是花粉到達柱頭的過程，後續才可能受精。',
    '激素':'植物激素參與生長調節，生長素與頂端優勢有關。',
    '激勃素':'激勃素常促進莖與節間伸長，反應依植物與環境而異。',
    '離層酸':'缺水時離層酸訊號常促進氣孔關閉，減少水分散失。',
    '乙烯':'乙烯參與部分果實成熟，也與老化等反應有關。',
    '細胞分裂素':'細胞分裂素參與細胞分裂與芽生長，作用受激素比例影響。',
    '花粉素':'蕓苔素內酯屬於油菜素類固醇，參與細胞伸長等生理調節。',
    '花卉管理':'切花保鮮重視清潔水質、適當溫度及持續供水。'
  };
  const bank=window.ASSESSMENT_BANK['園藝概論'];
  const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
  for(const name of ['全部主題',...Object.keys(groups)]){
    const o=node('option',name);o.value=name;$('topic').append(o);
  }
  const historyKey='chenhao-horticulture-practice-v1';
  function history(){
    try{const h=JSON.parse(localStorage.getItem(historyKey));if(h&&Number.isInteger(h.rounds))return h}catch{}
    return {rounds:0,best:0};
  }
  function showHistory(){const h=history();$('history').textContent='此瀏覽器已完成 '+h.rounds+' 輪'+(h.rounds?'，最高 '+h.best+' 分。':'。')}
  let questions=[],answers=[],index=0,mode='study';
  function make(pair,variant){
    const [q,opts,key]=pair[variant],choices=shuffle(opts.split('|').map((text,i)=>({text,correct:i===key})));
    return {topic:pair[0],q,choices};
  }
  function start(){
    const group=$('topic').value,eligible=bank.filter(p=>group==='全部主題'||groups[group].includes(p[0]));
    const variants=shuffle(eligible).map(p=>({p,v:Math.random()<.5?1:2}));
    const first=variants.map(({p,v})=>make(p,v));
    const limit=Number($('length').value);
    const second=shuffle(variants).map(({p,v})=>make(p,3-v));
    mode=$('mode').value;begin([...first,...second].slice(0,limit));
  }
  function begin(list){
    questions=list;answers=[];index=0;$('setup').hidden=true;$('result').hidden=true;$('training').hidden=false;render();
  }
  function render(){
    const q=questions[index];$('position').textContent='第 '+(index+1)+' / '+questions.length+' 題';
    $('points').textContent=mode==='study'?'答對 '+answers.filter(a=>a.correct).length+' 題':'模擬測驗';
    $('progress').max=questions.length;$('progress').value=index;
    $('label').textContent=q.topic;$('question').textContent=q.q;$('feedback').textContent='';
    $('choices').replaceChildren();$('next').disabled=true;$('next').textContent=index===questions.length-1?'查看成果 →':'下一題 →';
    q.choices.forEach((c,i)=>{
      const b=node('button',String.fromCharCode(65+i)+'. '+c.text);b.type='button';
      b.onclick=()=>choose(i);$('choices').append(b);
    });
  }
  function choose(i){
    if(answers[index])return;
    const q=questions[index],correct=q.choices[i].correct;
    answers[index]={choice:i,correct};$('next').disabled=false;
    Array.from($('choices').children).forEach((b,j)=>{
      b.disabled=true;if(mode==='study'&&q.choices[j].correct)b.classList.add('correct');
      if(mode==='study'&&j===i&&!correct)b.classList.add('wrong');
    });
    $('feedback').textContent=mode==='study'?(correct?'答對了。':'答錯了。')+' '+(notes[q.topic]||'正解是「'+q.choices.find(c=>c.correct).text+'」。'):'已選答，交卷後查看解析。';
  }
  function finish(){
    $('training').hidden=true;$('result').hidden=false;
    const n=answers.filter(a=>a.correct).length,score=Math.round(n*100/questions.length);
    $('score').textContent=n+' / '+questions.length+' 題答對，'+score+' 分';
    $('breakdown').textContent='錯題 '+(questions.length-n)+' 題，可重練錯題或重新設定。';
    $('retry').hidden=n===questions.length;$('review').replaceChildren();
    questions.forEach((q,i)=>{
      const item=node('div','');item.className='review-item';
      item.append(node('strong',(i+1)+'. '+q.q),node('p',(answers[i].correct?'答對':'答錯')+'・你的答案 '+q.choices[answers[i].choice].text),
        node('p','正解 '+q.choices.find(c=>c.correct).text),node('p',notes[q.topic]||q.topic+'相關概念'));
      $('review').append(item);
    });
    try{const h=history();localStorage.setItem(historyKey,JSON.stringify({rounds:h.rounds+1,best:Math.max(h.best,score)}))}catch{}
    showHistory();
  }
  $('start').onclick=start;
  $('next').onclick=()=>{if(!answers[index])return;if(index===questions.length-1)finish();else{index++;render()}};
  function reset(){$('training').hidden=true;$('result').hidden=true;$('setup').hidden=false;showHistory()}
  $('exit').onclick=reset;$('restart').onclick=reset;
  $('retry').onclick=()=>{const missed=questions.filter((q,i)=>!answers[i].correct);if(missed.length){mode='study';begin(shuffle(missed))}};
  showHistory();
})();
