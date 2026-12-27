const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class Element{
  constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.listeners={};this.value='';this.hidden=false;this.isConnected=true;this.textContent='';this.style={setProperty(){}};this.options=this.children}
  append(...nodes){this.children.push(...nodes);if(this.tag==='select'&&this.children.length===nodes.length)this.value=String(nodes[0]?.value??'')}
  add(node){this.append(node)}
  replaceChildren(...nodes){this.children=nodes}
  querySelectorAll(tag){return this.children.filter(n=>n.tag===tag)}
  setAttribute(k,v){this[k]=v}
  addEventListener(k,f){this.listeners[k]=f}
  focus(){}
  showModal(){this.open=true}
  close(){this.open=false;this.onclose?.()}
}
function fixture(){
  const elements=new Map();
  const doc={createElement:t=>new Element(t,doc),getElementById:id=>{
    if(!elements.has(id)){
      const e=new Element(['year','kind','limit','mode'].includes(id)?'select':id,doc);
      e.hidden=['teacher-panel','teacher','home','play'].includes(id);elements.set(id,e);
    }
    return elements.get(id);
  }};
  doc.getElementById('kind').options=[{},{},{}];
  let callback,identity='student',requests=[];
  const google={accounts:{id:{initialize:o=>callback=o.callback,renderButton(){},disableAutoSelect(){}}}};
  const bank=[{year:115,number:1,topic:'果樹',options:['a','b','c','d'],answers:['A']}];
  const fetch=async(url,opts={})=>{
    requests.push({url,opts});
    if(url.startsWith('training-bank'))return {ok:true,json:async()=>bank};
    const route=url.split('/').at(-1);
    const data=route==='config'?{clientId:'test'}:route==='me'?
      {role:identity,email:identity+'@example.invalid',studentId:identity,attempts:[]}:{students:[]};
    return {ok:true,json:async()=>data};
  };
  const context=vm.createContext({document:doc,window:{google,addEventListener(){}},google,fetch,
    localStorage:{getItem:()=>null,setItem(){}},AbortSignal,crypto:require('node:crypto'),
    Option:function(text,value){return {text,value:String(value)}},console});
  for(const file of ['teacher-dashboard.js','horticulture-training.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context,{filename:file});
  return {el:id=>doc.getElementById(id),requests,setIdentity:v=>identity=v,signIn:()=>callback({credential:'test-token'})};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('teacher entry rejects student and opens only after server-confirmed teacher role',async()=>{
  const f=fixture();await tick();
  f.el('teacher-login').onclick();await tick();await f.signIn();
  assert.equal(f.el('teacher-panel').hidden,true);
  assert.equal(f.requests.some(r=>r.url.endsWith('/teacher')),false);
  f.el('modal').close();f.setIdentity('teacher');
  f.el('teacher-login').onclick();await tick();await f.signIn();await tick();
  assert.equal(f.el('teacher-panel').hidden,false);
  assert.equal(f.el('home').hidden,true);
  assert.equal(f.requests.some(r=>r.url.endsWith('/teacher')&&r.opts.headers.Authorization==='Bearer test-token'),true);
  f.el('login').onclick();
  assert.equal(f.el('teacher-panel').hidden,true);
  assert.equal(f.el('teacher-panel').children.length,0);
});
