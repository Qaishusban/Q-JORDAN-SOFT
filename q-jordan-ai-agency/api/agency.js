// Same-origin gateway: only agency RPCs; never return upstream tokens or keys.
const allowed = new Set(['qja_load_workspace','qja_save_workspace','qja_agent_jobs','qja_agent_command','qja_agent_events']);
const cookie='__Host-qja_session', refreshCookie='__Host-qja_refresh';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,data)=>res.status(status).json(data);
 const url=(process.env.QJA_SUPABASE_URL||'').trim(),key=(process.env.QJA_SUPABASE_PUBLISHABLE_KEY||'').trim();
 if(req.method==='GET'){
  if(!url || !key)return send(503,{ready:false,reason:'configuration'});
  try{const h=await fetch(url+'/auth/v1/health',{headers:{apikey:key},signal:AbortSignal.timeout(8000)});return send(h.ok?200:503,{ready:h.ok,reason:h.ok?'ready':'upstream',status:h.status});}catch(e){return send(503,{ready:false,reason:'network'});}
 }
 if(req.method!=='POST')return send(405,{message:'Method not allowed'});
 if(req.headers.origin!=='https://'+req.headers.host || !String(req.headers['content-type']||'').startsWith('application/json'))return send(403,{message:'Origin denied'});
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url||'')||!key?.startsWith('sb_publishable_'))return send(503,{message:'Service not configured'});
 let body=req.body; if(typeof body==='string')try{body=JSON.parse(body)}catch{return send(400,{message:'Invalid request'})};
 if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{message:'Invalid request'});
 const getToken=(name=cookie)=>String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';
 const makeCookie=(name,token,age)=>name+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict'+(age===null?'':'; Max-Age='+age);
 const clear=()=>res.setHeader('Set-Cookie',[makeCookie(cookie,'',0),makeCookie(refreshCookie,'',0)]);
 const session=(auth,remember)=>res.setHeader('Set-Cookie',[makeCookie(cookie,auth.access_token,remember?Math.min(3600,Math.max(1,Number(auth.expires_in)||3600)):null),makeCookie(refreshCookie,remember?auth.refresh_token||'':'',remember&&auth.refresh_token?604800:0)]);
 const upstream=async(path,data,token,method='POST')=>{
  const h={'apikey':key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;
  const r=await fetch(url+path,{method,headers:h,...(method==='GET'?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(12000)});
  const j=await r.json().catch(()=>null);return {status:r.status,ok:r.ok,data:j};
 };
 const profile=u=>({email:u?.email||'',username:u?.user_metadata?.qja_username||'',displayName:u?.user_metadata?.qja_display_name||''});
 const getUser=token=>upstream('/auth/v1/user',null,token,'GET');
 const usernamePattern=/^[a-z0-9][a-z0-9_.-]{2,31}$/;
 const rpc=(name,data,token)=>upstream('/rest/v1/rpc/'+name,data,token);
 try{
  if(body.action==='login'){
   const identifier=String(body.identifier||body.email||'').trim().toLowerCase(),alias=!identifier.includes('@');
   const email=alias?(process.env.QJA_OWNER_EMAIL||'').trim():identifier;
   if(!email||identifier.length>320||typeof body.password!=='string'||body.password.length>1024||(alias&&!usernamePattern.test(identifier)))return send(401,{message:'Login failed'});
   const auth=await upstream('/auth/v1/token?grant_type=password',{email,password:body.password});
   if(!auth.ok)return send(auth.status===429?429:[400,401].includes(auth.status)?401:502,{message:'Login failed'});
   const access=auth.data?.access_token;
   if(!access)return send(502,{message:'Authentication unavailable'});
   if(alias&&profile(auth.data.user).username!==identifier){await upstream('/auth/v1/logout?scope=local',{},access).catch(()=>{});return send(401,{message:'Login failed'})}
   const workspace=await rpc('qja_load_workspace',{},access);
   if(!workspace.ok){await upstream('/auth/v1/logout?scope=local',{},access).catch(()=>{});return send(403,{message:'Agency access denied'})}
   session(auth.data,body.remember===true);
   return send(200,{...workspace.data,profile:profile(auth.data.user)});
  }
  if(body.action==='refresh'){
   const refresh=getToken(refreshCookie);
   if(!refresh)return send(401,{message:'Sign in required'});
   const auth=await upstream('/auth/v1/token?grant_type=refresh_token',{refresh_token:refresh});
   if(!auth.ok||!auth.data?.access_token){if(auth.status<500&&auth.status!==429)clear();return send(auth.status>=500?502:401,{message:'Sign in required'})}
   const workspace=await rpc('qja_load_workspace',{},auth.data.access_token);
   if(!workspace.ok){clear();return send(403,{message:'Agency access denied'})}
   session(auth.data,true);return send(200,{ok:true});
  }
  const token=getToken();
  if(body.action==='logout'){clear();if(token)await upstream('/auth/v1/logout?scope=local',{},token).catch(()=>{});return send(200,{ok:true})}
  if(!token)return send(401,{message:'Sign in required'});
  if(['update_profile','change_password'].includes(body.action)){
   const workspace=await rpc('qja_load_workspace',{},token);
   if(!workspace.ok)return send(workspace.status,{message:'Agency access denied'});
   const user=await getUser(token);
   if(!user.ok)return send(user.status,{message:'Account unavailable'});
   if(body.action==='update_profile'){
    const username=String(body.username||'').trim().toLowerCase(),displayName=String(body.displayName||'').trim();
    if((username&&!usernamePattern.test(username))||displayName.length>80)return send(400,{message:'Invalid profile'});
    const updated=await upstream('/auth/v1/user',{data:{qja_username:username,qja_display_name:displayName}},token,'PUT');
    if(!updated.ok)return send(updated.status,{message:'Profile update failed'});
    return send(200,{profile:profile(updated.data)});
   }
   if(typeof body.current!=='string'||typeof body.password!=='string'||body.current.length>1024||body.password.length<10||body.password.length>1024||body.current===body.password)return send(400,{message:'Invalid password'});
   const auth=await upstream('/auth/v1/token?grant_type=password',{email:user.data.email,password:body.current});
   if(!auth.ok||!auth.data?.access_token)return send(auth.status===429?429:401,{message:'Current password incorrect'});
   if(auth.data.user?.id!==user.data.id)return send(403,{message:'Account mismatch'});
   const changed=await upstream('/auth/v1/user',{password:body.password},auth.data.access_token,'PUT');
   if(!changed.ok){await upstream('/auth/v1/logout?scope=local',{},auth.data.access_token).catch(()=>{});return send(changed.status,{message:'Password update failed'})}
   await upstream('/auth/v1/logout?scope=local',{},auth.data.access_token).catch(()=>{});
   await upstream('/auth/v1/logout?scope=local',{},token).catch(()=>{});clear();return send(200,{ok:true});
  }
  if(body.action!=='rpc'||!allowed.has(body.name))return send(403,{message:'Action denied'});
  const data=body.data||{};
  const result=await rpc(body.name,data,token);

  if(!result.ok)return send(result.status,{message:result.data?.code==='40001'?'Workspace conflict':'Agency request failed',code:result.data?.code});
  if(body.name==='qja_load_workspace'){const user=await getUser(token);if(!user.ok)return send(user.status,{message:'Account unavailable'});return send(200,{...result.data,profile:profile(user.data)});}
  return send(200,result.data);
 }catch(e){console.warn('QJA gateway failure',e?.name,e?.cause?.code||'');return send(502,{message:'Service temporarily unavailable'})}
};
