(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TrainingTeacherDashboard=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function metrics(rows){
    const correct=rows.filter(a=>a.correct===true).length;
    return {count:rows.length,correct,rate:rows.length?Math.round(100*correct/rows.length):null};
  }
  function time(a){const n=Date.parse(a.createdAt);return Number.isFinite(n)?n:0}
  function select(students,{query='',year='',topic=''}={},lookup=()=>null){
    const needle=query.trim().toLowerCase();
    return students.filter(s=>typeof s.email==='string'&&s.email.toLowerCase().includes(needle))
      .map(s=>{
        const attempts=(Array.isArray(s.attempts)?s.attempts:[])
          .filter(a=>a&&(!year||String(a.year)===String(year))&&(!topic||lookup(a)?.topic===topic))
          .slice().sort((a,b)=>time(b)-time(a));
        return {...s,attempts,stats:metrics(attempts),last:attempts.length?time(attempts[0]):0};
      }).filter(s=>s.attempts.length).sort((a,b)=>b.last-a.last||a.email.localeCompare(b.email));
  }
  function create({root,fetchStudents,lookup,questionLabel,onOpen,onClose,reauth}){
    const doc=root.ownerDocument;
    const make=(tag,text,cls)=>{
      const e=doc.createElement(tag);
      if(text!=null)e.textContent=text;
      if(cls)e.className=cls;
      return e;
    };
    const button=(text,fn)=>{const b=make('button',text);b.type='button';b.onclick=fn;return b};
    let generation=0,students=[],visible=false;
    const formatTime=n=>n?new Date(n).toLocaleString('zh-TW'):'—';
    const rate=m=>m.rate===null?'—':m.rate+'%';
    function close(){
      generation++;visible=false;students=[];root.replaceChildren();root.hidden=true;onClose?.();
    }
    async function open(){
      const current=++generation;
      visible=true;students=[];root.hidden=false;onOpen?.();
      root.replaceChildren();
      const head=make('div',null,'line teacher-head');
      const title=make('h1','教師學習紀錄');
      title.tabIndex=-1;
      head.append(title,button('返回訓練首頁',close));
      const content=make('div');
      const notice=make('p','正在讀取學生紀錄…','teacher-notice');
      notice.setAttribute('role','status');
      root.append(head,notice,content);title.focus();
      try{
        const data=await fetchStudents();
        if(!visible||current!==generation)return;
        if(!Array.isArray(data.students))throw Error('紀錄格式錯誤');
        students=data.students;
        notice.textContent='紀錄僅供已授權教師查看。';
        content.replaceChildren();
        const filters=make('div',null,'teacher-filters');
        const query=make('input');query.type='search';query.placeholder='輸入學生電子信箱';
        const year=make('select'),topic=make('select');
        function option(select,value,text){const o=make('option',text);o.value=value;select.append(o)}
        option(year,'','全部年度');
        for(let y=115;y>=101;y--)option(year,String(y),y+' 年');
        option(topic,'','全部主題');
        for(const t of ['果樹','蔬菜','花卉'])option(topic,t,t);
        for(const [label,control] of [['搜尋學生',query],['年度',year],['主題',topic]]){
          const l=make('label',label);l.append(control);filters.append(l);
        }
        const stats=make('div',null,'teacher-stats');
        const list=make('div',null,'teacher-list');
        const refresh=button('重新整理紀錄',open);
        content.append(filters,stats,refresh,list);
        function render(){
          const selected=select(students,{query:query.value,year:year.value,topic:topic.value},lookup);
          const total=metrics(selected.flatMap(s=>s.attempts));
          stats.replaceChildren();
          for(const [label,value] of [['學生',selected.length+' 人'],['作答',total.count+' 次'],['正確率',rate(total)]]){
            const card=make('article');card.append(make('small',label),make('h2',value));stats.append(card);
          }
          list.replaceChildren();
          if(!selected.length){list.append(make('p','沒有符合條件的學習紀錄。'));return}
          for(const s of selected){
            const detail=make('details');
            detail.append(make('summary',s.email+' · '+s.stats.count+' 次 · '+rate(s.stats)));
            detail.append(make('p','最近作答　'+formatTime(s.last)));
            for(const t of ['果樹','蔬菜','花卉']){
              const m=metrics(s.attempts.filter(a=>lookup(a)?.topic===t));
              detail.append(make('p',t+'　'+m.count+' 次，正確率 '+rate(m)));
            }
            const records=make('div',null,'teacher-attempts');
            let shown=0;
            const more=button('顯示更多',()=>append());
            function append(){
              const end=Math.min(shown+30,s.attempts.length);
              for(const a of s.attempts.slice(shown,end)){
                const q=lookup(a);
                records.append(make('p',formatTime(time(a))+' · '+(q?questionLabel(q):a.year+' 年 第 '+a.number+' 題')+' · '+(a.correct?'答對':'答錯')));
              }
              shown=end;more.hidden=shown>=s.attempts.length;
            }
            detail.append(records,more);
            detail.addEventListener('toggle',()=>{if(detail.open&&!shown)append()});
            list.append(detail);
          }
        }
        query.addEventListener('input',render);
        year.addEventListener('change',render);topic.addEventListener('change',render);render();
      }catch(e){
        if(!visible||current!==generation)return;
        notice.textContent=e.status===401?'登入已過期，請重新登入教師帳號。':'無法讀取教師紀錄，請稍後重試。';
        content.replaceChildren(button(e.status===401?'重新登入':'重試',e.status===401?reauth:open));
      }
    }
    return {open,close};
  }
  return {metrics,select,create};
});
