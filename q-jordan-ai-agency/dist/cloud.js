'use strict';
// Supabase Auth credentials remain in memory. The public browser key is NOT a service-role key.
let cloudSession=null, cloudRevision=null, cloudMode='local',cloudDirty=false,cloudSaving=false,cloudBlocked=false,cloudMessage='',cloudLocal=null,cloudEpoch=0;
const qjaConfig=window.QJA_CONFIG;
async function qjaRequest(path,body,token=null){
 if(!qjaConfig?.url || !qjaConfig?.key) throw new Error('Development preview only: Supabase configuration has not been supplied.');
 const headers={'apikey':qjaConfig.key,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const response=await fetch(qjaConfig.url+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store'});
 const json=await response.json().catch(()=>null);
 if(!response.ok){let e=new Error(json?.message||json?.msg||json?.error_description||('HTTP '+response.status));e.status=response.status;e.code=json?.code;throw e;}
 return json;
}
async function qjaToken(){
 if(!cloudSession)throw new Error('No session');
 if(Date.now()<cloudSession.expires-60000)return cloudSession.access_token;
 const epoch=cloudEpoch,old=cloudSession;
 const fresh=await qjaRequest('/auth/v1/token?grant_type=refresh_token',{refresh_token:old.refresh_token});
 if(epoch!==cloudEpoch||!cloudSession)throw new Error('Session changed');
 cloudSession={...fresh,expires:Date.now()+fresh.expires_in*1000};return cloudSession.access_token;
}
async function qjaRPC(name,body={}){return qjaRequest('/rest/v1/rpc/'+name,body,await qjaToken());}
function cloudIndicator(){
 let label=cloudMode==='local'?t('ربط Supabase','Connect Supabase'):cloudBlocked?t('تعارض المزامنة','Sync conflict'):cloudSaving?t('جارٍ الحفظ...','Saving...'):cloudDirty?t('لم تتم المزامنة','Unsynced changes'):t('Supabase متصل','Supabase connected');
 return '<button class="btn cloud-pill '+(cloudMode==='cloud'&&!cloudDirty&&!cloudBlocked?'cloud-good':'')+'" onclick="cloudPanel()">'+(cloudMode==='cloud'?'◉ ':'☁ ')+label+'</button>';
}
function refreshCloudIndicator(){const el=document.querySelector('#cloud-indicator');if(el)el.innerHTML=cloudIndicator();}
function qjaPersist(){
 if(cloudMode==='local'){localStorage.setItem('qj-agency-v1',JSON.stringify(db));return;}
 cloudDirty=true;refreshCloudIndicator();void cloudFlush();
}
async function cloudFlush(){
 if(cloudMode!=='cloud'||cloudSaving||cloudBlocked||!cloudDirty)return;
 const epoch=cloudEpoch;cloudSaving=true;refreshCloudIndicator();
 try{
  while(cloudDirty&&epoch===cloudEpoch){
   const snapshot=structuredClone(db);cloudDirty=false;
   const rev=await qjaRPC('qja_save_workspace',{p_revision:cloudRevision,p_state:snapshot});
   if(epoch!==cloudEpoch)return;
   cloudRevision=Number(rev);cloudMessage=t('تم حفظ البيانات في Supabase','Saved to Supabase');
  }
 }catch(e){
  if(epoch!==cloudEpoch)return;
  cloudDirty=true;cloudBlocked=e.code==='40001';cloudMessage=cloudBlocked?t('تم حفظ نسخة أحدث من جهاز آخر. صدّر نسخة احتياطية ثم أعد تحميل بيانات الخادم.','A newer server revision exists. Export your changes, then reload server data.'):t('تعذر الحفظ. بياناتك الحالية ما زالت في هذه الصفحة. أعد المحاولة.','Save failed. Your changes remain in this page. Retry.');
  toast(cloudMessage);
 }finally{if(epoch===cloudEpoch){cloudSaving=false;refreshCloudIndicator();}}
}
function cloudPanel(){
 const d=document.querySelector('#modal');
 if(cloudMode==='cloud'){
  d.innerHTML='<div class="row"><h2>'+t('مزامنة Supabase','Supabase synchronization')+'</h2><span class="spacer"></span><button class="btn iconbtn" onclick="document.querySelector(\'#modal\').close()">×</button></div><div class="notice">q-jordan-soft · ai_agency<br>'+t('المراجعة الحالية','Current revision')+': '+cloudRevision+'<br>'+esc(cloudMessage||t('متصل بحساب الإدارة','Connected to owner account'))+'</div><div class="actions">'+(cloudBlocked?btn(t('تحميل أحدث نسخة','Reload latest'),'cloudReload()'):btn(t('إعادة محاولة الحفظ','Retry sync'),'cloudRetry()'))+btn(t('نسخة احتياطية JSON','Export backup'),'cloudExport()')+btn(t('تسجيل الخروج','Disconnect'),'cloudLogout()','danger')+'</div>';
 }else{
  d.innerHTML='<form id="cloud-login"><div class="row"><h2>'+t('تسجيل دخول الوكالة','Agency sign in')+'</h2><span class="spacer"></span><button type="button" class="btn iconbtn" onclick="document.querySelector(\'#modal\').close()">×</button></div><div class="notice">'+t('اتصل بحساب الإدارة الموجود في q-jordan-soft. كلمة المرور ترسل مباشرة إلى Supabase Auth ولا يتم حفظها في الموقع.','Connect with your existing q-jordan-soft owner account. Your password is sent directly to Supabase Auth and is not stored here.')+'</div><div class="field"><label for="cloud-email">'+t('البريد الإلكتروني','Email')+'</label><input id="cloud-email" name="email" type="email" autocomplete="username" value="" required></div><div class="field"><label for="cloud-password">'+t('كلمة المرور','Password')+'</label><input id="cloud-password" name="password" type="password" autocomplete="current-password" required></div><div id="cloud-error" role="alert" class="sub"></div><button class="btn primary" id="cloud-submit" type="submit">'+t('تسجيل الدخول والربط','Sign in & connect')+'</button></form>';
  d.querySelector('form').onsubmit=cloudLogin;
 }
 if(!d.open)d.showModal();
}
async function cloudLogin(e){
 e.preventDefault();let f=e.target,submit=f.querySelector('#cloud-submit'),status=f.querySelector('#cloud-error');submit.disabled=true;status.textContent=t('جارٍ التحقق...','Verifying...');
 const email=f.email.value.trim();let password=f.password.value;f.password.value='';
 try{
  let s=await qjaRequest('/auth/v1/token?grant_type=password',{email,password});password='';
  cloudSession={...s,expires:Date.now()+s.expires_in*1000};
  const r=await qjaRPC('qja_load_workspace');cloudRevision=Number(r.revision);
  cloudLocal=structuredClone(db);
  if(Object.keys(r.state||{}).length){cloudActivate(r.state);document.querySelector('#modal').close();}
  else{const d=document.querySelector('#modal');d.innerHTML='<h2>'+t('تهيئة مساحة الوكالة','Initialize agency workspace')+'</h2><p>'+t('القاعدة جديدة وفارغة. اختر إن كنت تريد نقل بيانات المتصفح التجريبية الحالية أو البدء ببيانات فارغة.','The database is empty. Import your current browser demo records, or start with an empty workspace.')+'</p><div class="actions">'+primary(t('نقل البيانات الحالية','Import current data'),'cloudInitialize(true)')+btn(t('البدء ببيانات فارغة','Start empty'),'cloudInitialize(false)')+btn(t('إلغاء','Cancel'),'cloudCancel()')+'</div>';}
 }catch(err){cloudSession=null;cloudRevision=null;status.textContent=err.status===400||err.status===401?t('تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.','Login failed. Check your email and password.'):err.status===403?t('هذا الحساب غير مصرح له بالوكالة.','This account is not authorized for the agency.'):t('تعذر الاتصال بالخادم: ','Connection failed: ')+err.message;submit.disabled=false;}
}
function cloudActivate(state){opsReset();cloudEpoch++;cloudMode='cloud';cloudDirty=false;cloudBlocked=false;cloudSaving=false;db={...structuredClone(seed),...state};cloudMessage=t('متصل مع قاعدة q-jordan-soft','Connected to q-jordan-soft');render();if(page==='operations')void opsLoad();toast(cloudMessage);}
function cloudInitialize(copy){let state=structuredClone(cloudLocal||db);if(!copy){for(const k of ['companies','tasks','campaigns','leads','posts','ledger','designs','audit'])state[k]=[];state.chats={};state.connections={};state.staff={};}cloudActivate(state);document.querySelector('#modal').close();qjaPersist();}
function cloudCancel(){cloudSession=null;cloudRevision=null;cloudLocal=null;document.querySelector('#modal').close();}
function cloudExport(){download(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),'agency-workspace-backup.json');}
async function cloudRetry(){document.querySelector('#modal').close();await cloudFlush();}
async function cloudReload(){if(!confirm(t('استبدال التعديلات غير المحفوظة بأحدث بيانات الخادم؟ صدّر النسخة الاحتياطية أولاً عند الحاجة.','Replace unsaved edits with latest server data? Export a backup first if needed.')))return;try{const r=await qjaRPC('qja_load_workspace');cloudRevision=Number(r.revision);cloudActivate(r.state);document.querySelector('#modal').close();}catch(e){toast(t('فشل تحديث البيانات','Reload failed'));}}
async function cloudLogout(){if((cloudDirty||cloudSaving)&&!confirm(t('قد تفقد تعديلات لم تُحفظ. هل تريد الخروج؟','You may lose unsaved edits. Disconnect?')))return;const session=cloudSession;opsReset();cloudEpoch++;cloudSession=null;cloudMode='local';cloudRevision=null;cloudDirty=false;cloudBlocked=false;cloudSaving=false;cloudMessage='';db=cloudLocal||structuredClone(seed);cloudLocal=null;document.querySelector('#modal').close();go('dashboard');if(session)try{await qjaRequest('/auth/v1/logout?scope=local',{},session.access_token)}catch{}}
window.addEventListener('beforeunload',e=>{if(cloudMode==='cloud'&&(cloudDirty||cloudSaving)){e.preventDefault();e.returnValue='';}});
