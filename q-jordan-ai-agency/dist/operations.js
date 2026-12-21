'use strict';
let opsJobs=[],opsLoading=false,opsBusy=false,opsError='',opsEpoch=0;
function opsReset(){opsEpoch++;opsJobs=[];opsError='';opsLoading=false;opsBusy=false;}
async function opsLoad(){
 if(cloudMode!=='cloud'||opsLoading)return;
 const ep=opsEpoch;opsLoading=true;opsError='';
 try{let result=await qjaRPC('qja_agent_jobs');if(ep===opsEpoch)opsJobs=Array.isArray(result)?result:[];}catch(e){if(ep===opsEpoch)opsError=t('تعذر تحميل مهام الخادم: ','Server jobs could not be loaded: ')+e.message;}
 finally{if(ep===opsEpoch){opsLoading=false;if(page==='operations')render();}}
}
const opDesc={ADAM:['تجميع حالات مهام الشركة','Summarize company task statuses'],LUNA:['خطة تسويق مبنية على القطاع والميزانية','Prepare strategy from industry and budget'],LEO:['موجز تصميم ومقاسات المنصات','Creative brief and ad dimensions'],MAYA:['لوحة مشاهد للفيديو','Prepare a storyboard'],NOVA:['مسودة نص إعلاني','Draft advertising copy'],MAX:['تحليل سقف الميزانية ومصاريف الحملات','Analyze actual recorded campaign budgets'],ARIA:['مراجعة جدول النشر المحفوظ','Review stored publishing queue'],ALEX:['تحليل مسار العملاء المحتملين','Analyze stored lead pipeline'],SARA:['مسودة رد لخدمة العملاء','Draft customer service reply'],OMAR:['تلخيص القيود والعملات وأموال العملاء','Summarize actual ledger by currency'],ATLAS:['قائمة مراجعة الجودة والامتثال','Quality and compliance checklist']};
function operationsPage(){
 let out=heading('مركز التشغيل الفعلي','Server operations',t('إدارة تنفيذ الموظفين واعتماد النتائج المسجلة في القاعدة','Manage server jobs and approve stored results'),primary(t('＋ تكليف موظف','＋ New job'),'opsAssign()')+btn(t('تحديث','Refresh'),'opsLoad()'));
 if(cloudMode!=='cloud')return out+'<div class="panel"><h2>'+t('سجل دخول حساب الإدارة','Sign in as agency owner')+'</h2><p>'+t('التشغيل الفعلي الداخلي يستخدم بيانات Supabase، وليس بيانات المتصفح التجريبية.','Live internal execution uses Supabase data, not local browser samples.')+'</p>'+primary(t('ربط Supabase','Connect Supabase'),'cloudPanel()')+'</div>';
 out+='<div class="notice">'+t('تنفيذ داخلي بقواعد عمل على الخادم: حسابات وتحليل بيانات محفوظة ومسودات قابلة للمراجعة. لا ذكاء اصطناعياً توليدياً أو نشر خارجي أو صرف بعد.','Server-side rule-based execution: calculations, saved-data analysis and reviewable drafts. No generative AI, external posting or paid spend yet.')+'</div>';
 if(opsError)out+='<div class="notice" role="alert">'+esc(opsError)+'</div>';
 out+='<div class="grid g3">'+['queued','review','approved'].map(s=>metric(t(...statuses[s]),opsJobs.filter(x=>x.status===s).length,'✓',t('مهام الخادم','Server jobs'))).join('')+'</div><div class="grid g2 section">';
 out+=opsJobs.map(x=>{let output=x.output;return '<div class="panel"><div class="row">'+badge(x.status)+'<span class="spacer"></span><b class="gold">'+esc(x.agent)+'</b></div><h3 style="margin-top:12px">'+esc(x.brief)+'</h3><p class="sub">'+esc(x.company_name)+' · '+esc(new Date(x.created_at).toLocaleString())+'</p>'+(output?'<div class="notice"><b>'+esc(output.title)+'</b><pre class="op-result">'+esc(JSON.stringify(output.findings,null,2))+'</pre><div>'+esc(output.next)+'</div><div class="sub">'+t('محرك قواعد · اتصالات خارجية: 0','Rules engine · external calls: 0')+'</div></div>':'')+'<div class="actions">'+(x.status==='queued'?primary(t('تنفيذ على الخادم','Run on server'),"opsCommand('run','"+x.id+"')"):x.status==='review'?primary(t('اعتماد النتيجة الداخلية','Approve internal result'),"opsCommand('approve','"+x.id+"')")+btn(t('رفض','Reject'),"opsCommand('reject','"+x.id+"')",'danger'):'')+btn(t('سجل التنفيذ','Event log'),"opsHistory('"+x.id+"')")+'</div></div>'}).join('');
 if(!opsJobs.length)out+='<div class="panel empty">'+(opsLoading?t('جارٍ التحميل','Loading'):t('لا توجد مهام تشغيلية. أسند مهمة للبدء.','No server jobs. Assign one to start.'))+'</div>';
 out+='</div><div class="panel section"><h2>'+t('أدوات الموظفين','Agent tools')+'</h2><div class="grid g3">'+people.map(p=>'<div class="stage"><b class="gold">'+p[0]+'</b><span class="sub">'+t(...opDesc[p[0]])+'</span></div>').join('')+'</div></div>';
 return out;
}
function opsAssign(){
 if(cloudMode!=='cloud')return cloudPanel();
 if(!db.companies.length){toast(t('أضف شركة أولاً','Add a company first'));go('companies');return;}
 let d=$('#modal');
 d.innerHTML='<form id="ops-form"><div class="row"><h2>'+t('تكليف حقيقي على الخادم','Create a server job')+'</h2><span class="spacer"></span><button class="btn iconbtn" type="button" onclick="document.querySelector(\'#modal\').close()">×</button></div>'+select('agent',t('الموظف','Agent'),people.filter(p=>db.staff[p[0]]?.enabled!==false).map(p=>[p[0],p[0]+' — '+t(p[1],p[2])]))+select('company',t('الشركة','Company'),companies())+area('brief',t('المهمة المطلوبة','Task brief'))+'<div class="notice">'+t('تنفيذ المهمة لا ينشر إعلاناً ولا ينفق أي مال.','Execution never publishes ads or spends money.')+'</div><button id="ops-save" type="submit" class="btn primary">'+t('إرسال إلى قاعدة البيانات','Submit to database')+'</button></form>';
 d.showModal();d.querySelector('form').onsubmit=async e=>{
 e.preventDefault();if(opsBusy)return;const data=Object.fromEntries(new FormData(e.target));if(!data.brief.trim()||data.brief.length>4000)return toast(t('أدخل وصفاً من 1 إلى 4000 حرف','Enter a brief of 1–4000 characters'));
 opsBusy=true;d.querySelector('#ops-save').disabled=true;try{
 await cloudFlush();if(cloudDirty||cloudSaving||cloudBlocked)throw Error(t('زامن بيانات الشركة أولاً','Sync company data first'));
 const j=await qjaRPC('qja_agent_command',{p_action:'create',p_job:crypto.randomUUID(),p_agent:data.agent,p_company:data.company,p_brief:data.brief});
 opsJobs.unshift(j);d.close();go('operations');toast(t('تم إنشاء مهمة تشغيلية','Server job created'));
 }catch(err){toast(err.message);d.querySelector('#ops-save').disabled=false;}finally{opsBusy=false;}
 };
}
async function opsCommand(action,job){
 if(opsBusy)return;if(action==='approve'&&!confirm(t('اعتماد النتيجة الداخلية فقط؟ لا يتم نشر أو إنفاق أي مبلغ.','Approve the internal result only? No publishing or spend.')))return;
 opsBusy=true;try{await cloudFlush();if(cloudDirty||cloudSaving||cloudBlocked)throw Error(t('زامن البيانات أولاً','Sync data first'));let j=await qjaRPC('qja_agent_command',{p_action:action,p_job:job});opsJobs=opsJobs.map(x=>x.id===job?j:x);if(page==='operations')render();toast(t('تم تسجيل العملية على الخادم','Server operation recorded'));}catch(e){toast(e.message);}finally{opsBusy=false;}
}
async function opsHistory(job){try{let rows=await qjaRPC('qja_agent_events',{p_job:job});let d=$('#modal');d.innerHTML='<div class="row"><h2>'+t('سجل التنفيذ','Event log')+'</h2><span class="spacer"></span><button class="btn iconbtn" onclick="document.querySelector(\'#modal\').close()">×</button></div>'+table([t('العملية','Event'),t('الوقت','Time')],rows.map(r=>[esc(r.event),esc(new Date(r.occurred_at).toLocaleString())]));d.showModal()}catch(e){toast(e.message)}}
