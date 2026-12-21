// Same-origin gateway: only agency RPCs; never return upstream tokens or keys.
const allowed = new Set(['qja_load_workspace','qja_save_workspace','qja_agent_jobs','qja_agent_command','qja_agent_events']);
const cookie='__Host-qja_session';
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
 const getToken=()=>{const x=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='));return x?.slice(cookie.length+1)||''};
 const setCookie=(token,age)=>res.setHeader('Set-Cookie',cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age);
 const upstream=async(path,data,token)=>{
  const h={'apikey':key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;
  const r=await fetch(url+path,{method:'POST',headers:h,body:JSON.stringify(data),signal:AbortSignal.timeout(12000)});
  const j=await r.json().catch(()=>null);return {status:r.status,ok:r.ok,data:j};
 };
 const rpc=(name,data,token)=>upstream('/rest/v1/rpc/'+name,data,token);
 try{
  if(body.action==='login'){
   if(typeof body.email!=='string'||typeof body.password!=='string'||body.email.length>320||body.password.length>1024)return send(400,{message:'Invalid credentials'});
   const auth=await upstream('/auth/v1/token?grant_type=password',{email:body.email,password:body.password});
   if(!auth.ok){console.info('QJA auth response',auth.status);return send(auth.status===429?429:[400,401].includes(auth.status)?401:502,{message:'Login failed'});}
   const access=auth.data?.access_token;
   if(!access)return send(502,{message:'Authentication unavailable'});
   const workspace=await rpc('qja_load_workspace',{},access);
   if(!workspace.ok){await upstream('/auth/v1/logout?scope=local',{},access).catch(()=>{});return send(403,{message:'Agency access denied'})}
   setCookie(access,Math.min(3600,Math.max(1,Number(auth.data.expires_in)||3600)));
   return send(200,workspace.data);
  }
  const token=getToken();
  if(body.action==='logout'){setCookie('',0);if(token)await upstream('/auth/v1/logout?scope=local',{},token).catch(()=>{});return send(200,{ok:true})}
  if(!token)return send(401,{message:'Sign in required'});
  if(body.action!=='rpc'||!allowed.has(body.name))return send(403,{message:'Action denied'});
  const data=body.data||{};
  const result=await rpc(body.name,data,token);
  if(result.status===401)setCookie('',0);
  if(!result.ok)return send(result.status,{message:result.data?.code==='40001'?'Workspace conflict':'Agency request failed',code:result.data?.code});
  return send(200,result.data);
 }catch(e){console.warn('QJA gateway failure',e?.name,e?.cause?.code||'');return send(502,{message:'Service temporarily unavailable'})}
};
