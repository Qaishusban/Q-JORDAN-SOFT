import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft, ArrowRight, Bell, Briefcase, Check, CheckCircle2, ChevronDown,
  ClipboardList, FileText, Globe2, Headphones, LayoutDashboard, LockKeyhole,
  Mail, MessageSquare, MonitorSmartphone, Phone, Plus, RefreshCw, ShieldCheck,
  UserCircle, Volume2, X, Clock, Settings2, ExternalLink
} from "lucide-react";
import { supabase } from "./supabaseClient";
import "./PremiumExperience.css";

const demoRequests = [
  { id: "DEMO-101", project_type: "Website", title_ar: "تطوير موقع مؤسسي", title_en: "Corporate website", status: "contacted", created_at: "2026-12-18T10:00:00Z" },
  { id: "DEMO-102", project_type: "Dashboard", title_ar: "لوحة إدارة العمليات", title_en: "Operations dashboard", status: "new", created_at: "2026-12-20T10:00:00Z" },
  { id: "DEMO-103", project_type: "Mobile App", title_ar: "تطبيق خدمات العملاء", title_en: "Customer services app", status: "approved", created_at: "2026-12-22T10:00:00Z" },
];
const demoEvents = [
  { id: "demo-event-1", kind: "quote_status", status: "approved", reference_id: "DEMO-103", subject_ar: "تطبيق خدمات العملاء", subject_en: "Customer services app", created_at: "2026-12-23T10:00:00Z" },
  { id: "demo-event-2", kind: "quote_received", reference_id: "DEMO-102", subject_ar: "لوحة إدارة العمليات", subject_en: "Operations dashboard", created_at: "2026-12-20T10:00:00Z" },
];
const statusLabel = (status, ar) => ({
  new: ar ? "قيد المراجعة" : "Under review",
  contacted: ar ? "تم التواصل" : "Contacted",
  approved: ar ? "معتمد" : "Approved",
  rejected: ar ? "غير معتمد" : "Not approved",
})[status] || (ar ? "غير محدد" : "Unspecified");
const typeLabel = (value, ar) => ({
  Website: ar ? "موقع إلكتروني" : "Website",
  "Mobile App": ar ? "تطبيق للهواتف الذكية" : "Mobile application",
  Dashboard: ar ? "لوحة تحكم" : "Dashboard",
  "Full System": ar ? "نظام متكامل" : "Integrated system",
})[value] || value;
const dateLabel = (date, ar) => date ? new Intl.DateTimeFormat(ar ? "ar-JO" : "en-GB", { dateStyle: "medium" }).format(new Date(date)) : "—";
const shortRef = (id) => String(id || "").startsWith("DEMO-") ? id : String(id || "").slice(0, 8).toUpperCase();
const requestTitle = (request, ar) => (ar ? request.title_ar : request.title_en) || typeLabel(request.project_type, ar);
const eventTitle = (event, ar) => event.kind === "quote_status" ? (ar ? "تحديث حالة الطلب" : "Request status updated") :
  event.kind === "quote_received" ? (ar ? "استلام طلب عرض السعر" : "Quotation request received") :
  (ar ? "إضافة جديدة إلى دليل الحلول" : "New catalogue addition");
