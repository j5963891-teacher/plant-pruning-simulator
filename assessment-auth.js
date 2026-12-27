(() => {
  'use strict';
  const base='https://knowledge-shooter.onrender.com/api/assessment-auth';
  const vaultKey='chenhao-assessment-vault-v1',legacyKey='chenhao-assessment-records-v1';
  let token='',scriptPromise,epoch=0;
  async function request(path,body,credential=token){
    const headers={};if(credential)headers.Authorization='Bearer '+credential;
    if(body!==undefined)headers['Content-Type']='application/json';
    const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
    if(!response.ok){const e=Error(response.status===503?'Google 登入尚未完成設定，教師紀錄維持鎖定。':response.status===403?'此 Google 帳號沒有查看權限。':response.status===401?'登入已失效，請重新登入。':'教師服務暫時無法使用。');e.status=response.status;throw e}
    return response.json();
  }
  function load(){
    if(window.google?.accounts?.id)return Promise.resolve();
    if(!scriptPromise)scriptPromise=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;
      s.onload=resolve;s.onerror=()=>{scriptPromise=null;reject(Error('無法載入 Google 登入。'))};document.head.append(s);
    });
    return scriptPromise;
  }
  async function save(records){
    if(!token)throw Error('請先登入。');
    const current=token,{vault}=await request('/vault',{action:'seal',records});
    if(!current||current!==token)throw Error('請重新登入。');
    localStorage.setItem(vaultKey,vault);
  }
  async function signIn(credential,current){
    await request('/session',{},credential);
    if(current!==epoch)throw Error('登入已取消。');
    token=credential;
    try{
      let records=[];
      const vault=localStorage.getItem(vaultKey);
      if(vault){const result=await request('/vault',{action:'open',vault});records=result.records}
      const legacy=localStorage.getItem(legacyKey);
      if(legacy){
        const old=JSON.parse(legacy);if(!Array.isArray(old))throw Error('舊紀錄格式異常，尚未移轉。');
        const ids=new Set(records.map(r=>r.id));for(const r of old)if(!ids.has(r.id)){records.push(r);ids.add(r.id)}
        await save(records);localStorage.removeItem(legacyKey);
      }
      return records;
    }catch(e){token='';throw e}
  }
  async function mount(onLogin,onError){
    const current=epoch;
    try{
      const {clientId}=await request('/config');await load();
      if(current!==epoch)return;
      google.accounts.id.initialize({client_id:clientId,auto_select:false,callback:async response=>{
        try{const records=await signIn(response.credential,current);if(current===epoch)onLogin(records)}catch(e){if(current===epoch){token='';onError(e.message)}}
      }});
      const box=document.getElementById('googleButton');box.replaceChildren();
      google.accounts.id.renderButton(box,{type:'standard',theme:'outline',size:'large',text:'signin_with'});
    }catch(e){if(current===epoch)onError(e.message||'無法連線至教師服務。')}
  }
  function logout(){epoch++;token='';window.google?.accounts?.id?.disableAutoSelect()}
  window.AssessmentAuth={mount,save,logout};
})();
