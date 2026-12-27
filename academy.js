const projectionButton=document.querySelector('#project');
function project(enabled){
  document.body.classList.toggle('projecting',enabled);
  projectionButton.setAttribute('aria-pressed',String(enabled));
  projectionButton.textContent=enabled?'退出投影':'投影模式';
  try{sessionStorage.setItem('academy-project',String(enabled))}catch{}
}
try{project(sessionStorage.getItem('academy-project')==='true')}catch{}
projectionButton.onclick=()=>project(!document.body.classList.contains('projecting'));
document.addEventListener('keydown',e=>{if(e.key==='Escape')project(false)});