const eventDescription = (event, ar) => {
  const subject = ar ? event.subject_ar || event.subject_en : event.subject_en || event.subject_ar;
  if (event.kind === "quote_status") return [subject, statusLabel(event.status, ar)].filter(Boolean).join(" · ");
  return subject || (ar ? "يمكنك الاطلاع على التفاصيل من بوابة العملاء." : "View the details in the customer portal.");
};
function StatusPill({ status, ar }) { return <span className={`qjsStatusPill qjsStatus-${status || "new"}`}><i/>{statusLabel(status || "new", ar)}</span>; }
function DashboardMetrics({ requests, events, read, ar }) {
  return <div className="qjsDashMetrics">
    {[ [ClipboardList, requests.length, ar ? "الطلبات" : "Requests"], [Clock, requests.filter(r => r.status === "new" || r.status === "contacted").length, ar ? "قيد المتابعة" : "In progress"], [Bell, events.filter(e => !read.includes(e.id)).length, ar ? "إشعارات جديدة" : "Unread alerts"] ].map(([Icon, n, label]) => <div key={label}><Icon size={18}/><strong>{n}</strong><span>{label}</span></div>)}
  </div>;
}
function RequestList({ requests, ar, compact = false }) {
  if (!requests.length) return <div className="qjsEmptyState"><ClipboardList size={28}/><strong>{ar ? "لا توجد طلبات حالياً" : "No requests yet"}</strong><p>{ar ? "ستظهر طلبات عروض الأسعار المرتبطة بحسابك هنا." : "Quotation requests linked to your account will appear here."}</p></div>;
  return <div className="qjsRequestList">{requests.slice(0, compact ? 3 : requests.length).map(r => <article key={r.id}>
    <div className="qjsRequestIcon"><FileText size={18}/></div>
    <div className="qjsRequestInfo"><strong>{requestTitle(r, ar)}</strong><small><bdi>{shortRef(r.id)}</bdi> · {dateLabel(r.created_at, ar)}</small></div>
    <StatusPill status={r.status} ar={ar}/>
  </article>)}</div>;
}
function EventList({ events, read, ar, onRead, compact = false }) {
  if (!events.length) return <div className="qjsEmptyState"><Bell size={28}/><strong>{ar ? "لا توجد إشعارات جديدة" : "No notifications"}</strong><p>{ar ? "ستظهر تحديثات طلباتك وإضافات الموقع هنا." : "Updates to your requests and new catalogue items will appear here."}</p></div>;
  return <div className="qjsEventList">{events.slice(0, compact ? 2 : events.length).map(event => <article className={read.includes(event.id) ? "qjsEventRead" : ""} key={event.id}>
    <div className="qjsRequestIcon"><Bell size={18}/></div>
    <div className="qjsRequestInfo"><strong>{eventTitle(event, ar)}</strong><span>{eventDescription(event, ar)}</span><small>{dateLabel(event.created_at, ar)}</small></div>
    {!read.includes(event.id) && <button type="button" className="qjsReadButton" onClick={() => onRead(event.id)} title={ar ? "تحديد كمقروء" : "Mark as read"} aria-label={ar ? "تحديد كمقروء" : "Mark as read"}><Check size={17}/></button>}
  </article>)}</div>;
}
const dashboardTabs = ar => [
  ["overview", LayoutDashboard, ar ? "نظرة عامة" : "Overview"],
  ["requests", ClipboardList, ar ? "طلباتي" : "My requests"],
  ["alerts", Bell, ar ? "الإشعارات" : "Notifications"],
];

