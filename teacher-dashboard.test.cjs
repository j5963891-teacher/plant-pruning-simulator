const {test}=require('node:test');
const assert=require('node:assert/strict');
const {metrics,select,create}=require('./teacher-dashboard.js');
const rows=[
  {email:'alpha@example.invalid',attempts:[{year:115,number:1,correct:true,createdAt:'2026-01-02T00:00:00Z'},{year:114,number:2,correct:false,createdAt:'2025-01-01T00:00:00Z'}]},
  {email:'beta@example.invalid',attempts:[{year:115,number:2,correct:false,createdAt:'2026-02-01T00:00:00Z'}]}
];
const lookup=a=>({topic:a.number===1?'果樹':'花卉'});
class Element{
  constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.listeners={};this.value='';this.hidden=false;this.textContent=''}
  append(...nodes){this.children.push(...nodes);if(this.tag==='select'&&this.children.length===nodes.length)this.value=nodes[0].value}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(k,v){this[k]=v}
  addEventListener(k,fn){this.listeners[k]=fn}
  focus(){}
  find(tag){return this.tag===tag?this:this.children.map(c=>c.find(tag)).find(Boolean)}
}
function root(){
  const doc={createElement:tag=>new Element(tag,doc)};
  return doc.createElement('section');
}
test('metrics and filters use only matching attempts without mutating records',()=>{
  assert.deepEqual(metrics([]),{count:0,correct:0,rate:null});
  assert.deepEqual(metrics(rows[0].attempts),{count:2,correct:1,rate:50});
  assert.equal(select(rows,{},lookup)[0].email,rows[1].email);
  const filtered=select(rows,{query:' ALPHA ',year:'115',topic:'果樹'},lookup);
  assert.equal(filtered.length,1);assert.equal(filtered[0].stats.rate,100);
  assert.equal(rows[0].attempts.length,2);
  assert.equal(select(rows,{year:'114',topic:'果樹'},lookup).length,0);
});
test('dashboard renders, filters, and clears records on close',async()=>{
  const panel=root();let closed=0;
  const view=create({root:panel,fetchStudents:async()=>({students:rows}),lookup,questionLabel:q=>q.topic,onClose:()=>closed++});
  await view.open();
  assert.equal(panel.hidden,false);
  const query=panel.find('input');query.value='beta';query.listeners.input();
  const list=panel.find('details');assert.equal(list.children[0].textContent.includes('beta'),true);
  list.open=true;list.listeners.toggle();
  view.close();assert.equal(panel.hidden,true);assert.equal(panel.children.length,0);assert.equal(closed,1);
});
test('late responses cannot restore a closed panel',async()=>{
  let resolve;const pending=new Promise(r=>resolve=r);const panel=root();
  const view=create({root:panel,fetchStudents:()=>pending,lookup,questionLabel:q=>q.topic});
  const opening=view.open();view.close();resolve({students:rows});await opening;
  assert.equal(panel.hidden,true);assert.equal(panel.children.length,0);
});
test('expired sessions offer reauthentication',async()=>{
  const panel=root();let reauthenticated=false;
  const view=create({root:panel,fetchStudents:async()=>{throw Object.assign(Error(),{status:401})},lookup,questionLabel:q=>q.topic,reauth:()=>reauthenticated=true});
  await view.open();const content=panel.children[2];content.children[0].onclick();
  assert.equal(reauthenticated,true);
});
