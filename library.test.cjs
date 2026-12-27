const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
function setup(){
  class Element {
    constructor(tag='div'){this.tag=tag;this.children=[];this.value='';this.open=false;this.events={};}
    append(...n){this.children.push(...n)}
    replaceChildren(...n){this.children=n}
    setAttribute(k,v){this[k]=v}
    addEventListener(k,f){this.events[k]=f}
    focus(){} scrollIntoView(){} reset(){}
  }
  const nodes={}, storage={};
  const document={getElementById:id=>nodes[id]??=new Element(),createElement:t=>new Element(t)};
  const context={document,window:{},URL,localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v},confirm:()=>true};
  vm.createContext(context);
  for(const f of ['library-data.js','library.js']) vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),context);
  for (const id of ['subject','chapter','title','url','editor','notice']) document.getElementById(id);
  return {nodes,storage,context};
}
test('catalog has nine public links across three subjects',()=>{
  const {nodes,context}=setup();
  assert.equal(context.window.ACADEMY_LIBRARY.length,9);
  assert.ok(context.window.ACADEMY_LIBRARY.every(r=>r.url.startsWith('https://canva.link/')));
  assert.match(nodes.count.textContent,/9 \/ 9/);
  assert.equal(nodes.tabs.children.length,4);
});
test('search, add and reject editing URLs',()=>{
  const {nodes,storage}=setup();
  nodes.search.value='園藝'; nodes.search.events.input();
  assert.match(nodes.count.textContent,/2 \/ 9/);
  nodes.subject.value='生物';nodes.chapter.value='第 1 章';nodes.title.value='細胞';
  nodes.url.value='https://www.canva.com/design/ABC/DEF/edit';
  nodes.editor.onsubmit({preventDefault(){}});
  assert.match(nodes.notice.textContent,/請填寫/);
  nodes.url.value='https://canva.link/example123';
  nodes.editor.onsubmit({preventDefault(){}});
  assert.match(nodes.count.textContent,/3 \/ 10/);
  assert.equal(JSON.parse(storage['chenhao-academy-library-v1']).length,10);
});