export function HeroShowcase({ ar, logo, openPortal }) {
  const [tab, setTab] = useState("overview");
  const [read, setRead] = useState([]);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);
  const welcome = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const voice = new SpeechSynthesisUtterance(ar ? "أهلاً بكم في كيو جوردان سوفت. نطوّر حلولاً رقمية تدعم أعمالكم." : "Welcome to Q Jordan Soft. We develop digital solutions that support your business.");
    voice.lang = ar ? "ar-JO" : "en-US";
    voice.onend = voice.onerror = () => setSpeaking(false);
    setSpeaking(true); window.speechSynthesis.speak(voice);
  };
  return <div className="qjsRealShowcase" aria-label={ar ? "معاينة تفاعلية لبوابة العملاء" : "Interactive customer portal preview"}>
    <div className="qjsRealOrbit" aria-hidden="true"/>
    <div className="qjsRealDash" dir={ar ? "rtl" : "ltr"}>
      <div className="qjsDashTop"><div className="qjsDashBrand"><img src={logo} alt="" width="36" height="36"/><div><strong>Q JORDAN SOFT</strong><small>{ar ? "بوابة العملاء" : "Customer portal"}</small></div></div><span className="qjsDemoTag"><i/>{ar ? "معاينة تجريبية" : "Interactive demo"}</span></div>
      <div className="qjsMiniNav">{dashboardTabs(ar).map(([id, Icon, label]) => <button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}><Icon size={16}/>{label}{id==="alerts"&&<b>{demoEvents.filter(e=>!read.includes(e.id)).length}</b>}</button>)}</div>
      <div className="qjsDashBody">
        <div className="qjsDashTitle"><div><h3>{dashboardTabs(ar).find(t=>t[0]===tab)[2]}</h3><p>{ar ? "إدارة الطلبات ومتابعة المستجدات من مكان واحد." : "Manage requests and follow updates in one place."}</p></div><UserCircle size={30}/></div>
        {tab==="overview" && <><DashboardMetrics requests={demoRequests} events={demoEvents} read={read} ar={ar}/><h4>{ar ? "أحدث الطلبات" : "Recent requests"}</h4><RequestList requests={demoRequests} ar={ar} compact/></>}
        {tab==="requests" && <RequestList requests={demoRequests} ar={ar}/>}
        {tab==="alerts" && <EventList events={demoEvents} read={read} ar={ar} onRead={id=>setRead(v=>[...v,id])} compact/>}
      </div>
      <div className="qjsDashFooter"><span><ShieldCheck size={15}/>{ar ? "بيانات توضيحية وليست بيانات عملاء فعلية" : "Illustrative data, not live customer records"}</span><button type="button" onClick={openPortal}>{ar ? "بوابة العملاء" : "Customer portal"}{ar ? <ArrowLeft size={15}/> : <ArrowRight size={15}/>}</button></div>
    </div>
    {"speechSynthesis" in window && <button type="button" className="qjsWelcomeVoice" onClick={welcome} aria-pressed={speaking}><Volume2 size={17}/>{speaking ? (ar ? "إيقاف الرسالة التعريفية" : "Stop introduction") : (ar ? "الاستماع إلى الرسالة التعريفية" : "Listen to introduction")}</button>}
  </div>;
}

export function CustomerPortal({ ar, logo, enabled, session, isAdmin, navigate }) {
  const [mode, setMode] = useState("login");
  const [demo, setDemo] = useState(false);
  const [tab, setTab] = useState("overview");
  const [form, setForm] = useState({ name: "", email: "", password: "", accepted: false });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [requests, setRequests] = useState([]);
  const [events, setEvents] = useState([]);
  const [read, setRead] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const userId = session?.user?.id;
  const refresh = useCallback(async () => {
    if (!enabled || !userId || demo || isAdmin) return;
    setLoading(true); setLoadError(false);
    try {
      const [q, n, r] = await Promise.all([
        supabase.from("quote_requests").select("id,project_type,status,created_at").eq("customer_id", userId).order("created_at", { ascending: false }),
        supabase.from("qjs_customer_events").select("id,kind,status,reference_id,subject_ar,subject_en,created_at").order("created_at", { ascending: false }).limit(100),
        supabase.from("qjs_event_reads").select("event_id").eq("user_id", userId),
      ]);
      if (q.error || n.error || r.error) throw new Error("portal");
      setRequests(q.data || []); setEvents(n.data || []); setRead((r.data || []).map(x=>x.event_id));
    } catch { setLoadError(true); } finally { setLoading(false); }
  }, [enabled, userId, demo, isAdmin]);
  useEffect(() => {
    if (!enabled || !userId || demo || isAdmin) return;
    refresh();
    const timer = window.setInterval(()=>{ if (!document.hidden) refresh(); }, 45000);
    window.addEventListener("focus", refresh);
    return ()=>{ window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [enabled, userId, demo, isAdmin, refresh]);
  const enterDemo = () => { setDemo(true); setTab("overview"); setRequests(demoRequests); setEvents(demoEvents); setRead([]); setMessage(null); };
  const signIn = async (e) => {
    e.preventDefault();
    if (!enabled || busy) return;
    setBusy(true); setMessage(null);
    try {
      if (mode === "register") {
        if (!form.accepted) return;
        const { error } = await supabase.auth.signUp({ email: form.email.trim(), password: form.password, options: { data: { full_name: form.name.trim() }, emailRedirectTo: new URL("account", window.location.origin + import.meta.env.BASE_URL).href } });
        if (error) throw error;
        setMessage({ type:"success", text: ar ? "يرجى مراجعة بريدك الإلكتروني لإتمام التحقق، إذا كان التسجيل متاحاً لهذا العنوان." : "Please check your email to complete verification if registration is available for this address." });
        setForm(f=>({...f,password:""}));
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
        if (error) throw error;
        setForm(f=>({...f,password:""}));
      }
    } catch { setMessage({type:"error", text:ar ? "تعذّر إتمام العملية. تحقق من البيانات أو حاول لاحقاً." : "The request could not be completed. Check your details or try again later."}); } finally {setBusy(false);}
  };
  const markRead = async id => {
    if (demo) {setRead(v=>v.includes(id)?v:[...v,id]);return;}
    if (!enabled || !userId || isAdmin) return;
    const { error } = await supabase.from("qjs_event_reads").upsert({ user_id: userId, event_id:id },{ onConflict:"user_id,event_id",ignoreDuplicates:true });
    if (!error) setRead(v=>v.includes(id)?v:[...v,id]); else setLoadError(true);
  };
  const exit = async () => {
    if (demo) {setDemo(false);setRequests([]);setEvents([]);setRead([]);return;}
    await supabase.auth.signOut(); setRequests([]);setEvents([]);setRead([]);
  };
  const signedIn = enabled && userId && !isAdmin;
  const dashboard = demo || signedIn;
  return <main className="qjsPortalPage">
    <div className="qjsPageHeading"><div className="qjsPageHeadingIcon"><UserCircle size={32}/></div><div><h1>{ar ? "بوابة العملاء" : "Customer portal"}</h1><p>{ar ? "إدارة الطلبات ومتابعة الإشعارات والتواصل مع فريق العمل." : "Manage your requests, notifications and support enquiries."}</p></div></div>
    {dashboard ? <div className="qjsPortalWorkspace">
      <aside className="qjsPortalSidebar"><div className="qjsPortalAccount"><img src={logo} alt="" width="52" height="52"/><strong>{demo ? (ar?"عميل تجريبي":"Demo customer") : session?.user?.user_metadata?.full_name || session?.user?.email}</strong><small>{demo ? (ar?"معاينة توضيحية":"Illustrative preview") : session?.user?.email}</small></div>{dashboardTabs(ar).map(([id, Icon, label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}><Icon size={19}/>{label}</button>)}<button type="button" onClick={()=>navigate("help")}><Headphones size={19}/>{ar?"مركز الدعم":"Support centre"}</button><button type="button" onClick={exit}><X size={19}/>{demo ? (ar?"إنهاء المعاينة":"Exit preview") : (ar?"تسجيل الخروج":"Sign out")}</button></aside>
      <section className="qjsPortalPanel">
        {demo && <div className="qjsPortalNotice"><MonitorSmartphone size={18}/>{ar?"هذه تجربة توضيحية ببيانات غير حقيقية؛ لا يتم إرسال أو حفظ طلبات.":"This is an illustrative preview with fictional records; no requests are submitted or stored."}</div>}
        <div className="qjsPortalPanelTop"><h2>{dashboardTabs(ar).find(t=>t[0]===tab)[2]}</h2>{!demo && <button type="button" className="secondary" onClick={refresh} disabled={loading}><RefreshCw size={16}/>{ar?"تحديث":"Refresh"}</button>}</div>
        {loadError && !demo && <div role="alert" className="qjsPortalNotice qjsPortalError">{ar?"تعذّر تحميل البيانات. يرجى إعادة المحاولة.":"Data could not be loaded. Please retry."}</div>}
        {tab==="overview"&&<><DashboardMetrics requests={requests} events={events} read={read} ar={ar}/><div className="qjsPortalPanelTop"><h3>{ar?"أحدث الطلبات":"Recent requests"}</h3>{!demo && <button type="button" className="primary" onClick={()=>navigate("quote")}><Plus size={17}/>{ar?"طلب عرض سعر":"Request quotation"}</button>}</div><RequestList requests={requests.slice(0,4)} ar={ar}/><h3>{ar?"آخر الإشعارات":"Recent notifications"}</h3><EventList events={events} read={read} ar={ar} onRead={markRead} compact/></>}
        {tab==="requests"&&<>{!demo && <button type="button" className="primary" onClick={()=>navigate("quote")}><Plus size={17}/>{ar?"طلب عرض سعر":"Request quotation"}</button>}<RequestList requests={requests} ar={ar}/></>}
        {tab==="alerts"&&<EventList events={events} read={read} ar={ar} onRead={markRead}/>}
      </section>
    </div> : <div className="qjsPortalAccess">
      <section className="qjsPortalBenefits"><img src={logo} alt="" width="76" height="76"/><h2>{ar?"خدماتك الرقمية في مساحة واحدة":"Your digital services in one workspace"}</h2>{[[ClipboardList,ar?"متابعة طلبات عروض الأسعار":"Track quotation requests"],[Bell,ar?"الإشعارات عند تحديث حالة الطلب":"Receive request update notifications"],[ShieldCheck,ar?"الوصول إلى الطلبات المرتبطة بحسابك":"Access requests linked to your account"],[Headphones,ar?"التواصل مع فريق الدعم":"Contact the support team"]].map(([Icon,label])=><div key={label}><Icon size={23}/><span>{label}</span></div>)}<button type="button" className="secondary" onClick={enterDemo}>{ar?"استعراض البوابة التجريبية":"Explore the interactive preview"}{ar?<ArrowLeft size={17}/>:<ArrowRight size={17}/>}</button></section>
      <section className="qjsPortalFormCard">
        {!enabled && <div className="qjsPortalNotice"><LockKeyhole size={18}/>{ar?"التسجيل الفعلي غير مفعّل بعد. يمكنك استعراض تجربة البوابة التجريبية.":"Live registration is not enabled yet. You can explore the portal preview."}</div>}
        {isAdmin && <div className="qjsPortalNotice">{ar?"أنت مسجل الدخول بحساب إداري. يرجى تسجيل الخروج لاستخدام حساب عميل.":"You are signed in as an administrator. Sign out to use a customer account."}<button type="button" onClick={exit}>{ar?"تسجيل الخروج":"Sign out"}</button></div>}
        <div className="qjsAccessTabs"><button type="button" aria-pressed={mode==="login"} onClick={()=>{setMode("login");setMessage(null);}}>{ar?"تسجيل الدخول":"Sign in"}</button><button type="button" aria-pressed={mode==="register"} onClick={()=>{setMode("register");setMessage(null);}}>{ar?"إنشاء حساب":"Create account"}</button></div>
        <h2>{mode==="register"?(ar?"إنشاء حساب عميل":"Create a customer account"):(ar?"تسجيل الدخول":"Sign in")}</h2>
        <form onSubmit={signIn} className="qjsPortalForm">
          {mode==="register"&&<label>{ar?"الاسم الكامل":"Full name"}<input required autoComplete="name" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} disabled={!enabled||isAdmin}/></label>}
          <label>{ar?"البريد الإلكتروني":"Email address"}<input required type="email" autoComplete="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} disabled={!enabled||isAdmin}/></label>
          <label>{ar?"كلمة المرور":"Password"}<input type="password" required minLength={mode==="register"?8:1} autoComplete={mode==="register"?"new-password":"current-password"} value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} disabled={!enabled||isAdmin}/></label>
          {mode==="register"&&<label className="qjsPortalConsent"><input type="checkbox" required checked={form.accepted} onChange={e=>setForm(f=>({...f,accepted:e.target.checked}))} disabled={!enabled||isAdmin}/><span>{ar?"اطلعت على":"I have read the"} <button type="button" onClick={()=>navigate("websitePrivacy")}>{ar?"سياسة خصوصية الموقع":"website privacy notice"}</button></span></label>}
          {message && <p role="status" className={`qjsPortalMessage ${message.type}`}>{message.text}</p>}
          <button type="submit" className="primary" disabled={!enabled||isAdmin||busy}>{busy ? (ar?"جارٍ المعالجة…":"Processing…") : mode==="register"?(ar?"إنشاء الحساب":"Create account"):(ar?"تسجيل الدخول":"Sign in")}</button>
        </form>
      </section>
    </div>}
  </main>;
}

export function DocumentFrame({ ar, title, description, date, icon: Icon=ShieldCheck, toc, navigate, children }) {
  return <main className="qjsDocumentPage">
    <header className="qjsDocumentHero"><div className="qjsDocSymbol"><Icon size={38}/></div><div><button type="button" className="qjsDocBack" onClick={()=>navigate("home")}>{ar?<ArrowRight size={16}/>:<ArrowLeft size={16}/>} {ar?"الصفحة الرئيسية":"Home"}</button><h1>{title}</h1>{date&&<small>{date}</small>}{description&&<p>{description}</p>}</div></header>
    <div className={`qjsDocumentGrid ${toc?.length?"hasToc":""}`}>
      {toc?.length>0 && <aside className="qjsDocumentNav"><h2>{ar?"محتويات الصفحة":"Contents"}</h2>{toc.map(([id,label])=><button type="button" key={id} onClick={()=>document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})}>{label}{ar?<ArrowLeft size={14}/>:<ArrowRight size={14}/>}</button>)}</aside>}
      <article className="qjsDocumentContent">{children}</article>
    </div>
  </main>;
}

export function SupportContacts({ ar }) {
  return <div className="qjsSupportContacts">
    <a href="mailto:q.jordan.soft@gmail.com"><Mail size={25}/><strong>{ar?"البريد الإلكتروني":"Email support"}</strong><span dir="ltr">q.jordan.soft@gmail.com</span><ExternalLink size={14}/></a>
    <a href="tel:+962791171687"><Phone size={25}/><strong>{ar?"الدعم الهاتفي":"Telephone support"}</strong><span dir="ltr">+962 79 117 1687</span><ExternalLink size={14}/></a>
    <a href="https://wa.me/962791171687" target="_blank" rel="noreferrer"><MessageSquare size={25}/><strong>{ar?"المراسلة عبر واتساب":"WhatsApp support"}</strong><span>{ar?"بدء المحادثة":"Start a conversation"}</span><ExternalLink size={14}/></a>
  </div>;
}
export function WebsitePrivacy({ ar, navigate }) {
  const sections = ar ? [
    ["web-data","المعلومات المقدّمة", "عند إرسال طلب عرض سعر، تُقدّم اسمك أو اسم منشأتك وبريدك الإلكتروني ورقم هاتفك وتفاصيل المشروع. عند تفعيل حسابات العملاء، يُستخدم البريد الإلكتروني لإنشاء الحساب والتحقق منه، وتُربط الطلبات الجديدة بالحساب."],
    ["web-use","أغراض استخدام المعلومات", "تُستخدم المعلومات لمعالجة الطلبات والتواصل مع أصحابها، ومتابعة حالة الطلبات، وتقديم الدعم الفني. لا تُرسل معلومات حساسة أو كلمات مرور ضمن تفاصيل طلب عرض السعر."],
    ["web-alerts","الإشعارات والحسابات", "عند تفعيل البوابة، تعرض الحسابات المرتبطة بها إشعارات بتحديثات الطلبات والإضافات الجديدة. وتظهر الإشعارات داخل البوابة عند فتحها أو تحديثها."],
    ["web-requests","الاستفسارات المتعلقة بالخصوصية", "للاستفسار عن المعلومات المقدّمة من خلال الموقع أو طلب تصحيحها أو حذفها، يرجى التواصل مع فريق الدعم عبر البريد الإلكتروني أدناه."],
  ] : [
    ["web-data","Information you provide","When requesting a quotation, you provide your name or organisation, email address, telephone number and project details. Once customer accounts are enabled, email is used to create and verify an account and new requests are linked to that account."],
    ["web-use","Use of information","Information is used to process enquiries, contact request owners, track request status and provide technical support. Please do not include sensitive information or passwords in quotation request details."],
    ["web-alerts","Accounts and notifications","Once the portal is enabled, linked accounts display notifications about request status changes and new catalogue additions. Notifications are available within the portal when opened or refreshed."],
    ["web-requests","Privacy enquiries","For questions about information submitted through the website, or to request correction or deletion, please contact our support team using the email address below."],
  ];
  return <DocumentFrame ar={ar} navigate={navigate} title={ar?"إشعار خصوصية الموقع الإلكتروني":"Website privacy notice"} description={ar?"يوضح هذا الإشعار كيفية التعامل مع المعلومات المقدّمة من خلال موقع الشركة وبوابة العملاء.":"This notice describes information submitted through the company website and customer portal."} toc={sections.map(([id,label])=>[id,label])}>
    <div className="qjsPortalNotice"><FileText size={18}/>{ar?"مسودة للمراجعة قبل تفعيل حسابات العملاء والنشر النهائي.":"Draft for review before customer accounts are enabled and the final site is published."}</div>
    {sections.map(([id,label,body])=><section key={id} id={id}><h2>{label}</h2><p>{body}</p></section>)}
    <a className="qjsDocumentLink" href="mailto:q.jordan.soft@gmail.com">q.jordan.soft@gmail.com</a>
    <button type="button" className="secondary" onClick={()=>navigate("privacy")}>{ar?"سياسة خصوصية تطبيق الحافلات المدرسية":"Smart School Bus Live privacy policy"}</button>
  </DocumentFrame>;
}
export function HelpCenter({ ar, navigate }) {
  return <DocumentFrame ar={ar} navigate={navigate} title={ar?"مركز الدعم الفني":"Support centre"} description={ar?"يمكنك التواصل مع فريق الشركة بشأن الحلول البرمجية أو طلبات عروض الأسعار أو الاستفسارات الفنية.":"Contact our team about software solutions, quotations or technical enquiries."} icon={Headphones}>
    <h2>{ar?"قنوات التواصل":"Contact channels"}</h2><SupportContacts ar={ar}/>
    <h2>{ar?"الأسئلة الشائعة":"Frequently asked questions"}</h2>
    <div className="qjsSupportFaq">
      {[[ar?"كيف أقدّم طلب عرض سعر؟":"How do I request a quotation?",ar?"انتقل إلى صفحة طلب عرض السعر وأدخل معلومات التواصل ومتطلبات المشروع.":"Open the quotation request page and provide your contact information and project requirements.","quote"],[ar?"كيف أتابع طلباتي؟":"How do I track my requests?",ar?"بعد تفعيل حسابات العملاء، يمكن متابعة الطلبات الجديدة المرتبطة بحسابك من خلال بوابة العملاء.":"Once customer accounts are activated, new requests linked to your account can be tracked in the customer portal.","account"],[ar?"كيف أطلب الدعم لتطبيق الحافلات المدرسية؟":"How do I get Smart School Bus Live support?",ar?"استخدم صفحة الدعم المخصصة للتطبيق، وأرفق وصفاً للمشكلة ومعلومات الجهاز دون مشاركة كلمة المرور.":"Use the app-specific support page and include a description of the issue and device information without sharing your password.","support"]].map(([q,a,target])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p><button type="button" className="secondary" onClick={()=>navigate(target)}>{ar?"الانتقال إلى الصفحة":"Open page"}</button></details>)}
    </div>
    <div className="qjsHelpActions"><button type="button" className="primary" onClick={()=>navigate("quote")}>{ar?"طلب عرض سعر":"Request a quotation"}</button><button type="button" className="secondary" onClick={()=>navigate("websitePrivacy")}>{ar?"خصوصية الموقع":"Website privacy notice"}</button></div>
  </DocumentFrame>;
}
