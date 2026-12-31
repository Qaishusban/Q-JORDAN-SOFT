import { useEffect, useRef, useState } from "react";
import {
  Code2,
  Briefcase,
  BarChart3,
  Boxes,
  Crown,
  Database,
  Download,
  Edit3,
  ImagePlus,
  Images,
  Moon,
  Sun,
  Menu,
  X,
  FileText,
  Gem,
  Globe2,
  Home,
  Info,
  Languages,
  Layers3,
  LayoutDashboard,
  Mail,
  MessageSquareQuote,
  MonitorSmartphone,
  Phone,
  PlusCircle,
  Rocket,
  Send,
  ServerCog,
  Smartphone,
  Users,
  UserCircle,
  Headphones,
  ArrowLeft,
  ArrowRight,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Zap,
  LockKeyhole, KeyRound, RefreshCw, LogOut, Settings, CircleCheck, CircleAlert,
} from "lucide-react";
import { supabase } from "./supabaseClient";
import "./App.css";
import { HeroShowcase, CustomerPortal, DocumentFrame, SupportContacts, WebsitePrivacy, HelpCenter } from "./PremiumExperience";

const BRAND_LOGO = `${import.meta.env.BASE_URL}logo.png`;
// The database release record is mandatory; explicit false keeps a local preview offline.
const PORTAL_CONFIGURED = import.meta.env.VITE_QJS_PORTAL_ENABLED !== "false";
const ROUTES = { home: "/", quote: "/request-quote", admin: "/admin", account: "/account", privacy: "/privacy-policy", support: "/support", websitePrivacy: "/website-privacy", help: "/help-center" };
const routePath = (page) => `${import.meta.env.BASE_URL.replace(/\/$/, "")}${ROUTES[page] || "/"}`;
export default function App() {
  const getPageFromPath = () => {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    return Object.keys(ROUTES).find(key => (routePath(key).replace(/\/+$/, "") || "/") === path) || "home";
  };

  const [page, setPage] = useState(getPageFromPath);
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name="robots"; meta.content="noindex, nofollow";
    if (page === "admin" || page === "account") document.head.append(meta);
    return ()=>meta.remove();
  }, [page]);
  useEffect(() => {
    const root = document.querySelector(".site");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const progress = root?.querySelector(".qjsScrollProgress");
    if (!root) return;
    let frame = 0;
    let scrollFrame = 0;
    let x = 0, y = 0;
    const render = () => {
      frame = 0;
      root.style.setProperty("--qjs-mx", String(x));
      root.style.setProperty("--qjs-my", String(y));
      root.style.setProperty("--qjs-light-x", (50 + x * 40) + "%");
      root.style.setProperty("--qjs-light-y", (50 + y * 40) + "%");
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
    const move = e => {
      if (motion.matches || !pointer.matches || e.pointerType !== "mouse") return;
      x = Math.max(-1, Math.min(1, e.clientX / Math.max(1, innerWidth) * 2 - 1));
      y = Math.max(-1, Math.min(1, e.clientY / Math.max(1, innerHeight) * 2 - 1));
      schedule();
    };
    const reset = () => { x = 0; y = 0; schedule(); };
    const updateProgress = () => {
      scrollFrame = 0;
      const doc = document.scrollingElement || document.documentElement;
      const range = doc.scrollHeight - doc.clientHeight;
      const fraction = range > 0 ? Math.max(0, Math.min(1, doc.scrollTop / range)) : 0;
      if (progress) progress.style.transform = `scaleX(${fraction})`;
    };
    const scheduleProgress = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress);
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(scheduleProgress) : null;
    observer?.observe(root);
    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress, { passive: true });
    scheduleProgress();
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    motion.addEventListener("change", reset);
    pointer.addEventListener("change", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      motion.removeEventListener("change", reset);
      pointer.removeEventListener("change", reset);
      window.removeEventListener("scroll", scheduleProgress);
      window.removeEventListener("resize", scheduleProgress);
      observer?.disconnect();
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const [lang, setLang] = useState(() => localStorage.getItem("qjs_lang") === "ar" ? "ar" : "en");
  useEffect(() => { localStorage.setItem("qjs_lang", lang); document.documentElement.lang = lang; }, [lang]);
  const [loading, setLoading] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [session, setSession] = useState(null);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [customerEnabled, setCustomerEnabled] = useState(false);
  const [adminNotice, setAdminNotice] = useState("");
  const [configStatus, setConfigStatus] = useState(PORTAL_CONFIGURED ? "checking" : "preview");
  const [membershipStatus, setMembershipStatus] = useState("idle");
  const [adminAccessMode, setAdminAccessMode] = useState(() => new URLSearchParams(window.location.search).get("recovery")==="1" ? "recovery" : "signin");
  const [newAdminPassword, setNewAdminPassword] = useState({password:"",confirmation:""});
  const [adminSecurityNotice, setAdminSecurityNotice] = useState("");
  const activeAdminRef = useRef(null);
  const [quoteLoad, setQuoteLoad] = useState({state:"idle",at:null});
  const quoteRequestSequence = useRef(0);
  useEffect(() => {
    // Remove the legacy client-side administrator record; it is not authorization.
    localStorage.removeItem("qjs_admin");
    if (!PORTAL_CONFIGURED) return;
    let active = true;
    (async () => {
      const {data,error} = await supabase.from("qjs_portal_settings").select("customer_enabled").eq("id",1).maybeSingle();
      if (!active) return;
      if (error || !data) {setConfigStatus("unavailable");return;}
      setConfigStatus("ready");
      setAuthConfigured(true);
      setCustomerEnabled(data.customer_enabled === true);
    })();
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, current) => {
      if (active) {
        // Clear administrative data synchronously for every identity change.
        if (activeAdminRef.current && activeAdminRef.current !== current?.user?.id) {
          activeAdminRef.current=null;
          quoteRequestSequence.current++;
          setAdmin(null);setQuotes([]);setQuoteLoad({state:"idle",at:null});
        }
        setSession(current || null);
        if (_event==="PASSWORD_RECOVERY" && window.location.pathname.replace(/\/+$/,"") === routePath("admin")) setAdminAccessMode("recovery");
      }
    });
    return () => {active=false;subscription.unsubscribe();};
  }, []);
  useEffect(() => {
    let active=true;
    activeAdminRef.current=null;
    quoteRequestSequence.current++;
    setAdmin(null);
    setQuotes([]);
    setQuoteLoad({state:"idle",at:null});
    if (!authConfigured || !session?.user?.id) {setMembershipStatus("idle");return;}
    setMembershipStatus("checking");
    supabase.from("qjs_website_admins").select("user_id").eq("user_id",session.user.id).maybeSingle()
      .then(({data,error})=>{
        if (!active) return;
        if (!error && data && data.user_id===session.user.id) {
          activeAdminRef.current=data.user_id;
          setAdmin({id:data.user_id,email:session.user.email});
          setMembershipStatus("verified");
        } else setMembershipStatus(error?"error":"denied");
      });
    return ()=>{active=false;};
  }, [authConfigured,session?.user?.id]);
  const [adminSection, setAdminSection] = useState("qjs-admin-overview");
  const [adminContentSearch, setAdminContentSearch] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const [quotes, setQuotes] = useState([]);
  const [quoteSearch, setQuoteSearch] = useState("");
  const [quoteStatusFilter, setQuoteStatusFilter] = useState("");
  const filteredQuotes = quotes.filter(q => (!quoteStatusFilter || (q.status || "new") === quoteStatusFilter) && [q.full_name,q.email,q.phone,q.project_type,q.message].filter(Boolean).join(" ").toLowerCase().includes(quoteSearch.trim().toLowerCase()));
  const [dbProjects, setDbProjects] = useState([]);
  const [dbServices, setDbServices] = useState([]);
  const [dbPackages, setDbPackages] = useState([]);
  const [footer, setFooter] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("qjs_theme") || "light");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [screenshots, setScreenshots] = useState([]);
  const [screenshotForm, setScreenshotForm] = useState({
    project_id: "",
    title_en: "",
    title_ar: "",
    description_en: "",
    description_ar: "",
    sort_order: 0,
    image: null,
  });

  const [selectedProject, setSelectedProject] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(null);
  useEffect(() => { setGalleryIndex(null); }, [selectedProject]);
  const [portfolioSearch, setPortfolioSearch] = useState("");
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  useEffect(() => { setDemoPlaying(false); setDemoStep(0); }, [selectedProject]);
  useEffect(() => { if (!demoPlaying) return; const timer = window.setInterval(() => setDemoStep(step => (step + 1) % 3), 3500); return () => window.clearInterval(timer); }, [demoPlaying]);
  const [portfolioCategory, setPortfolioCategory] = useState("");
  useEffect(() => {
    if (!selectedProject) return;
    const previousOverflow = document.body.style.overflow;
    const onKey = (event) => { if (event.key === "Escape") { if (galleryIndex !== null) setGalleryIndex(null); else setSelectedProject(null); } };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKey); };
  }, [selectedProject, galleryIndex]);
  const [openAdminForm, setOpenAdminForm] = useState("");
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [editingPackageId, setEditingPackageId] = useState(null);

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    project_type: "Website",
    message: "",
  });

  const [adminLogin, setAdminLogin] = useState({ email: "", password: "" });

  const emptyProject = {
    title_en: "",
    title_ar: "",
    category_en: "",
    category_ar: "",
    description_en: "",
    description_ar: "",
    details_en: "",
    details_ar: "",
    technologies_en: "",
    technologies_ar: "",
    features_en: "",
    features_ar: "",
    app_url: "",
    image: null,
  };

  const emptyService = {
    title_en: "",
    title_ar: "",
    description_en: "",
    description_ar: "",
  };

  const emptyPackage = {
    title_en: "",
    title_ar: "",
    price: "",
    description_en: "",
    description_ar: "",
    features_en: "",
    features_ar: "",
  };

  const emptyFooter = {
    phone: "",
    email: "",
    whatsapp: "",
    facebook: "",
    instagram: "",
    linkedin: "",
    address_en: "",
    address_ar: "",
  };

  const [projectForm, setProjectForm] = useState(emptyProject);
  const [serviceForm, setServiceForm] = useState(emptyService);
  const [packageForm, setPackageForm] = useState(emptyPackage);
  const [footerForm, setFooterForm] = useState(emptyFooter);

  const isAr = lang === "ar";

  const t = {
    en: {
      studio: "Software development studio",
      navHome: "Home",
      navQuote: "Request a quotation",
      navAdmin: "Admin",
      navServices: "Services",
      navPortfolio: "Portfolio",
      navAbout: "About",
      navContact: "Contact",
      badge: "Modern Software Solutions",
      heroTitle: "Integrated software solutions",
      heroWow: "Designed for business growth",
      heroText:
        "Q Jordan Soft develops websites, mobile applications, management dashboards and integrated business systems tailored to organisational requirements.",
      quoteBtn: "Request a quotation",
      adminBtn: "Administration",
      command: "Business Command Center",
      quoteRequests: "Quotation requests",
      totalQuoteRequests: "Total quote requests",
      projects: "Projects",
      activeProjects: "Active projects",
      clients: "Clients",
      registeredClients: "Registered clients",
      servicesTitle: "Our software services",
      servicesKicker: "OUR SERVICES",
      portfolioBadge: "Our Work",
      portfolioTitle: "Software solutions portfolio",
      portfolioText: "Explore our software solutions across industries and business functions.",
      viewProject: "View Project",
      close: "Close",
      technologies: "Technologies",
      features: "Features",
      projectDetails: "Project Details",
      contactUs: "Request Similar Project",
      downloadApp: "Download App",
      packagesTitle: "Service Packages",
      packagesText: "Explore the available service packages and request a tailored quotation.",
      whyBadge: "WHY Q JORDAN SOFT",
      whyTitle: "Our development approach",
      whyText:
        "We prioritise usability, maintainability, performance and scalable architecture in every solution.",
      quotePageBadge: "Request a quotation",
      quotePageTitle: "Provide your project requirements and contact details so our team can review your needs and prepare a tailored quotation.",
      quotePageText: "",
      name: "Full Name / Company Name",
      email: "Email",
      phone: "Phone Number",
      idea: "Project requirements",
      submit: "Submit Quote Request",
      adminTitle: "Administration",
      adminText: "",
      password: "Password",
      adminLogin: "Administrator sign-in",
      logout: "Sign out",
      invalidLogin: "Unable to sign in. Verify your credentials.",
      noQuotes: "No quote requests yet.",
      addProject: "Project",
      addService: "Service",
      addPackage: "Offer Package",
      editFooter: "Footer & Contact",
      save: "Save",
      update: "Update",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      status: "Status",
      statusNew: "New",
      statusContacted: "Contacted",
      statusApproved: "Approved",
      statusRejected: "Rejected",
      projectTitleEn: "Project Title - English",
      projectTitleAr: "Project Title - Arabic",
      projectCategoryEn: "Category - English",
      projectCategoryAr: "Category - Arabic",
      projectDescriptionEn: "Short Description - English",
      projectDescriptionAr: "Short Description - Arabic",
      projectDetailsEn: "Project Details - English",
      projectDetailsAr: "Project Details - Arabic",
      projectTechnologiesEn: "Technologies - English, comma separated",
      projectTechnologiesAr: "Technologies - Arabic, comma separated",
      projectFeaturesEn: "Features - English, comma separated",
      projectFeaturesAr: "Features - Arabic, comma separated",
      appUrl: "App Download URL",
      serviceTitleEn: "Service Title - English",
      serviceTitleAr: "Service Title - Arabic",
      serviceDescriptionEn: "Service Description - English",
      serviceDescriptionAr: "Service Description - Arabic",
      packageTitleEn: "Package Title - English",
      packageTitleAr: "Package Title - Arabic",
      packagePrice: "Package Price",
      packageDescriptionEn: "Package Description - English",
      packageDescriptionAr: "Package Description - Arabic",
      packageFeaturesEn: "Features - English, comma separated",
      packageFeaturesAr: "Features - Arabic, comma separated",
      quoteContact: "Contact",
      quoteProject: "Project",
      quoteMessage: "Message",
      callClient: "Call",
      emailClient: "Email",
      footerPhone: "Phone",
      footerEmail: "Email",
      footerWhatsapp: "WhatsApp",
      footerFacebook: "Facebook",
      footerInstagram: "Instagram",
      footerLinkedin: "LinkedIn",
      footerAddressEn: "Address - English",
      footerAddressAr: "Address - Arabic",
      rights: "© 2026 Q JORDAN SOFT — All Rights Reserved",
      darkMode: "Dark Mode",
      lightMode: "Light Mode",
      addScreenshots: "Project Screenshots",
      screenshotsTitle: "Project Screenshots",
      screenshotsText: "A visual tour that explains the main screens and features inside the system.",
      noScreenshots: "No screenshots added yet.",
      selectProject: "Select Project",
      screenshotTitleEn: "Screenshot Title - English",
      screenshotTitleAr: "Screenshot Title - Arabic",
      screenshotDescriptionEn: "Screenshot Description - English",
      screenshotDescriptionAr: "Screenshot Description - Arabic",
      screenshotOrder: "Display Order",
      screenshotImage: "Screenshot Image",
      uploadScreenshot: "Upload Screenshot",
      deleteScreenshot: "Delete Screenshot",
      privacyPolicy: "Privacy Policy",
      supportCenter: "Support Center",
      privacyTitle: "Smart School Bus Live Privacy Policy",
      privacyUpdated: "Effective date: July 17, 2026",
      privacyIntro:
        "Q Jordan Soft respects your privacy. This policy explains how Smart School Bus Live collects, uses, stores, and protects information when schools, parents, drivers, teachers, and administrators use the service.",
      supportTitle: "Smart School Bus Live Support",
      supportIntro:
        "Need help with your account, school connection, notifications, or live bus tracking? Contact Q Jordan Soft and include your school name, user role, and a short description of the issue.",
      backHome: "Back to Home",
    },
    ar: {
      studio: "تطوير الحلول البرمجية",
      navHome: "الرئيسية",
      navQuote: "طلب عرض سعر",
      navAdmin: "الإدارة",
      navServices: "الخدمات",
      navPortfolio: "الأعمال",
      navAbout: "من نحن",
      navContact: "تواصل معنا",
      badge: "حلول برمجية عصرية",
      heroTitle: "حلول برمجية احترافية",
      heroWow: "مصممة لنمو أعمالك بثقة",
      heroText:
        "تطوّر Q Jordan Soft مواقع إلكترونية وتطبيقات للهواتف الذكية ولوحات تحكم وأنظمة أعمال متكاملة وفق متطلبات المنشآت.",
      quoteBtn: "اطلب عرض سعر",
      adminBtn: "لوحة الإدارة",
      command: "مركز إدارة الأعمال",
      quoteRequests: "طلبات عروض الأسعار",
      totalQuoteRequests: "إجمالي طلبات العروض",
      projects: "المشاريع",
      activeProjects: "مشاريع فعالة",
      clients: "العملاء",
      registeredClients: "عملاء مسجلين",
      servicesTitle: "خدمات التطوير البرمجي",
      servicesKicker: "خدماتنا",
      portfolioBadge: "أعمالنا",
      portfolioTitle: "محفظة الحلول البرمجية",
      portfolioText: "تعرّف على الحلول البرمجية المصممة لمختلف القطاعات والعمليات.",
      viewProject: "عرض المشروع",
      close: "إغلاق",
      technologies: "التقنيات المستخدمة",
      features: "خصائص المشروع",
      projectDetails: "تفاصيل المشروع",
      contactUs: "طلب مشروع مماثل",
      downloadApp: "تنزيل التطبيق",
      packagesTitle: "عروض وباقات الخدمات",
      packagesText: "اطّلع على باقات الخدمات المتاحة واطلب عرض سعر مخصصاً.",
      whyBadge: "لماذا Q JORDAN SOFT",
      whyTitle: "منهجية التطوير",
      whyText: "نعتمد منهجية تطوير تركز على سهولة الاستخدام والأداء واستدامة الحلول وقابليتها للتوسع.",
      quotePageBadge: "طلب عرض سعر",
      quotePageTitle: "قدّم متطلبات مشروعك وبيانات التواصل، ليتمكن فريقنا من دراسة احتياجاتك وإعداد عرض سعر مخصص.",
      quotePageText: "",
      name: "الاسم الكامل / اسم الشركة",
      email: "البريد الإلكتروني",
      phone: "رقم الهاتف",
      idea: "متطلبات المشروع",
      submit: "إرسال طلب عرض السعر",
      adminTitle: "لوحة تحكم الإدارة",
      adminText: "",
      password: "كلمة المرور",
      adminLogin: "دخول الإدارة",
      logout: "تسجيل الخروج",
      invalidLogin: "بيانات الدخول غير صحيحة",
      noQuotes: "لا توجد طلبات عروض أسعار حتى الآن.",
      addProject: "مشروع",
      addService: "خدمة",
      addPackage: "عرض / باقة",
      editFooter: "تذييل الموقع ومعلومات التواصل",
      save: "حفظ",
      update: "تعديل",
      cancel: "إلغاء",
      delete: "حذف",
      edit: "تعديل",
      status: "الحالة",
      statusNew: "جديد",
      statusContacted: "تم التواصل",
      statusApproved: "مقبول",
      statusRejected: "مرفوض",
      projectTitleEn: "اسم المشروع باللغة الإنجليزية",
      projectTitleAr: "اسم المشروع باللغة العربية",
      projectCategoryEn: "تصنيف المشروع باللغة الإنجليزية",
      projectCategoryAr: "تصنيف المشروع باللغة العربية",
      projectDescriptionEn: "وصف مختصر باللغة الإنجليزية",
      projectDescriptionAr: "وصف مختصر باللغة العربية",
      projectDetailsEn: "تفاصيل المشروع باللغة الإنجليزية",
      projectDetailsAr: "تفاصيل المشروع باللغة العربية",
      projectTechnologiesEn: "التقنيات باللغة الإنجليزية مفصولة بفاصلة",
      projectTechnologiesAr: "التقنيات باللغة العربية مفصولة بفاصلة",
      projectFeaturesEn: "الخصائص باللغة الإنجليزية مفصولة بفاصلة",
      projectFeaturesAr: "الخصائص باللغة العربية مفصولة بفاصلة",
      appUrl: "رابط تنزيل التطبيق",
      serviceTitleEn: "اسم الخدمة باللغة الإنجليزية",
      serviceTitleAr: "اسم الخدمة باللغة العربية",
      serviceDescriptionEn: "وصف الخدمة باللغة الإنجليزية",
      serviceDescriptionAr: "وصف الخدمة باللغة العربية",
      packageTitleEn: "اسم الباقة باللغة الإنجليزية",
      packageTitleAr: "اسم الباقة باللغة العربية",
      packagePrice: "سعر الباقة",
      packageDescriptionEn: "وصف الباقة باللغة الإنجليزية",
      packageDescriptionAr: "وصف الباقة باللغة العربية",
      packageFeaturesEn: "خصائص الباقة باللغة الإنجليزية مفصولة بفاصلة",
      packageFeaturesAr: "خصائص الباقة باللغة العربية مفصولة بفاصلة",
      quoteContact: "التواصل",
      quoteProject: "المشروع",
      quoteMessage: "الرسالة",
      callClient: "اتصال",
      emailClient: "بريد إلكتروني",
      footerPhone: "رقم الهاتف",
      footerEmail: "البريد الإلكتروني",
      footerWhatsapp: "واتساب",
      footerFacebook: "فيسبوك",
      footerInstagram: "إنستغرام",
      footerLinkedin: "لينكدإن",
      footerAddressEn: "العنوان باللغة الإنجليزية",
      footerAddressAr: "العنوان باللغة العربية",
      rights: "© 2026 Q JORDAN SOFT — جميع الحقوق محفوظة",
      darkMode: "الوضع الداكن",
      lightMode: "الوضع الفاتح",
      addScreenshots: "لقطات شاشة المشروع",
      screenshotsTitle: "صور وشاشات المشروع",
      screenshotsText: "جولة مرئية توضّح أهم الشاشات والخصائص داخل النظام.",
      noScreenshots: "لم تُضف لقطات شاشة بعد.",
      selectProject: "اختر المشروع",
      screenshotTitleEn: "عنوان لقطة الشاشة باللغة الإنجليزية",
      screenshotTitleAr: "عنوان لقطة الشاشة باللغة العربية",
      screenshotDescriptionEn: "وصف الصورة باللغة الإنجليزية",
      screenshotDescriptionAr: "وصف الصورة باللغة العربية",
      screenshotOrder: "ترتيب العرض",
      screenshotImage: "صورة الشاشة",
      uploadScreenshot: "رفع الصورة",
      deleteScreenshot: "حذف الصورة",
      privacyPolicy: "سياسة الخصوصية",
      supportCenter: "مركز الدعم",
      privacyTitle: "سياسة خصوصية Smart School Bus Live",
      privacyUpdated: "تاريخ السريان: 17 يوليو 2026",
      privacyIntro:
        "تحترم Q Jordan Soft خصوصيتك. توضّح هذه السياسة كيفية جمع واستخدام وتخزين وحماية المعلومات عند استخدام المدارس وأولياء الأمور والسائقين والمعلمين والإداريين لخدمة Smart School Bus Live.",
      supportTitle: "دعم Smart School Bus Live",
      supportIntro:
        "هل تحتاج مساعدة في الحساب، ربط المدرسة، الإشعارات، أو التتبع المباشر للحافلة؟ تواصل مع Q Jordan Soft واذكر اسم المدرسة ونوع المستخدم ووصفًا مختصرًا للمشكلة.",
      backHome: "العودة إلى الصفحة الرئيسية",
    },
  };

  const content = t[lang];

  const splitList = (value) =>
    (value || "").split(",").map((item) => item.trim()).filter(Boolean);

  const getText = (item, base) => {
    if (!item) return "";
    if (isAr) return item[`${base}_ar`] || item[base] || item[`${base}_en`] || "";
    return item[`${base}_en`] || item[base] || item[`${base}_ar`] || "";
  };

  const getList = (item, base) => {
    if (!item) return [];
    if (isAr) return item[`${base}_ar`] || item[base] || item[`${base}_en`] || [];
    return item[`${base}_en`] || item[base] || item[`${base}_ar`] || [];
  };

  const fetchQuotes = async () => {
    if (!admin || !authConfigured || activeAdminRef.current!==admin.id) return;
    const seq=++quoteRequestSequence.current;
    const owner=admin.id;
    setQuoteLoad(v=>({...v,state:"loading"}));
    try {
      const { data, error } = await supabase
        .from("quote_requests").select("*").order("created_at", {ascending:false});
      if (seq!==quoteRequestSequence.current || activeAdminRef.current!==owner) return;
      if(error) {setQuoteLoad(v=>({...v,state:"error"}));return;}
      setQuotes(data||[]);
      setQuoteLoad({state:"ready",at:new Date()});
    } catch {
      if(seq===quoteRequestSequence.current && activeAdminRef.current===owner) setQuoteLoad(v=>({...v,state:"error"}));
    }
  };

  const fetchProjects = async () => {
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error) setDbProjects(data || []);
  };

  const fetchServices = async () => {
    const { data, error } = await supabase
      .from("services")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error) setDbServices(data || []);
  };

  const fetchPackages = async () => {
    const { data, error } = await supabase
      .from("packages")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error) setDbPackages(data || []);
  };

  const fetchFooter = async () => {
    const { data } = await supabase
      .from("footer_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (data) {
      setFooter(data);
      setFooterForm({
        phone: data.phone || "",
        email: data.email || "",
        whatsapp: data.whatsapp || "",
        facebook: data.facebook || "",
        instagram: data.instagram || "",
        linkedin: data.linkedin || "",
        address_en: data.address_en || "",
        address_ar: data.address_ar || "",
      });
    }
  };

  const fetchScreenshots = async (projectId) => {
    if (!projectId) {
      setScreenshots([]);
      return;
    }

    const { data, error } = await supabase
      .from("project_screenshots")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!error) setScreenshots(data || []);
  };


  useEffect(() => {
    localStorage.setItem("qjs_theme", theme);
  }, [theme]);

  useEffect(() => {
    const handlePopState = () => setPage(getPageFromPath());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    fetchProjects();
    fetchServices();
    fetchPackages();
    fetchFooter();

  }, []);
  useEffect(() => {
    if (!admin || !authConfigured || page!=="admin" || adminAccessMode==="recovery") return;
    fetchQuotes();
    const onFocus=()=>fetchQuotes();
    window.addEventListener("focus",onFocus);
    const timer=window.setInterval(()=>{if(document.visibilityState==="visible")fetchQuotes();},45000);
    return ()=>{window.removeEventListener("focus",onFocus);window.clearInterval(timer);};
  }, [admin, authConfigured, page, adminAccessMode]);

  const submitQuote = async (e) => {
    e.preventDefault();
    if (!authConfigured) return;

    if (!formData.full_name || !formData.email || !formData.phone) {
      alert(isAr ? "يرجى تعبئة الحقول المطلوبة" : "Please fill required fields");
      return;
    }

    try {
      setLoading(true);

      const { error } = await supabase.from("quote_requests").insert([
        {
          ...formData,
          status: "new",
        },
      ]);

      if (error) throw error;

      alert(isAr ? "تم إرسال طلب عرض السعر بنجاح" : "Quote request submitted successfully");
      setFormData({ full_name: "", email: "", phone: "", project_type: "Website", message: "" });
      if (admin) fetchQuotes();
    } catch (err) {
      alert(isAr ? "تعذّر إرسال الطلب. يرجى إعادة المحاولة لاحقاً." : "The request could not be submitted. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const updateQuoteStatus = async (id, status) => {
    if (!admin || activeAdminRef.current!==admin.id || loading) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from("quote_requests")
        .update({ status }).eq("id", id).select("id,status").maybeSingle();
      if (error || !data) throw new Error("not_updated");
      await fetchQuotes();
    } catch {
      alert(isAr?"تعذر تحديث حالة الطلب. يرجى تحديث القائمة والتحقق من الصلاحيات.":"The request status could not be updated. Refresh and check your permissions.");
    } finally {setLoading(false);}
  };

  const loginAdmin = async (e) => {
    e.preventDefault();
    if (!authConfigured || loading) return;
    setLoading(true);
    setAdminNotice("");
    try {
      const {data,error} = await supabase.auth.signInWithPassword({email:adminLogin.email.trim(),password:adminLogin.password});
      if (error || !data.user) throw new Error("auth");
      const membership = await supabase.from("qjs_website_admins").select("user_id").eq("user_id",data.user.id).maybeSingle();
      if (membership.error || !membership.data || membership.data.user_id!==data.user.id) {
        await supabase.auth.signOut({scope:"local"});
        setAdmin(null);
        setAdminNotice(isAr ? "هذا الحساب غير مخوّل بالوصول إلى الإدارة." : "This account is not authorised to access administration.");
        return;
      }
      setAdminLogin({email:"",password:""});
      activeAdminRef.current=membership.data.user_id;
      setMembershipStatus("verified");
      setAdmin({id:membership.data.user_id,email:data.user.email});
    } catch {
      setAdminNotice(content.invalidLogin);
    } finally {
      setLoading(false);
      setAdminLogin(v=>({...v,password:""}));
    }
  };

  const requestAdminRecovery = async (e) => {
    e.preventDefault();
    if (!authConfigured || loading) return;
    setLoading(true);setAdminNotice("");
    try {
      const redirectTo=window.location.origin+routePath("admin")+"?recovery=1";
      const {error}=await supabase.auth.resetPasswordForEmail(adminLogin.email.trim(),{redirectTo});
      if(error) throw error;
      setAdminNotice(isAr?"إذا كان البريد مسجلاً ومصرحاً بالإرسال، ستصلك رسالة الاستعادة. تحقق من البريد غير المرغوب فيه.":"If email delivery is configured and the address is registered, a recovery link will arrive. Check your spam folder.");
    } catch {
      setAdminNotice(isAr?"تعذر إرسال طلب الاستعادة الآن. يرجى المحاولة لاحقاً أو التواصل مع مسؤول النظام.":"Recovery could not be requested. Try again later or contact the system administrator.");
    } finally {setLoading(false);}
  };
  const logoutAdmin=async()=>{
    setLoading(true);
    setAdminSecurityNotice("");
    try {
      const {error}=await supabase.auth.signOut({scope:"local"});
      if(error) throw error;
      activeAdminRef.current=null;quoteRequestSequence.current++;
      setAdmin(null);setSession(null);setQuotes([]);setQuoteLoad({state:"idle",at:null});
      setAdminSection("qjs-admin-overview");setOpenAdminForm("");setAdminAccessMode("signin");
      setAdminLogin({email:"",password:""});setAdminNotice("");setNewAdminPassword({password:"",confirmation:""});
      window.history.replaceState({}, "", routePath("admin"));
    } catch {setAdminSecurityNotice(isAr?"تعذر تسجيل الخروج. يرجى إعادة المحاولة.":"Unable to sign out. Please try again.");}
    finally{setLoading(false);}
  };
  const saveAdminPassword=async(e)=>{
    e.preventDefault();
    if(!admin || !authConfigured || membershipStatus!=="verified" || loading) return;
    if(newAdminPassword.password.length<12 || newAdminPassword.password!==newAdminPassword.confirmation) {
      setAdminSecurityNotice(isAr?"استخدم 12 حرفاً على الأقل وتأكد من تطابق كلمتي المرور.":"Use at least 12 characters and ensure both passwords match.");return;
    }
    setLoading(true);setAdminSecurityNotice("");
    try {
      const {error}=await supabase.auth.updateUser({password:newAdminPassword.password});
      if(error) throw error;
      setNewAdminPassword({password:"",confirmation:""});
      if(adminAccessMode==="recovery"){
        setAdminAccessMode("signin");window.history.replaceState({}, "", routePath("admin"));
      }
      setAdminSecurityNotice(isAr?"تم تحديث كلمة المرور بنجاح.":"Password updated successfully.");
    } catch {setAdminSecurityNotice(isAr?"تعذر تغيير كلمة المرور. قد يلزم تسجيل الدخول أو التحقق مرة أخرى.":"Password could not be changed. You may need to sign in or verify again.");}
    finally{setLoading(false);}
  };

  const uploadProjectImage = async () => {
    if (!projectForm.image) return "";
    const fileExt = projectForm.image.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("projects-1")
      .upload(fileName, projectForm.image);

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from("projects-1").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const uploadScreenshotImage = async () => {
    if (!screenshotForm.image) return "";
    const fileExt = screenshotForm.image.name.split(".").pop();
    const fileName = `${screenshotForm.project_id}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("project-screenshots")
      .upload(fileName, screenshotForm.image);

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from("project-screenshots").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const saveScreenshot = async (e) => {
    e.preventDefault();

    if (!screenshotForm.project_id || !screenshotForm.image) {
      alert(isAr ? "يرجى اختيار المشروع والصورة" : "Please select a project and an image");
      return;
    }

    try {
      setLoading(true);
      const imageUrl = await uploadScreenshotImage();

      const payload = {
        project_id: screenshotForm.project_id,
        image_url: imageUrl,
        title_en: screenshotForm.title_en,
        title_ar: screenshotForm.title_ar,
        description_en: screenshotForm.description_en,
        description_ar: screenshotForm.description_ar,
        sort_order: Number(screenshotForm.sort_order || 0),
      };

      const { error } = await supabase.from("project_screenshots").insert([payload]);
      if (error) throw error;

      setScreenshotForm({
        project_id: screenshotForm.project_id,
        title_en: "",
        title_ar: "",
        description_en: "",
        description_ar: "",
        sort_order: 0,
        image: null,
      });

      fetchScreenshots(screenshotForm.project_id);
      alert(isAr ? "تم رفع صورة الشرح بنجاح" : "Screenshot uploaded successfully");
    } catch (err) {
      alert(isAr ? `حدث خطأ: ${err.message}` : `Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const deleteScreenshot = async (id, projectId) => {
    if (!confirm(isAr ? "هل تريد حذف هذه الصورة؟" : "Delete this screenshot?")) return;

    const { error } = await supabase.from("project_screenshots").delete().eq("id", id);

    if (error) {
      alert(error.message);
      return;
    }

    fetchScreenshots(projectId);
  };


  const saveProject = async (e) => {
    e.preventDefault();

    if (!projectForm.title_en || !projectForm.title_ar) {
      alert(isAr ? "يرجى إدخال اسم المشروع باللغتين" : "Please enter project title in both languages");
      return;
    }

    try {
      setLoading(true);
      const imageUrl = await uploadProjectImage();

      const payload = {
        title: projectForm.title_en,
        category: projectForm.category_en,
        description: projectForm.description_en,
        title_en: projectForm.title_en,
        title_ar: projectForm.title_ar,
        category_en: projectForm.category_en,
        category_ar: projectForm.category_ar,
        description_en: projectForm.description_en,
        description_ar: projectForm.description_ar,
        details_en: projectForm.details_en,
        details_ar: projectForm.details_ar,
        technologies_en: projectForm.technologies_en,
        technologies_ar: projectForm.technologies_ar,
        features_en: splitList(projectForm.features_en),
        features_ar: splitList(projectForm.features_ar),
        app_url: projectForm.app_url,
      };

      if (imageUrl) payload.image_url = imageUrl;

      const query = editingProjectId
        ? supabase.from("projects").update(payload).eq("id", editingProjectId)
        : supabase.from("projects").insert([payload]);

      const { error } = await query;
      if (error) throw error;

      setProjectForm(emptyProject);
      setEditingProjectId(null);
      setOpenAdminForm("");
      fetchProjects();
    } catch (err) {
      alert(isAr ? `حدث خطأ: ${err.message}` : `Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const saveService = async (e) => {
    e.preventDefault();

    if (!serviceForm.title_en || !serviceForm.title_ar) {
      alert(isAr ? "يرجى إدخال اسم الخدمة باللغتين" : "Please enter service title in both languages");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        title: serviceForm.title_en,
        description: serviceForm.description_en,
        title_en: serviceForm.title_en,
        title_ar: serviceForm.title_ar,
        description_en: serviceForm.description_en,
        description_ar: serviceForm.description_ar,
      };

      const query = editingServiceId
        ? supabase.from("services").update(payload).eq("id", editingServiceId)
        : supabase.from("services").insert([payload]);

      const { error } = await query;
      if (error) throw error;

      setServiceForm(emptyService);
      setEditingServiceId(null);
      setOpenAdminForm("");
      fetchServices();
    } catch (err) {
      alert(isAr ? `حدث خطأ: ${err.message}` : `Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const savePackage = async (e) => {
    e.preventDefault();

    if (!packageForm.title_en || !packageForm.title_ar || !packageForm.price) {
      alert(isAr ? "يرجى إدخال اسم الباقة باللغتين والسعر" : "Please enter package title in both languages and price");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        title: packageForm.title_en,
        price: packageForm.price,
        description: packageForm.description_en,
        features: splitList(packageForm.features_en),
        title_en: packageForm.title_en,
        title_ar: packageForm.title_ar,
        description_en: packageForm.description_en,
        description_ar: packageForm.description_ar,
        features_en: splitList(packageForm.features_en),
        features_ar: splitList(packageForm.features_ar),
      };

      const query = editingPackageId
        ? supabase.from("packages").update(payload).eq("id", editingPackageId)
        : supabase.from("packages").insert([payload]);

      const { error } = await query;
      if (error) throw error;

      setPackageForm(emptyPackage);
      setEditingPackageId(null);
      setOpenAdminForm("");
      fetchPackages();
    } catch (err) {
      alert(isAr ? `حدث خطأ: ${err.message}` : `Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const saveFooter = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      const { error } = await supabase
        .from("footer_settings")
        .upsert([{ id: 1, ...footerForm, updated_at: new Date().toISOString() }]);

      if (error) throw error;

      setOpenAdminForm("");
      fetchFooter();
    } catch (err) {
      alert(isAr ? `حدث خطأ: ${err.message}` : `Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const deleteRow = async (table, id, refresh) => {
    if (!confirm(isAr ? "هل أنت متأكد من الحذف؟" : "Are you sure you want to delete?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) {
      alert(error.message);
      return;
    }
    refresh();
  };

  const editProject = (project) => {
    setEditingProjectId(project.id);
    setProjectForm({
      title_en: project.title_en || project.title || "",
      title_ar: project.title_ar || "",
      category_en: project.category_en || project.category || "",
      category_ar: project.category_ar || "",
      description_en: project.description_en || project.description || "",
      description_ar: project.description_ar || "",
      details_en: project.details_en || "",
      details_ar: project.details_ar || "",
      technologies_en: project.technologies_en || "",
      technologies_ar: project.technologies_ar || "",
      features_en: (project.features_en || project.features || []).join(", "),
      features_ar: (project.features_ar || []).join(", "),
      app_url: project.app_url || "",
      image: null,
    });
    setOpenAdminForm("project");
  };

  const editService = (service) => {
    setEditingServiceId(service.id);
    setServiceForm({
      title_en: service.title_en || service.title || "",
      title_ar: service.title_ar || "",
      description_en: service.description_en || service.description || "",
      description_ar: service.description_ar || "",
    });
    setOpenAdminForm("service");
  };

  const editPackage = (pkg) => {
    setEditingPackageId(pkg.id);
    setPackageForm({
      title_en: pkg.title_en || pkg.title || "",
      title_ar: pkg.title_ar || "",
      price: pkg.price || "",
      description_en: pkg.description_en || pkg.description || "",
      description_ar: pkg.description_ar || "",
      features_en: (pkg.features_en || pkg.features || []).join(", "),
      features_ar: (pkg.features_ar || []).join(", "),
    });
    setOpenAdminForm("package");
  };

  const defaultServices = [
    {
      icon: Code2,
      title_en: "Custom Software",
      title_ar: "برمجة أنظمة خاصة",
      description_en: "Custom software systems built around your business needs.",
      description_ar: "أنظمة برمجية مخصصة حسب طبيعة عملك.",
    },
    {
      icon: MonitorSmartphone,
      title_en: "Mobile Apps",
      title_ar: "تطبيقات الهواتف الذكية",
      description_en: "Modern Android and iOS applications with premium UI.",
      description_ar: "تطبيقات Android و iOS بتصميم احترافي.",
    },
    {
      icon: LayoutDashboard,
      title_en: "Administration dashboards",
      title_ar: "لوحات تحكم",
      description_en: "Dashboards to manage clients, orders, and content.",
      description_ar: "لوحات تحكم لإدارة العملاء والطلبات والمحتوى.",
    },
  ];

  const fallbackProjects = [
    {
      icon: MonitorSmartphone,
      tag: isAr ? "نسخة توضيحية" : "Demonstration version",
      title_en: "Smart School Bus",
      title_ar: "تطبيق الحافلة المدرسية الذكية",
      category_en: "Demonstration version",
      category_ar: "نسخة توضيحية",
      description_en: "School bus tracking app with notifications, roles, and live maps.",
      description_ar: "تطبيق تتبع الحافلات المدرسية مع إشعارات فورية، صلاحيات، وخرائط مباشرة.",
      details_en: "A full smart transportation platform for schools.",
      details_ar: "منصة نقل ذكية كاملة للمدارس.",
      technologies_en: "React Native, Supabase, Maps, Notifications",
      technologies_ar: "React Native, Supabase, خرائط, إشعارات",
      features_en: ["Live tracking", "Push notifications", "Admin dashboard"],
      features_ar: ["تتبع مباشر", "إشعارات فورية", "لوحة تحكم"],
    },
    {
      icon: Database,
      tag: isAr ? "نظام أعمال" : "Business System",
      title_en: "Pharma Ordering System",
      title_ar: "نظام طلبات الأدوية",
      category_en: "Business System",
      category_ar: "نظام أعمال",
      description_en: "Medicine ordering system with invoices, tracking, and approvals.",
      description_ar: "نظام طلبات أدوية للصيدليات والمصانع مع فواتير وتتبع وموافقات.",
      details_en: "A B2B ordering and approval system for pharmacies and factories.",
      details_ar: "نظام طلبات وموافقات بين الصيدليات والمصانع.",
      technologies_en: "React, Supabase, Dashboard",
      technologies_ar: "React, Supabase, لوحة تحكم",
      features_en: ["Orders", "Invoices", "Approvals"],
      features_ar: ["طلبات", "فواتير", "موافقات"],
    },
  ];

  const catalogProjects = [{ catalogKey: "school", icon: Users, title_en: "Q.School ERP", title_ar: "نظام إدارة المدارس", category_en: "Education", category_ar: "التعليم", description_en: "School administration and academic operations.", description_ar: "إدارة المدارس والعمليات الأكاديمية.", details_en: "School administration and academic operations.", details_ar: "إدارة المدارس والعمليات الأكاديمية.", features_en: [], features_ar: [] },
    { catalogKey: "bayan", icon: BarChart3, title_en: "AL-BAYAN ERP", title_ar: "نظام البيان ERP", category_en: "Business", category_ar: "الأعمال", description_en: "Business and accounting management platform.", description_ar: "منصة إدارة الأعمال والمحاسبة.", details_en: "Business and accounting management platform.", details_ar: "منصة إدارة الأعمال والمحاسبة.", features_en: [], features_ar: [] },
    { catalogKey: "pr", icon: FileText, title_en: "PR Platform", title_ar: "منصة طلبات الشراء", category_en: "Procurement", category_ar: "المشتريات", description_en: "Purchase requests, approvals and purchase orders.", description_ar: "طلبات الشراء والموافقات وأوامر الشراء.", details_en: "Purchase requests, approvals and purchase orders.", details_ar: "طلبات الشراء والموافقات وأوامر الشراء.", features_en: [], features_ar: [] },
    { catalogKey: "inventory", icon: Boxes, title_en: "Inventory Management", title_ar: "إدارة المخزون", category_en: "Operations", category_ar: "العمليات", description_en: "Inventory and warehouse management project.", description_ar: "مشروع إدارة المخزون والمستودعات.", details_en: "Inventory and warehouse management project.", details_ar: "مشروع إدارة المخزون والمستودعات.", features_en: [], features_ar: [] },
    { catalogKey: "flow", icon: Layers3, title_en: "FlowTrack", title_ar: "فلو تراك", category_en: "Operations", category_ar: "العمليات", description_en: "Workflow management project.", description_ar: "مشروع إدارة سير العمل.", details_en: "Workflow management project.", details_ar: "مشروع إدارة سير العمل.", features_en: [], features_ar: [] },
    { catalogKey: "elec", icon: MonitorSmartphone, title_en: "ELECPOS", title_ar: "نظام نقاط البيع", category_en: "Retail", category_ar: "التجزئة", description_en: "Point-of-sale software project.", description_ar: "مشروع برمجيات نقاط البيع.", details_en: "Point-of-sale software project.", details_ar: "مشروع برمجيات نقاط البيع.", features_en: [], features_ar: [] },
    { catalogKey: "account", icon: Database, title_en: "System Accountant", title_ar: "النظام المحاسبي", category_en: "Finance", category_ar: "المالية", description_en: "Accounting software project.", description_ar: "مشروع برمجيات محاسبية.", details_en: "Accounting software project.", details_ar: "مشروع برمجيات محاسبية.", features_en: [], features_ar: [] }];
  const normalizeProject = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, "");
  const projectMatches = (a,b) => [a.title_en,a.title_ar].some(x => x && [b.title_en,b.title_ar].some(y => y && normalizeProject(x) === normalizeProject(y)));
  const displayProjects = [...(dbProjects.length > 0 ? dbProjects : fallbackProjects), ...catalogProjects.filter(item => !dbProjects.some(existing => projectMatches(item,existing)))];
  const portfolioCategories = [...new Set(displayProjects.map(p => p.category_en || p.category || p.category_ar || "").filter(Boolean))];
  const visibleProjects = displayProjects.filter(p => {
    const category = p.category_en || p.category || p.category_ar || "";
    const searchable = [p.title_en,p.title_ar,p.title,p.description_en,p.description_ar,p.category_en,p.category_ar].filter(Boolean).join(" ").toLowerCase();
    return (!portfolioCategory || category === portfolioCategory) && searchable.includes(portfolioSearch.trim().toLowerCase());
  });
  const displayServices = dbServices.length > 0 ? dbServices : defaultServices;

  const whyItems = [
    {
      icon: Zap,
      title: isAr ? "أداء سريع" : "Fast Performance",
      text: isAr ? "تصميم يراعي كفاءة الأداء وسهولة الاستخدام." : "Fast systems with a smooth and modern user experience.",
    },
    {
      icon: Gem,
      title: isAr ? "تصميم تجربة المستخدم" : "User experience design",
      text: isAr ? "واجهات متناسقة وسهلة الاستخدام، مصممة وفق متطلبات العمل." : "Consistent design and accessible interfaces tailored to the workflow.",
    },
    {
      icon: Layers3,
      title: isAr ? "قابل للتوسع" : "Scalable Systems",
      text: isAr ? "بنية قابلة للتطوير وإضافة وظائف مستقبلية." : "Ready to grow and add future features easily.",
    },
    {
      icon: TrendingUp,
      title: isAr ? "نمو الأعمال" : "Business Growth",
      text: isAr ? "أنظمة تساعدك على زيادة العملاء وتنظيم العمل." : "Systems that help grow your clients and organize operations.",
    },
  ];

  const exportInquiries = () => {
    const safeCell = value => {
      let s = String(value ?? "");
      if (/^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const headers = isAr ? ["الاسم","البريد الإلكتروني","الهاتف","نوع المشروع","التفاصيل","الحالة","تاريخ الطلب"] : ["Name","Email","Phone","Project type","Details","Status","Date"];
    const statusLabels = {new:content.statusNew,contacted:content.statusContacted,approved:content.statusApproved,rejected:content.statusRejected};
    const rows = filteredQuotes.map(q=>[q.full_name,q.email,q.phone,q.project_type,q.message,statusLabels[q.status||"new"]||q.status,q.created_at]);
    const csv = "\uFEFF" + [headers,...rows].map(row=>row.map(safeCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a");
    link.href=url; link.download="QJS-inquiries-"+new Date().toISOString().slice(0,10)+".csv";
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  };

  const adminOpenButton = (key, label) => (
    <button className="adminPlusBtn" onClick={() => setOpenAdminForm(openAdminForm === key ? "" : key)}>
      <PlusCircle size={20} /> {label}
    </button>
  );

  const requestRelatedQuote = (item, kind) => {
    const title = getText(item,"title");
    const intro = isAr ? `أرغب بالاستفسار عن ${kind==="project"?"نظام مشابه لـ":"خدمة"}: ${title}` : `I am interested in ${kind==="project"?"a system similar to":"the service"}: ${title}`;
    setFormData(prev => ({...prev, message: prev.message.includes(intro) ? prev.message : [intro,prev.message].filter(Boolean).join("\n\n")}));
    setSelectedProject(null);
    navigateToPage("quote");
  };

  const navigateToPage = (targetPage) => {
    const nextPath = routePath(targetPage);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }

    setPage(targetPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const scrollToSection = (sectionId) => {
    if (page !== "home") navigateToPage("home");
    setMobileMenuOpen(false);
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  };

  const navButton = (key, label, Icon) => (
    <button
      type="button"
      className={`${page === key ? "activeNav" : ""} ${key === "account" ? "qjsAccountNav" : ""}`}
      onClick={() => navigateToPage(key)}
    >
      <Icon size={17} />
      {label}
    </button>
  );

  const navScrollButton = (sectionId, label, Icon) => (
    <button onClick={() => scrollToSection(sectionId)}>
      <Icon size={17} />
      {label}
    </button>
  );

  const openProjectModal = (project) => {
    setSelectedProject(project);
    setScreenshots([]);
    if (project?.id) {
      fetchScreenshots(project.id);
    } else {
      setScreenshots([]);
    }
  };

  const passwordFields = () => <form className="qjsAdminPasswordForm" onSubmit={saveAdminPassword}>
    <p>{isAr?"تُستخدم كلمة المرور لهذا الحساب في الخدمات التي تعتمد المصادقة المشتركة.":"This password applies to services using this shared authentication account."}</p>
    <label>{isAr?"كلمة المرور الجديدة":"New password"}<input type="password" minLength={12} autoComplete="new-password" required value={newAdminPassword.password} onChange={e=>setNewAdminPassword(v=>({...v,password:e.target.value}))}/></label>
    <label>{isAr?"تأكيد كلمة المرور":"Confirm password"}<input type="password" minLength={12} autoComplete="new-password" required value={newAdminPassword.confirmation} onChange={e=>setNewAdminPassword(v=>({...v,confirmation:e.target.value}))}/></label>
    <button className="primary" type="submit" disabled={loading}><KeyRound size={17}/>{isAr?"حفظ كلمة المرور":"Save password"}</button>
  </form>;

  return (
    <div className={`site ${isAr ? "rtl" : "ltr"} theme-${theme}`} dir={isAr ? "rtl" : "ltr"} data-page={page}>
      <div className="qjsSignatureBackdrop" aria-hidden="true">
        <div className="qjsSignatureGrid" />
        <div className="qjsSignatureAura" />
        <div className="qjsSignatureGhost">
          <div className="qjsSignatureOrbit" />
          <div className="qjsSignatureOrbit qjsSignatureOrbitInner" />
          <img src={BRAND_LOGO} alt="" width="512" height="512" />
        </div>
      </div>
      <div className="qjsSignatureMark" aria-hidden="true">
        <div className="qjsSignatureMedallion">
          <div className="qjsSignatureFace"><img src={BRAND_LOGO} alt="" width="512" height="512" /></div>
        </div>
      </div>
      <header className="navbar premiumNavbar">
        <div className="brand" role="link" tabIndex={0} onClick={() => navigateToPage("home")} onKeyDown={e=>{if(e.key==="Enter")navigateToPage("home");}}> 
          <div className="logo logoImageBox">
            <img src={BRAND_LOGO} alt="Q Jordan Soft Logo" width="512" height="512" />
          </div>
          <div>
            <h2>Q JORDAN SOFT</h2>
            <p>{content.studio}</p>
          </div>
        </div>

        <button
          className="mobileMenuBtn"
          type="button"
          aria-label={mobileMenuOpen ? (isAr ? "إغلاق القائمة" : "Close menu") : (isAr ? "فتح القائمة" : "Open menu")}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        <nav className={`mainNav ${mobileMenuOpen ? "mobileOpen" : ""}`}>
          {page === "admin" ? navButton("home", isAr ? "الموقع الإلكتروني" : "Public website", Home) : <>
            {navButton("home", content.navHome, Home)}
            {navButton("quote", content.navQuote, FileText)}
            {navScrollButton("services", content.navServices, Boxes)}
            {navScrollButton("portfolio", content.navPortfolio, Briefcase)}
            {navScrollButton("about", content.navAbout, Info)}
            {navButton("help", isAr ? "الدعم" : "Support", Headphones)}
            {navButton("account", isAr ? "بوابة العملاء" : "Customer portal", UserCircle)}
          </>}

          <button className="langBtn" onClick={() => { setLang(isAr ? "en" : "ar"); setMobileMenuOpen(false); }}>
            <Languages size={16} />
            {isAr ? "English" : "العربية"}
          </button>

          <button
            className="themeBtn"
            onClick={() => { setTheme(theme === "dark" ? "light" : "dark"); setMobileMenuOpen(false); }}
            title={theme === "dark" ? content.lightMode : content.darkMode}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            {theme === "dark" ? content.lightMode : content.darkMode}
          </button>
        </nav>
        <div className="qjsScrollProgress" aria-hidden="true" />
      </header>

      {page === "home" && (
        <>
          <section className="hero">
            <div className="heroText">
              <span className="badge">
                <Sparkles size={16} /> {content.badge}
              </span>
              <h1>
                {content.heroTitle}
                <span>{content.heroWow}</span>
              </h1>
              <p>{content.heroText}</p>
              <div className="actions">
                <button className="primary" onClick={() => navigateToPage("quote")}>
                  {content.quoteBtn}
                </button>
                <button className="secondary" onClick={() => scrollToSection("portfolio")}>
                  {isAr ? "استكشف أنظمتنا" : "Explore our systems"}
                </button>
              </div>
            </div>

            <HeroShowcase ar={isAr} logo={BRAND_LOGO} openPortal={()=>navigateToPage("account")}/>
          </section>

          <section id="services" className="section servicesSection">
            <div className="sectionTitle compactTitle">
              <span>{content.servicesKicker}</span>
              <h2>{content.servicesTitle}</h2>
            </div>
            <div className="grid">
              {displayServices.map((item, index) => {
                const Icon = typeof item.icon === "function" || (item.icon && typeof item.icon === "object" && item.icon.$typeof) ? item.icon : [Code2, MonitorSmartphone, LayoutDashboard][index % 3];
                return (
                  <article className="card qjsServiceCard" key={item.id || getText(item, "title")}>
                    <div className="qjsServiceArt" aria-hidden="true"><div className="qjsServiceOrbit"/><div className="qjsServiceCube"><Icon size={42}/></div></div>
                    <h3>{getText(item, "title")}</h3>
                    <p>{getText(item, "description")}</p>
                    <button type="button" className="secondary qjsServiceAction" onClick={()=>requestRelatedQuote(item,"service")}>{isAr?"اطلب الخدمة":"Request this service"}</button>
                  </article>
                );
              })}
            </div>
          </section>

          <section id="portfolio" className="section portfolio">
            <div className="sectionTitle">
              <span className="badge">{content.portfolioBadge}</span>
              <h2>{content.portfolioTitle}</h2>
              <p>{content.portfolioText}</p>
            </div>

            <div className="qjsPortfolioTools">
              <input type="search" aria-label={isAr ? "بحث عن نظام" : "Search projects"} placeholder={isAr ? "ابحث عن نظام أو تطبيق..." : "Find a system or application..."} value={portfolioSearch} onChange={e => setPortfolioSearch(e.target.value)} />
              <select aria-label={isAr ? "تصنيف الأنظمة" : "Project category"} value={portfolioCategory} onChange={e => setPortfolioCategory(e.target.value)}>
                <option value="">{isAr ? "جميع التصنيفات" : "All categories"}</option>
                {portfolioCategories.map(category => <option key={category} value={category}>{getText(displayProjects.find(p => (p.category_en || p.category || p.category_ar || "") === category), "category") || category}</option>)}
              </select>
              <span role="status">{visibleProjects.length} {isAr ? "نتيجة" : "results"}</span>
            </div>
            {visibleProjects.length === 0 && <p className="qjsNoResults">{isAr ? "لا توجد نتائج مطابقة." : "No matching projects."}</p>}
            <div className="grid">
              {visibleProjects.map((project) => {
                const Icon = project.icon || Globe2;
                return (
                  <div className="projectCard" key={project.id || getText(project, "title")}>
                    {project.image_url && <img className="projectImage" src={project.image_url} alt={getText(project, "title")} />}
                    {!project.image_url && <div className={`qjsProjectVisual qjsProductArt qjsArt-${project.catalogKey || "generic"}`} aria-hidden="true"><div className="qjsProjectRing"/><div className="qjsArtScreen"><div className="qjsArtToolbar"><i/><i/><i/></div><div className="qjsArtBody"><div className="qjsArtSidebar"><i/><i/><i/></div><div className="qjsArtContent"><Icon size={34}/><div className="qjsArtMetrics"><i/><i/><i/></div><div className="qjsArtChart">{[32,62,45,85,70,100].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div></div></div></div><div className="qjsArtPhone"><Icon size={22}/><i/><i/><i/></div><span>{getText(project,"title")}</span></div>}
                    <div className="projectTop">
                      <Icon size={34} />
                      <span>{getText(project, "category") || project.tag || "Project"}</span>
                    </div>
                    <h3>{getText(project, "title")}</h3>
                    <p>{getText(project, "description")}</p>
                    <button onClick={() => openProjectModal(project)}>{content.viewProject}</button>
                  </div>
                );
              })}
            </div>
          </section>

          {dbPackages.length > 0 && (
            <section className="section offersSection">
              <div className="sectionTitle">
                <span className="badge">{content.packagesTitle}</span>
                <h2>{content.packagesTitle}</h2>
                <p>{content.packagesText}</p>
              </div>

              <div className="grid">
                {dbPackages.map((pkg) => (
                  <div className="packageCard packageCardPro" key={pkg.id}>
                    <span className="offerBadge">{isAr ? "عرض احترافي" : "Professional Offer"}</span>
                    <h3>{getText(pkg, "title")}</h3>
                    <h2>{pkg.price}</h2>
                    <p>{getText(pkg, "description")}</p>
                    <ul>
                      {getList(pkg, "features").map((feature, index) => (
                        <li key={index}>✓ {feature}</li>
                      ))}
                    </ul>
                    <button onClick={() => navigateToPage("quote")}>{content.quoteBtn}</button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section id="about" className="whySection">
            <div className="whyHeader">
              <span className="badge">{content.whyBadge}</span>
              <h2>{content.whyTitle}</h2>
              <p>{content.whyText}</p>
            </div>
            <div className="whyGrid">
              {whyItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div className="whyCard" key={item.title}>
                    <Icon size={42} />
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="section qjsJourney" id="process">
            <div className="sectionTitle"><span className="badge">{isAr ? "رحلة التطوير" : "OUR PROCESS"}</span><h2>{isAr ? "من الفكرة إلى الحل الرقمي" : "From idea to digital solution"}</h2></div>
            <div className="qjsJourneyGrid">
              {[
                [MessageSquareQuote, "Discovery", "فهم احتياجاتك", "Discuss your goals and requirements.", "نناقش أهدافك ومتطلبات مشروعك."],
                [Layers3, "Design", "التصميم", "Plan the experience and system structure.", "نخطط لتجربة الاستخدام وهيكل النظام."],
                [Code2, "Development", "التطوير", "Build and test the agreed solution.", "نطور الحل المتفق عليه ونختبره."],
                [Rocket, "Launch", "الإطلاق", "Prepare the solution for delivery.", "نجهز الحل للتسليم والإطلاق."]
              ].map(([Icon,en,ar,de,da],index)=><article key={en} className="qjsJourneyCard"><span className="qjsJourneyNumber">0{index+1}</span><div className="qjsJourneyIcon"><Icon size={34}/></div><h3>{isAr?ar:en}</h3><p>{isAr?da:de}</p></article>)}
            </div>
            <button type="button" className="primary" onClick={()=>navigateToPage("quote")}>{isAr?"ابدأ مشروعك":"Start your project"}</button>
          </section>
          <footer id="contact" className="footer qjsPremiumFooter">
            <div className="qjsFooterIdentity">
              <div className="qjsFooterEmblem" aria-hidden="true"><img src={BRAND_LOGO} alt="" width="512" height="512" /></div>
              <h2>Q JORDAN SOFT</h2>
              <p>{content.studio}</p>
              {(footer?.address_en || footer?.address_ar) && (
                <p>{isAr ? footer.address_ar : footer.address_en}</p>
              )}
            </div>

            <div className="qjsFooterGroups">
            <div><h3 className="qjsFooterLinksHeading">{isAr ? "معلومات التواصل" : "Contact information"}</h3><div className="footerLinks">
              <a href={`tel:${footer?.phone||"+962791171687"}`}><Phone size={16}/> <bdi>{footer?.phone||"+962 79 117 1687"}</bdi></a>
              <a href={`mailto:${footer?.email||"q.jordan.soft@gmail.com"}`}><Mail size={16}/> {footer?.email||"q.jordan.soft@gmail.com"}</a>
              {footer?.whatsapp && <a href={footer.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>}
              {footer?.facebook && <a href={footer.facebook} target="_blank" rel="noreferrer">Facebook</a>}
              {footer?.instagram && <a href={footer.instagram} target="_blank" rel="noreferrer">Instagram</a>}
              {footer?.linkedin && <a href={footer.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
            </div></div>
            <div><h3 className="qjsFooterLinksHeading">{isAr ? "الموقع الإلكتروني" : "Website resources"}</h3><div className="footerLinks">
              <button type="button" onClick={() => navigateToPage("websitePrivacy")}>{isAr ? "خصوصية الموقع" : "Website privacy"}</button>
              <button type="button" onClick={() => navigateToPage("help")}>{content.supportCenter}</button>
              <button type="button" onClick={() => navigateToPage("account")}>{isAr ? "بوابة العملاء" : "Customer portal"}</button>
            </div></div>
            <div><h3 className="qjsFooterLinksHeading">Smart School Bus Live</h3><div className="footerLinks">
              <button type="button" onClick={() => navigateToPage("privacy")}>{content.privacyPolicy}</button>
              <button type="button" onClick={() => navigateToPage("support")}>{isAr ? "دعم التطبيق" : "App support"}</button>
            </div></div>
            </div>

            <div className="footerBottom">{content.rights}</div>
          </footer>
        </>
      )}

      {page === "account" && <CustomerPortal key={session?.user?.id || "guest"} ar={isAr} logo={BRAND_LOGO} enabled={authConfigured && customerEnabled} session={session} isAdmin={Boolean(admin)} navigate={navigateToPage}/>}
      {page === "websitePrivacy" && <WebsitePrivacy ar={isAr} navigate={navigateToPage}/>}
      {page === "help" && <HelpCenter ar={isAr} navigate={navigateToPage}/>}
      {page === "privacy" && (
        <DocumentFrame ar={isAr} title={content.privacyTitle} description={content.privacyIntro} date={content.privacyUpdated} navigate={navigateToPage}
          toc={[[ "policy-1", isAr?"المعلومات التي نجمعها":"Information we collect"],["policy-2",isAr?"استخدام المعلومات":"Use of information"],["policy-3",isAr?"مشاركة البيانات":"Data sharing"],["policy-4",isAr?"الأمان والاحتفاظ":"Security and retention"],["policy-5",isAr?"بيانات الأطفال والطلاب":"Children and student data"],["policy-6",isAr?"الوصول والتصحيح والحذف":"Access, correction and deletion"],["policy-7",isAr?"التواصل":"Contact"]]}>
            <h2 id="policy-1">{isAr ? "1. المعلومات التي نجمعها" : "1. Information We Collect"}</h2>
            <ul>
              <li>{isAr ? "معلومات الحساب والهوية مثل الاسم، رقم الهاتف، اسم المستخدم، ومعرّف المستخدم." : "Account and identity information such as name, phone number, username, and user ID."}</li>
              <li>{isAr ? "بيانات المدرسة والطالب وولي الأمر والسائق والمعلم اللازمة لتقديم الخدمة." : "School, student, parent, driver, and teacher information required to provide the service."}</li>
              <li>{isAr ? "الموقع الجغرافي الدقيق أثناء الرحلات والتتبع المباشر، حسب دور المستخدم وصلاحياته." : "Precise location during trips and live tracking, depending on the user role and permissions."}</li>
              <li>{isAr ? "الصور التي ترفعها المدرسة أو المستخدمون المصرح لهم، مثل صور الطلاب أو السائقين." : "Photos uploaded by schools or authorized users, such as student or driver photos."}</li>
              <li>{isAr ? "معلومات الجهاز ومعرّفات الإشعارات اللازمة لإرسال التنبيهات." : "Device information and push-notification identifiers needed to deliver alerts."}</li>
            </ul>

            <h2 id="policy-2">{isAr ? "2. كيفية استخدام المعلومات" : "2. How We Use Information"}</h2>
            <ul>
              <li>{isAr ? "تشغيل التتبع المباشر للحافلات وإدارة الرحلات والمسارات." : "Operate live bus tracking and manage trips and routes."}</li>
              <li>{isAr ? "إرسال إشعارات الرحلات والوصول والحضور والتنبيهات الإدارية." : "Send trip, arrival, attendance, and administrative notifications."}</li>
              <li>{isAr ? "إدارة الحسابات والصلاحيات وربط المستخدمين بالمدارس والطلاب والحافلات." : "Manage accounts, permissions, and links between users, schools, students, and buses."}</li>
              <li>{isAr ? "تحسين الأمان والأداء ومعالجة الأعطال وتقديم الدعم الفني." : "Improve security and performance, troubleshoot issues, and provide support."}</li>
            </ul>

            <h2 id="policy-3">{isAr ? "3. مشاركة البيانات" : "3. Data Sharing"}</h2>
            <p>{isAr
              ? "لا نبيع بياناتك الشخصية ولا نستخدمها للإعلانات. قد نعالج البيانات من خلال مزودي خدمات تقنيين موثوقين، مثل Supabase وGoogle Maps وFirebase وExpo، فقط لتشغيل وظائف التطبيق."
              : "We do not sell personal information or use it for advertising. Data may be processed by trusted technical providers such as Supabase, Google Maps, Firebase, and Expo solely to operate the app's features."}</p>

            <h2 id="policy-4">{isAr ? "4. الأمان والاحتفاظ بالبيانات" : "4. Security and Data Retention"}</h2>
            <p>{isAr
              ? "تُنقل البيانات عبر اتصالات مشفرة باستخدام HTTPS/TLS، ونطبق ضوابط وصول وصلاحيات مناسبة. نحتفظ بالمعلومات للمدة اللازمة لتقديم الخدمة والوفاء بالمتطلبات القانونية والتشغيلية."
              : "Data is transmitted over encrypted HTTPS/TLS connections, and appropriate access controls and permissions are applied. Information is retained only as long as necessary to provide the service and meet legal or operational requirements."}</p>

            <h2 id="policy-5">{isAr ? "5. بيانات الأطفال والطلاب" : "5. Children and Student Data"}</h2>
            <p>{isAr
              ? "يُستخدم التطبيق ضمن بيئة مدرسية وتحت إدارة المدرسة. لا ننشئ حسابات للطلاب للاستخدام العام دون تفويض المدرسة أو ولي الأمر، وتُعرض بيانات الطلاب فقط للمستخدمين المصرح لهم."
              : "The app is used within a school-managed environment. We do not create public student accounts without authorization from the school or parent, and student information is visible only to authorized users."}</p>

            <h2 id="policy-6">{isAr ? "6. طلب الوصول أو التصحيح أو الحذف" : "6. Access, Correction, or Deletion Requests"}</h2>
            <p>{isAr
              ? "يمكن للمستخدم التواصل مع إدارة المدرسة أو Q Jordan Soft لطلب تصحيح البيانات أو حذفها، مع مراعاة الالتزامات القانونية والتشغيلية للمدرسة."
              : "Users may contact their school administrator or Q Jordan Soft to request correction or deletion of data, subject to the school's legal and operational obligations."}</p>

            <h2 id="policy-7">{isAr ? "7. التواصل معنا" : "7. Contact Us"}</h2>
            <p>
              Q Jordan Soft<br />
              {isAr ? "البريد الإلكتروني:" : "Email:"} <a href="mailto:q.jordan.soft@gmail.com">q.jordan.soft@gmail.com</a><br />
              {isAr ? "رقم الهاتف:" : "Telephone:"} <a href="tel:+962791171687">+962 79 117 1687</a>
            </p>
        </DocumentFrame>
      )}

      {page === "support" && (
        <DocumentFrame ar={isAr} title={content.supportTitle} description={content.supportIntro} icon={Headphones} navigate={navigateToPage}>
            <h2>{isAr ? "قنوات التواصل" : "Contact channels"}</h2>
            <SupportContacts ar={isAr}/>
            <h2>{isAr ? "المعلومات المطلوبة عند طلب الدعم" : "Information to Include"}</h2>
            <ul>
              <li>{isAr ? "اسم المدرسة" : "School name"}</li>
              <li>{isAr ? "نوع المستخدم: ولي أمر، سائق، معلم، أو إدارة" : "User role: parent, driver, teacher, or administrator"}</li>
              <li>{isAr ? "نوع الجهاز وإصدار التطبيق" : "Device type and app version"}</li>
              <li>{isAr ? "وصف المشكلة وصورة للشاشة إن أمكن" : "Issue description and a screenshot, when possible"}</li>
            </ul>
            <div className="qjsHelpActions"><button type="button" className="secondary" onClick={()=>navigateToPage("privacy")}>{content.privacyPolicy}</button><button type="button" className="secondary" onClick={()=>navigateToPage("help")}>{isAr?"الدعم العام للشركة":"Company support centre"}</button></div>
        </DocumentFrame>
      )}

      {page === "quote" && (
        <section className="formSection qjsQuotePage">
          <div className="qjsQuoteIntro">
            <div className="qjsContentSymbol" aria-hidden="true"><MessageSquareQuote size={32} /></div>
            <h1>{content.quotePageBadge}</h1>
            <p>{content.quotePageTitle}</p>
            {content.quotePageText && <p>{content.quotePageText}</p>}
          </div>

          <form className="quoteForm qjsQuoteForm" onSubmit={submitQuote}>
            {!authConfigured && <div className="qjsPortalNotice"><ShieldCheck size={18}/>{isAr?"هذه نسخة معاينة؛ إرسال الطلبات غير مفعّل حتى اكتمال إعدادات الأمان.":"This is a preview; request submission is disabled until security configuration is completed."}</div>}
            <div className="qjsQuoteHeading"><MessageSquareQuote size={30}/><h2>{isAr?"أخبرنا عن مشروعك":"Project requirements"}</h2></div>
            <div className="qjsQuoteFields">
              <label>{content.name}<input autoComplete="name" required placeholder={content.name} value={formData.full_name} onChange={e=>setFormData({...formData,full_name:e.target.value})}/></label>
              <label>{content.email}<input type="email" autoComplete="email" required placeholder={content.email} value={formData.email} onChange={e=>setFormData({...formData,email:e.target.value})}/></label>
              <label>{content.phone}<input type="tel" autoComplete="tel" required placeholder={content.phone} value={formData.phone} onChange={e=>setFormData({...formData,phone:e.target.value})}/></label>
              <label>{isAr?"نوع المشروع":"Project type"}<select value={formData.project_type} onChange={e=>setFormData({...formData,project_type:e.target.value})}>
                { [["Website","موقع إلكتروني"],["Mobile App","تطبيق الهواتف الذكية"],["Dashboard","لوحة تحكم"],["Full System","نظام متكامل"]].map(([en,ar])=><option key={en} value={en}>{isAr?ar:en}</option>)}
              </select></label>
              <label className="qjsQuoteWide">{content.idea}<textarea placeholder={content.idea} rows="5" value={formData.message} onChange={e=>setFormData({...formData,message:e.target.value})}/></label>
            </div>
            <div className="qjsQuoteTrust"><ShieldCheck size={20}/><div><strong>{isAr?"طلب مخصص لمشروعك":"A tailored project inquiry"}</strong><small>{isAr?"راجع التفاصيل وأضف احتياجاتك قبل الإرسال.":"Review the details and add your requirements before submitting."}</small></div></div>
            <p className="qjsQuoteNote"><Info size={16}/>{isAr?"إرسال الطلب لا يعني الموافقة على أي تكلفة.":"Submitting an inquiry does not constitute acceptance of any charges."}</p>
            <button type="submit" disabled={loading || !authConfigured}>{loading?(isAr?"جاري الإرسال...":"Sending..."):<><Send size={16}/> {content.submit}</>}</button>
          </form>
        </section>
      )}

      {page === "admin" && (
        <section className={`formSection ${admin && adminAccessMode!=="recovery" ? "qjsAdminWorkspace" : "qjsAdminSignIn qjsAdminAccessV3"}`}>
          {!admin || adminAccessMode==="recovery" ? (
            <div className="qjsAdminAccessGrid">
              <aside className="qjsAdminAccessBrand">
                <div className="qjsAdminAccessLogo"><img src={BRAND_LOGO} alt="Q Jordan Soft" width="512" height="512"/></div>
                <div><span className="qjsAdminBrandEyebrow">Q JORDAN SOFT</span><h2>{isAr?"منظومة الإدارة الرقمية":"Administration workspace"}</h2><p>{isAr?"إدارة محتوى الموقع والخدمات وطلبات العملاء من خلال مساحة عمل موحدة.":"A single workspace for website content, services and customer inquiries."}</p></div>
                <ul>{[[ShieldCheck,isAr?"وصول مخصص للمخولين":"Authorised access"],[LayoutDashboard,isAr?"إدارة المحتوى والخدمات":"Content and service management"],[FileText,isAr?"متابعة طلبات العملاء":"Customer inquiry management"]].map(([Icon,label])=><li key={label}><Icon size={20}/>{label}</li>)}</ul>
              </aside>
              <div className="quoteForm qjsAdminLogin">
                <div className="qjsAdminLoginHeading"><div className="qjsContentSymbol"><LockKeyhole size={28}/></div><h1>{adminAccessMode==="reset"?(isAr?"استعادة كلمة المرور":"Password recovery"):adminAccessMode==="recovery"?(isAr?"تعيين كلمة مرور جديدة":"Set a new password"):(isAr?"تسجيل الدخول الإداري":"Administrator sign-in")}</h1><p>{isAr?"للحسابات الإدارية المصرح لها فقط.":"For authorised administrative accounts only."}</p></div>
                {!authConfigured && <div className="qjsAdminActivation" role="status">{configStatus==="checking"?(isAr?"جارٍ التحقق من إعدادات الدخول…":"Checking sign-in configuration…"):configStatus==="unavailable"?(isAr?"تعذر الاتصال بإعدادات المصادقة. يرجى إعادة تحميل الصفحة.":"Authentication configuration is unavailable. Please reload the page."):(isAr?"نسخة معاينة؛ الدخول الفعلي غير مفعّل.":"Preview: live sign-in is not enabled.")}</div>}
                {adminNotice && <div className="qjsAdminActivation" role="status">{adminNotice}</div>}
                {adminSecurityNotice && <div className="qjsAdminActivation" role="status">{adminSecurityNotice}</div>}
                {adminAccessMode==="recovery" ? (admin && membershipStatus==="verified" ? passwordFields() : <div className="qjsAdminActivation" role="status">{membershipStatus==="checking"||configStatus==="checking"?(isAr?"جارٍ التحقق من رابط الاستعادة…":"Verifying the recovery link…"):(isAr?"رابط الاستعادة غير صالح أو لا يخص حساباً إدارياً مخولاً.":"The recovery link is not valid for an authorised administrator.")}<button type="button" className="secondary" onClick={()=>{setAdminAccessMode("reset");setAdminNotice("");}}>{isAr?"طلب رابط جديد":"Request a new link"}</button></div>) : (
                <form className="qjsAdminCredentials" onSubmit={adminAccessMode==="reset"?requestAdminRecovery:loginAdmin}>
                  <label>{content.email}<input type="email" autoComplete="username" required placeholder="name@example.com" value={adminLogin.email} onChange={e=>setAdminLogin({...adminLogin,email:e.target.value})}/></label>
                  {adminAccessMode==="signin"&&<><label>{content.password}<input type={showAdminPassword?"text":"password"} autoComplete="current-password" required placeholder={content.password} value={adminLogin.password} onChange={e=>setAdminLogin({...adminLogin,password:e.target.value})}/></label>
                  <div className="qjsAdminLoginOptions"><label className="qjsShowPassword"><input type="checkbox" checked={showAdminPassword} onChange={e=>setShowAdminPassword(e.target.checked)}/>{isAr?"إظهار كلمة المرور":"Show password"}</label><button className="qjsAdminTextAction" type="button" onClick={()=>{setAdminAccessMode("reset");setAdminNotice("");setAdminLogin(v=>({...v,password:""}));}}>{isAr?"نسيت كلمة المرور؟":"Forgot password?"}</button></div></>}
                  <button type="submit" disabled={loading||!authConfigured||membershipStatus==="checking"}>{loading?(isAr?"جارٍ المعالجة…":"Please wait…"):adminAccessMode==="reset"?<><Mail size={17}/>{isAr?"إرسال رابط الاستعادة":"Send recovery link"}</>:<><Shield size={17}/>{isAr?"تسجيل الدخول":"Sign in"}</>}</button>
                  {adminAccessMode==="reset"&&<button type="button" className="secondary" onClick={()=>{setAdminAccessMode("signin");setAdminNotice("");window.history.replaceState({},"",routePath("admin"));}}>{isAr?"العودة إلى تسجيل الدخول":"Return to sign-in"}</button>}
                </form>)}
                <div className="qjsAdminLoginFoot"><ShieldCheck size={16}/>{isAr?"بوابة منفصلة عن الموقع العام":"Separate from the public website"}</div>
              </div>
            </div>
          ) : (
            <div className="adminPanel">
              <div className="adminHeader qjsAdminHeaderV3">
                <div><h1>{isAr?"لوحة الإدارة":"Administration"}</h1><p className="adminText">{isAr?"إدارة الموقع الإلكتروني وطلبات العملاء":"Manage the website and customer inquiries"}</p></div>
                <div className="qjsAdminHeaderActions"><div className="qjsAdminIdentity"><UserCircle size={25}/><div><strong>{isAr?"حساب الإدارة":"Administrator"}</strong><small><bdi>{admin.email}</bdi></small></div><CircleCheck size={18} className="qjsAdminVerified"/></div><button className="secondary" disabled={loading} onClick={logoutAdmin}><LogOut size={18}/>{content.logout}</button></div>
              </div>
              {adminSecurityNotice&&<div className="qjsAdminActivation" role="status">{adminSecurityNotice}</div>}
              <nav className="qjsAdminNav" aria-label={isAr?"أقسام الإدارة":"Admin sections"}>
                {[[LayoutDashboard,"qjs-admin-overview",isAr?"نظرة عامة":"Overview"],[Boxes,"qjs-admin-projects",content.projects],[Layers3,"qjs-admin-services",isAr?"الخدمات":"Services"],[Gem,"qjs-admin-packages",isAr?"الباقات":"Packages"],[FileText,"qjs-admin-quotes",content.quoteRequests],[Settings,"qjs-admin-settings",isAr?"الإعدادات":"Settings"]].map(([Icon,id,label])=><button type="button" key={id} aria-pressed={adminSection===id} onClick={()=>{setAdminSection(id);setAdminContentSearch("");setOpenAdminForm("");setNewAdminPassword({password:"",confirmation:""});setAdminSecurityNotice("");}}><Icon size={19}/>{label}</button>)}
              </nav>
              <div className="qjsAdminConnection" role="status"><span className={`qjsAdminConnectionState ${quoteLoad.state}`}>{quoteLoad.state==="error"?<CircleAlert size={17}/>:quoteLoad.state==="ready"?<CircleCheck size={17}/>:<RefreshCw size={17}/>} {quoteLoad.state==="error"?(isAr?"تعذر تحديث الطلبات":"Inquiry refresh failed"):quoteLoad.state==="ready"?(isAr?"الطلبات محدثة":"Inquiries updated"):(isAr?"جارٍ تحميل الطلبات":"Loading inquiries")}</span>{quoteLoad.at&&<small>{isAr?"آخر تحديث:":"Last refresh:"} {quoteLoad.at.toLocaleTimeString(isAr?"ar-JO":"en-GB",{hour:"2-digit",minute:"2-digit"})}</small>}<button type="button" className="secondary" disabled={quoteLoad.state==="loading"||loading} onClick={fetchQuotes}><RefreshCw size={16}/>{isAr?"تحديث الطلبات":"Refresh inquiries"}</button></div>
              <div className="qjsAdminBanner" id="qjs-admin-overview" hidden={adminSection!=="qjs-admin-overview"}><div><span>Q JORDAN SOFT / MANAGEMENT</span><h2>{isAr?"مركز التحكم الرقمي":"Digital command center"}</h2><p>{isAr?"إدارة محتوى الموقع ومتابعة طلبات العملاء من مكان واحد.":"Manage website content and customer inquiries in one workspace."}</p></div><div className="qjsAdminBannerIcon" aria-hidden="true"><LayoutDashboard size={64}/></div></div>
              <div className="grid stats" hidden={adminSection!=="qjs-admin-overview"}>
                <div className="card"><Boxes size={28}/><h2>{dbProjects.length}</h2><p>{isAr ? "المشاريع المحفوظة" : "Saved projects"}</p></div>
                <div className="card"><FileText size={28}/><h2>{quotes.length}</h2><p>{content.quoteRequests}</p></div>
                <div className="card"><Layers3 size={28}/><h2>{dbServices.length}</h2><p>{isAr?"الخدمات":"Services"}</p></div>
                <div className="card"><Gem size={28}/><h2>{dbPackages.length}</h2><p>{isAr?"الباقات":"Packages"}</p></div>
              </div>

              <section className="qjsAdminInsights" hidden={adminSection!=="qjs-admin-overview"}>
                <article className="qjsInsightCard"><h3>{isAr?"حالة طلبات العملاء":"Inquiry pipeline"}</h3><div className="qjsInsightBar" role="img" aria-label={isAr?"توزيع حالات الطلبات":"Inquiry status distribution"}>{["new","contacted","approved","rejected"].map((s,i)=><span key={s} style={{width:(quotes.length?quotes.filter(q=>(q.status||"new")===s).length/quotes.length*100:0)+"%",background:["#e8b65e","#60a5fa","#34d399","#f87171"][i]}}/>)}</div>
                {["new","contacted","approved","rejected"].map((s,i)=><button type="button" className="qjsInsightRow" key={s} onClick={()=>{setQuoteSearch("");setQuoteStatusFilter(s);setAdminSection("qjs-admin-quotes");setOpenAdminForm("");}}><i style={{background:["#e8b65e","#60a5fa","#34d399","#f87171"][i]}}/><span>{[content.statusNew,content.statusContacted,content.statusApproved,content.statusRejected][i]}</span><strong>{quotes.filter(q=>(q.status||"new")===s).length}</strong></button>)}</article>
                <article className="qjsInsightCard"><h3>{isAr?"آخر الطلبات":"Recent inquiries"}</h3>{quotes.length===0?<p>{content.noQuotes}</p>:quotes.slice(0,4).map(q=><div className="qjsRecentRow" key={q.id}><FileText size={20}/><div><strong>{q.full_name}</strong><small>{q.project_type}</small></div><small>{q.created_at?new Date(q.created_at).toLocaleDateString(isAr?"ar-JO":"en-GB"):""}</small></div>)}<button type="button" className="secondary" onClick={()=>{setQuoteSearch("");setQuoteStatusFilter("");setAdminSection("qjs-admin-quotes");setOpenAdminForm("");}}>{isAr?"عرض جميع الطلبات":"View all inquiries"}</button></article>
              </section>
              <div className="qjsAdminIntro" hidden={adminSection!=="qjs-admin-overview"}><strong>{isAr ? "مركز إدارة المحتوى" : "Content management center"}</strong><p>{isAr ? "إدارة المشاريع والصور والخدمات والعروض ومعلومات التواصل." : "Manage projects, screenshots, services, offers and contact information."}</p></div>
              <section className="qjsCatalogAdmin" hidden={adminSection!=="qjs-admin-overview" && adminSection!=="qjs-admin-projects"}>
                <h2>{isAr ? "إدارة الأنظمة المقترحة" : "Manage suggested systems"}</h2>
                <p>{isAr ? "اختر نظاماً لتعبئة نموذج المشروع، ثم احفظه لإدارة صوره وروابطه من قاعدة البيانات." : "Choose a system to prefill the project form, then save it to manage screenshots and links in the database."}</p>
                <div className="qjsCatalogAdminGrid">
                  {catalogProjects.filter(item => !dbProjects.some(existing => projectMatches(item, existing))).map(item => <button type="button" key={item.catalogKey} onClick={() => {
                    setEditingProjectId(null);
                    setProjectForm({...emptyProject, title_en:item.title_en,title_ar:item.title_ar,category_en:item.category_en,category_ar:item.category_ar,description_en:item.description_en,description_ar:item.description_ar,details_en:item.details_en,details_ar:item.details_ar});
                    setOpenAdminForm("project");
                  }}><PlusCircle size={18}/>{getText(item,"title")}</button>)}
                </div>
                {!catalogProjects.some(item => !dbProjects.some(existing => projectMatches(item,existing))) && <p>{isAr ? "جميع الأنظمة المقترحة محفوظة." : "All suggested systems are saved."}</p>}
              </section>
              <div className="adminActionsBar" hidden={adminSection==="qjs-admin-settings"||adminSection==="qjs-admin-quotes"}>
                {adminOpenButton("project", content.addProject)}
                {adminOpenButton("screenshots", content.addScreenshots)}
                {adminOpenButton("service", content.addService)}
                {adminOpenButton("package", content.addPackage)}
                {adminOpenButton("footer", content.editFooter)}
              </div>

              <section id="qjs-admin-settings" hidden={adminSection!=="qjs-admin-settings"} className="qjsAdminSettings">
                <article className="qjsAdminSettingsCard"><div className="qjsContentHeading"><div className="qjsContentSymbol"><ShieldCheck size={27}/></div><div><h2>{isAr?"أمان الحساب":"Account security"}</h2><p><bdi>{admin.email}</bdi></p></div></div>{passwordFields()}</article>
                <article className="qjsAdminSettingsCard"><div className="qjsContentHeading"><div className="qjsContentSymbol"><Settings size={27}/></div><div><h2>{isAr?"بيانات التواصل":"Contact information"}</h2><p>{isAr?"تعديل بيانات التواصل المنشورة في الموقع.":"Edit public website contact information."}</p></div></div>{adminOpenButton("footer",content.editFooter)}</article>
              </section>
              {openAdminForm === "project" && (
                <div className="addProjectBox qjsEditor">
                  <div className="qjsEditorHeader"><div className="qjsContentSymbol"><Edit3 size={26}/></div><div><span>{isAr?"مركز تحرير المحتوى":"CONTENT EDITOR"}</span><h2>{editingProjectId ? content.update : content.addProject}</h2></div><button type="button" className="secondary qjsEditorClose" disabled={loading} aria-label={isAr?"إغلاق":"Close"} onClick={()=>setOpenAdminForm("")}><X size={20}/></button></div>
                  <form className="quoteForm" onSubmit={saveProject}>
                    <input placeholder={content.projectTitleEn} value={projectForm.title_en} onChange={(e) => setProjectForm({ ...projectForm, title_en: e.target.value })} />
                    <input placeholder={content.projectTitleAr} value={projectForm.title_ar} onChange={(e) => setProjectForm({ ...projectForm, title_ar: e.target.value })} />
                    <input placeholder={content.projectCategoryEn} value={projectForm.category_en} onChange={(e) => setProjectForm({ ...projectForm, category_en: e.target.value })} />
                    <input placeholder={content.projectCategoryAr} value={projectForm.category_ar} onChange={(e) => setProjectForm({ ...projectForm, category_ar: e.target.value })} />
                    <textarea placeholder={content.projectDescriptionEn} rows="3" value={projectForm.description_en} onChange={(e) => setProjectForm({ ...projectForm, description_en: e.target.value })} />
                    <textarea placeholder={content.projectDescriptionAr} rows="3" value={projectForm.description_ar} onChange={(e) => setProjectForm({ ...projectForm, description_ar: e.target.value })} />
                    <textarea placeholder={content.projectDetailsEn} rows="4" value={projectForm.details_en} onChange={(e) => setProjectForm({ ...projectForm, details_en: e.target.value })} />
                    <textarea placeholder={content.projectDetailsAr} rows="4" value={projectForm.details_ar} onChange={(e) => setProjectForm({ ...projectForm, details_ar: e.target.value })} />
                    <input placeholder={content.projectTechnologiesEn} value={projectForm.technologies_en} onChange={(e) => setProjectForm({ ...projectForm, technologies_en: e.target.value })} />
                    <input placeholder={content.projectTechnologiesAr} value={projectForm.technologies_ar} onChange={(e) => setProjectForm({ ...projectForm, technologies_ar: e.target.value })} />
                    <textarea placeholder={content.projectFeaturesEn} rows="3" value={projectForm.features_en} onChange={(e) => setProjectForm({ ...projectForm, features_en: e.target.value })} />
                    <textarea placeholder={content.projectFeaturesAr} rows="3" value={projectForm.features_ar} onChange={(e) => setProjectForm({ ...projectForm, features_ar: e.target.value })} />
                    <input placeholder={content.appUrl} value={projectForm.app_url} onChange={(e) => setProjectForm({ ...projectForm, app_url: e.target.value })} />
                    <input type="file" accept="image/*" onChange={(e) => setProjectForm({ ...projectForm, image: e.target.files[0] })} />
                    <button type="submit" disabled={loading}>{loading ? "..." : editingProjectId ? content.update : content.save}</button>
                  </form>
                </div>
              )}

              {openAdminForm === "screenshots" && (
                <div className="addProjectBox qjsEditor screenshotAdminBox">
                  <div className="qjsEditorHeader"><div className="qjsContentSymbol"><Images size={26}/></div><div><span>{isAr?"مركز تحرير المحتوى":"CONTENT EDITOR"}</span><h2>{content.addScreenshots}</h2></div><button type="button" className="secondary qjsEditorClose" disabled={loading} aria-label={isAr?"إغلاق":"Close"} onClick={()=>setOpenAdminForm("")}><X size={20}/></button></div>
                  <form className="quoteForm" onSubmit={saveScreenshot}>
                    <select
                      value={screenshotForm.project_id}
                      onChange={(e) => {
                        setScreenshotForm({ ...screenshotForm, project_id: e.target.value });
                        fetchScreenshots(e.target.value);
                      }}
                    >
                      <option value="">{content.selectProject}</option>
                      {dbProjects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {getText(project, "title")}
                        </option>
                      ))}
                    </select>

                    <input placeholder={content.screenshotTitleEn} value={screenshotForm.title_en} onChange={(e) => setScreenshotForm({ ...screenshotForm, title_en: e.target.value })} />
                    <input placeholder={content.screenshotTitleAr} value={screenshotForm.title_ar} onChange={(e) => setScreenshotForm({ ...screenshotForm, title_ar: e.target.value })} />
                    <textarea placeholder={content.screenshotDescriptionEn} rows="3" value={screenshotForm.description_en} onChange={(e) => setScreenshotForm({ ...screenshotForm, description_en: e.target.value })} />
                    <textarea placeholder={content.screenshotDescriptionAr} rows="3" value={screenshotForm.description_ar} onChange={(e) => setScreenshotForm({ ...screenshotForm, description_ar: e.target.value })} />
                    <input type="number" placeholder={content.screenshotOrder} value={screenshotForm.sort_order} onChange={(e) => setScreenshotForm({ ...screenshotForm, sort_order: e.target.value })} />
                    <input type="file" accept="image/*" onChange={(e) => setScreenshotForm({ ...screenshotForm, image: e.target.files[0] })} />
                    <button type="submit" disabled={loading}>
                      {loading ? "..." : <><ImagePlus size={16} /> {content.uploadScreenshot}</>}
                    </button>
                  </form>

                  {screenshots.length > 0 && (
                    <div className="adminScreensPreview">
                      {screenshots.map((shot, index) => (
                        <div className="adminScreenItem" key={shot.id}>
                          <img src={shot.image_url} alt={getText(shot, "title") || "Screenshot"} />
                          <div>
                            <h4>{getText(shot, "title") || content.screenshotsTitle}</h4>
                            <p>{getText(shot, "description")}</p>
                            <button className="dangerMiniBtn" onClick={() => deleteScreenshot(shot.id, shot.project_id)}>
                              <Trash2 size={14} /> {content.deleteScreenshot}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {openAdminForm === "service" && (
                <div className="addProjectBox qjsEditor">
                  <div className="qjsEditorHeader"><div className="qjsContentSymbol"><Edit3 size={26}/></div><div><span>{isAr?"مركز تحرير المحتوى":"CONTENT EDITOR"}</span><h2>{editingServiceId ? content.update : content.addService}</h2></div><button type="button" className="secondary qjsEditorClose" disabled={loading} aria-label={isAr?"إغلاق":"Close"} onClick={()=>setOpenAdminForm("")}><X size={20}/></button></div>
                  <form className="quoteForm" onSubmit={saveService}>
                    <input placeholder={content.serviceTitleEn} value={serviceForm.title_en} onChange={(e) => setServiceForm({ ...serviceForm, title_en: e.target.value })} />
                    <input placeholder={content.serviceTitleAr} value={serviceForm.title_ar} onChange={(e) => setServiceForm({ ...serviceForm, title_ar: e.target.value })} />
                    <textarea placeholder={content.serviceDescriptionEn} rows="3" value={serviceForm.description_en} onChange={(e) => setServiceForm({ ...serviceForm, description_en: e.target.value })} />
                    <textarea placeholder={content.serviceDescriptionAr} rows="3" value={serviceForm.description_ar} onChange={(e) => setServiceForm({ ...serviceForm, description_ar: e.target.value })} />
                    <button type="submit" disabled={loading}>{loading ? "..." : editingServiceId ? content.update : content.save}</button>
                  </form>
                </div>
              )}

              {openAdminForm === "package" && (
                <div className="addProjectBox qjsEditor">
                  <div className="qjsEditorHeader"><div className="qjsContentSymbol"><Edit3 size={26}/></div><div><span>{isAr?"مركز تحرير المحتوى":"CONTENT EDITOR"}</span><h2>{editingPackageId ? content.update : content.addPackage}</h2></div><button type="button" className="secondary qjsEditorClose" disabled={loading} aria-label={isAr?"إغلاق":"Close"} onClick={()=>setOpenAdminForm("")}><X size={20}/></button></div>
                  <form className="quoteForm" onSubmit={savePackage}>
                    <input placeholder={content.packageTitleEn} value={packageForm.title_en} onChange={(e) => setPackageForm({ ...packageForm, title_en: e.target.value })} />
                    <input placeholder={content.packageTitleAr} value={packageForm.title_ar} onChange={(e) => setPackageForm({ ...packageForm, title_ar: e.target.value })} />
                    <input placeholder={content.packagePrice} value={packageForm.price} onChange={(e) => setPackageForm({ ...packageForm, price: e.target.value })} />
                    <textarea placeholder={content.packageDescriptionEn} rows="3" value={packageForm.description_en} onChange={(e) => setPackageForm({ ...packageForm, description_en: e.target.value })} />
                    <textarea placeholder={content.packageDescriptionAr} rows="3" value={packageForm.description_ar} onChange={(e) => setPackageForm({ ...packageForm, description_ar: e.target.value })} />
                    <textarea placeholder={content.packageFeaturesEn} rows="3" value={packageForm.features_en} onChange={(e) => setPackageForm({ ...packageForm, features_en: e.target.value })} />
                    <textarea placeholder={content.packageFeaturesAr} rows="3" value={packageForm.features_ar} onChange={(e) => setPackageForm({ ...packageForm, features_ar: e.target.value })} />
                    <button type="submit" disabled={loading}>{loading ? "..." : editingPackageId ? content.update : content.save}</button>
                  </form>
                </div>
              )}

              {openAdminForm === "footer" && (
                <div className="addProjectBox qjsEditor">
                  <div className="qjsEditorHeader"><div className="qjsContentSymbol"><Edit3 size={26}/></div><div><span>{isAr?"مركز تحرير المحتوى":"CONTENT EDITOR"}</span><h2>{content.editFooter}</h2></div><button type="button" className="secondary qjsEditorClose" disabled={loading} aria-label={isAr?"إغلاق":"Close"} onClick={()=>setOpenAdminForm("")}><X size={20}/></button></div>
                  <form className="quoteForm" onSubmit={saveFooter}>
                    <input placeholder={content.footerPhone} value={footerForm.phone} onChange={(e) => setFooterForm({ ...footerForm, phone: e.target.value })} />
                    <input placeholder={content.footerEmail} value={footerForm.email} onChange={(e) => setFooterForm({ ...footerForm, email: e.target.value })} />
                    <input placeholder={content.footerWhatsapp} value={footerForm.whatsapp} onChange={(e) => setFooterForm({ ...footerForm, whatsapp: e.target.value })} />
                    <input placeholder={content.footerFacebook} value={footerForm.facebook} onChange={(e) => setFooterForm({ ...footerForm, facebook: e.target.value })} />
                    <input placeholder={content.footerInstagram} value={footerForm.instagram} onChange={(e) => setFooterForm({ ...footerForm, instagram: e.target.value })} />
                    <input placeholder={content.footerLinkedin} value={footerForm.linkedin} onChange={(e) => setFooterForm({ ...footerForm, linkedin: e.target.value })} />
                    <input placeholder={content.footerAddressEn} value={footerForm.address_en} onChange={(e) => setFooterForm({ ...footerForm, address_en: e.target.value })} />
                    <input placeholder={content.footerAddressAr} value={footerForm.address_ar} onChange={(e) => setFooterForm({ ...footerForm, address_ar: e.target.value })} />
                    <button type="submit" disabled={loading}>{loading ? "..." : content.save}</button>
                  </form>
                </div>
              )}

              <div className="quotesSection" id="qjs-admin-projects" hidden={adminSection!=="qjs-admin-projects"}>
                <div className="qjsContentHeading"><div className="qjsContentSymbol"><Boxes size={30}/></div><div><h2>{content.projects}</h2><p>{isAr?"إدارة المحتوى المنشور":"Manage published content"} · {dbProjects.length}</p></div></div>
                <div className="qjsPortfolioTools"><input type="search" value={adminContentSearch} onChange={e=>setAdminContentSearch(e.target.value)} aria-label={isAr?"بحث المحتوى":"Search content"} placeholder={isAr?"ابحث بالاسم أو الوصف...":"Search by title or description..."}/><button type="button" className="secondary" onClick={()=>setAdminContentSearch("")}>{isAr?"مسح البحث":"Clear search"}</button></div>
                {!dbProjects.some(item=>[getText(item,"title"),getText(item,"description")].join(" ").toLowerCase().includes(adminContentSearch.trim().toLowerCase())) && <div className="qjsContentEmpty"><Boxes size={40}/><strong>{isAr?"لا توجد نتائج":"No results"}</strong><p>{isAr?"أضف محتوى جديداً أو غيّر عبارة البحث.":"Add content or change your search."}</p></div>}
                <div className="quotesGrid qjsContentGrid">
                  {dbProjects.filter(item=>[getText(item,"title"),getText(item,"description")].join(" ").toLowerCase().includes(adminContentSearch.trim().toLowerCase())).map((project) => (
                    <div className="quoteCard" key={project.id}>
                      {project.image_url && <img className="projectImage" src={project.image_url} alt={getText(project, "title")} />}
                      <div className="quoteTop">
                        <h3>{getText(project, "title")}</h3>
                        <span>{getText(project, "category")}</span>
                      </div>
                      <div className="quoteMessage">{getText(project, "description")}</div>
                      <div className="quoteActions">
                        <button className="secondary smallAction" onClick={() => editProject(project)}><Edit3 size={15} /> {content.edit}</button>
                        <button
                          className="secondary smallAction"
                          onClick={() => {
                            setOpenAdminForm("screenshots");
                            setScreenshotForm({ ...screenshotForm, project_id: project.id });
                            fetchScreenshots(project.id);
                          }}
                        >
                          <Images size={15} /> {content.addScreenshots}
                        </button>
                        <button className="primary smallAction" onClick={() => deleteRow("projects", project.id, fetchProjects)}><Trash2 size={15} /> {content.delete}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="quotesSection" id="qjs-admin-services" hidden={adminSection!=="qjs-admin-services"}>
                <div className="qjsContentHeading"><div className="qjsContentSymbol"><Layers3 size={30}/></div><div><h2>{content.servicesTitle}</h2><p>{isAr?"إدارة المحتوى المنشور":"Manage published content"} · {dbServices.length}</p></div></div>
                <div className="qjsPortfolioTools"><input type="search" value={adminContentSearch} onChange={e=>setAdminContentSearch(e.target.value)} aria-label={isAr?"بحث المحتوى":"Search content"} placeholder={isAr?"ابحث بالاسم أو الوصف...":"Search by title or description..."}/><button type="button" className="secondary" onClick={()=>setAdminContentSearch("")}>{isAr?"مسح البحث":"Clear search"}</button></div>
                {!dbServices.some(item=>[getText(item,"title"),getText(item,"description")].join(" ").toLowerCase().includes(adminContentSearch.trim().toLowerCase())) && <div className="qjsContentEmpty"><Layers3 size={40}/><strong>{isAr?"لا توجد نتائج":"No results"}</strong><p>{isAr?"أضف محتوى جديداً أو غيّر عبارة البحث.":"Add content or change your search."}</p></div>}
                <div className="quotesGrid qjsContentGrid">
                  {dbServices.filter(item=>[getText(item,"title"),getText(item,"description")].join(" ").toLowerCase().includes(adminContentSearch.trim().toLowerCase())).map((service) => (
                    <div className="quoteCard" key={service.id}>
                      <div className="quoteTop"><h3>{getText(service, "title")}</h3></div>
                      <div className="quoteMessage">{getText(service, "description")}</div>
                      <div className="quoteActions">
                        <button className="secondary smallAction" onClick={() => editService(service)}><Edit3 size={15} /> {content.edit}</button>
                        <button className="primary smallAction" onClick={() => deleteRow("services", service.id, fetchServices)}><Trash2 size={15} /> {content.delete}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="quotesSection" id="qjs-admin-packages" hidden={adminSection!=="qjs-admin-packages"}>
                <div className="qjsContentHeading"><div className="qjsContentSymbol"><Gem size={30}/></div><div><h2>{content.packagesTitle}</h2><p>{isAr?"إدارة المحتوى المنشور":"Manage published content"} · {dbPackages.length}</p></div></div>
                <div className="qjsPortfolioTools"><input type="search" value={adminContentSearch} onChange={e=>setAdminContentSearch(e.target.value)} aria-label={isAr?"بحث المحتوى":"Search content"} placeholder={isAr?"ابحث بالاسم أو الوصف...":"Search by title or description..."}/><button type="button" className="secondary" onClick={()=>setAdminContentSearch("")}>{isAr?"مسح البحث":"Clear search"}</button></div>
                {!dbPackages.some(item=>[getText(item,"title"),getText(item,"description")].join(" ").toLowerCase().includes(adminContentSearch.trim().toLowerCase())) && <div className="qjsContentEmpty"><Gem size={40}/><strong>{isAr?"لا توجد نتائج":"No results"}</strong><p>{isAr?"أضف محتوى جديداً أو غيّر عبارة البحث.":"Add content or change your search."}</p></div>}
                <div className="quotesGrid qjsContentGrid">
                  {dbPackages.filter(item=>[getText(item,"title"),getText(item,"description")].join(" ").toLowerCase().includes(adminContentSearch.trim().toLowerCase())).map((pkg) => (
                    <div className="quoteCard" key={pkg.id}>
                      <div className="quoteTop"><h3>{getText(pkg, "title")}</h3><span>{pkg.price}</span></div>
                      <div className="quoteMessage">{getText(pkg, "description")}</div>
                      <div className="quoteActions">
                        <button className="secondary smallAction" onClick={() => editPackage(pkg)}><Edit3 size={15} /> {content.edit}</button>
                        <button className="primary smallAction" onClick={() => deleteRow("packages", pkg.id, fetchPackages)}><Trash2 size={15} /> {content.delete}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="quotesSection" id="qjs-admin-quotes" hidden={adminSection!=="qjs-admin-quotes"}>
                <div className="qjsInquiryHeading"><div><h2>{content.quoteRequests}</h2><p>{isAr?"متابعة طلبات العملاء وتصدير نتائج البحث":"Track customers and export filtered results"}</p></div><button type="button" className="secondary" disabled={!filteredQuotes.length} onClick={exportInquiries}><Download size={18}/> {isAr?"تصدير CSV":"Export CSV"} ({filteredQuotes.length})</button></div>
                <div className="qjsQuoteSummary">
                  {["new","contacted","approved","rejected"].map((status,index)=><button type="button" key={status} aria-pressed={quoteStatusFilter===status} onClick={()=>setQuoteStatusFilter(v=>v===status?"":status)}><strong>{quotes.filter(q=>(q.status||"new")===status).length}</strong><span>{[content.statusNew,content.statusContacted,content.statusApproved,content.statusRejected][index]}</span></button>)}
                </div>
                <div className="qjsPortfolioTools">
                  <input type="search" aria-label={isAr?"بحث الطلبات":"Search inquiries"} placeholder={isAr?"بحث بالاسم أو الهاتف أو البريد...":"Search name, phone or email..."} value={quoteSearch} onChange={e=>setQuoteSearch(e.target.value)}/>
                  <button type="button" className="secondary" onClick={()=>{setQuoteSearch("");setQuoteStatusFilter("");}}>{isAr?"عرض جميع النتائج":"Show all"}</button>
                  <span role="status">{filteredQuotes.length} / {quotes.length}</span>
                </div>
                {filteredQuotes.length === 0 ? (
                  <div className="quoteEmpty">{quoteLoad.state==="error"?(isAr?"لم يتم تحميل الطلبات. اضغط تحديث الطلبات لإعادة المحاولة.":"Inquiries were not loaded. Select Refresh inquiries to retry."):quoteLoad.state==="loading"?(isAr?"جارٍ تحميل الطلبات…":"Loading inquiries…"):content.noQuotes}</div>
                ) : (
                  <div className="quotesGrid">
                    {filteredQuotes.map((quote) => (
                      <div className={`quoteCard quoteCardPremium quoteStatus-${quote.status || "new"}`} key={quote.id}>
                        <div className="quoteTop">
                          <h3>{quote.full_name}</h3>
                          <span>{quote.created_at ? new Date(quote.created_at).toLocaleDateString() : ""}</span>
                        </div>

                        <div className="quoteInfoGrid">
                          <div>
                            <small>{content.quoteContact}</small>
                            <p><Mail size={15} /> {quote.email}</p>
                            <p><Phone size={15} /> {quote.phone}</p>
                          </div>
                          <div>
                            <small>{content.quoteProject}</small>
                            <p>{quote.project_type}</p>
                          </div>
                        </div>

                        <div className="quoteMessage">
                          <strong>{content.quoteMessage}: </strong>
                          {quote.message || (isAr ? "لا توجد رسالة" : "No message")}
                        </div>

                        <div className="quoteActions">
                          <select
                            className="statusSelect"
                            value={quote.status || "new"}
                            disabled={loading}
                            onChange={(e) => updateQuoteStatus(quote.id, e.target.value)}
                          >
                            <option value="new">{content.statusNew}</option>
                            <option value="contacted">{content.statusContacted}</option>
                            <option value="approved">{content.statusApproved}</option>
                            <option value="rejected">{content.statusRejected}</option>
                          </select>

                          <a className="primary smallAction" href={`tel:${quote.phone}`}>{content.callClient}</a>
                          <a className="secondary smallAction" href={`mailto:${quote.email}`}>{content.emailClient}</a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {selectedProject && (
        <div className="projectModalOverlay" onClick={() => setSelectedProject(null)}>
          <div className="projectModal qjsDetail" role="dialog" aria-modal="true" aria-label={getText(selectedProject, "title")} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="qjsDetailClose" aria-label={content.close} onClick={() => setSelectedProject(null)}><X size={22}/></button>
            {!selectedProject.image_url && <div className="qjsProjectVisual qjsDetailVisual" aria-hidden="true"><div className="qjsProjectRing"/><MonitorSmartphone size={64}/><span>Q JORDAN SOFT</span></div>}
            {selectedProject.image_url && <img className="projectModalImage" src={selectedProject.image_url} alt={getText(selectedProject, "title")} />}

            <span className="badge">{getText(selectedProject, "category") || selectedProject.tag}</span>
            <h2>{getText(selectedProject, "title")}</h2>
            <p>{getText(selectedProject, "description")}</p>

            <div className="modalInfoGrid">
              <div>
                <h3>{content.projectDetails}</h3>
                <p>{getText(selectedProject, "details") || getText(selectedProject, "description")}</p>
              </div>
              <div>
                <h3>{content.technologies}</h3>
                <p>{getText(selectedProject, "technologies") || (isAr ? "التفاصيل التقنية غير منشورة بعد" : "Technical details not published yet")}</p>
              </div>
            </div>

            <section className="qjsDemo" aria-label={isAr ? "عرض تعريفي" : "Product introduction"}>
              <div className="qjsDemoStage" key={demoStep}>
                <div className="qjsDemoOrbit" aria-hidden="true"/>
                {demoStep === 0 ? <MonitorSmartphone size={58}/> : demoStep === 1 ? <Layers3 size={58}/> : <MessageSquareQuote size={58}/>}
                <small>Q JORDAN SOFT</small>
                <h3>{demoStep === 0 ? getText(selectedProject,"title") : demoStep === 1 ? (isAr ? "عن النظام" : "About the system") : (isAr ? "تواصل معنا" : "Contact us")}</h3>
                <p>{demoStep === 0 ? (getText(selectedProject,"category") || selectedProject.tag) : demoStep === 1 ? getText(selectedProject,"description") : (isAr ? "ناقش احتياجات مشروعك معنا" : "Discuss your project requirements with us")}</p>
              </div>
              <div className="qjsDemoControls">
                <button type="button" className="secondary" onClick={() => setDemoPlaying(v => !v)}>{demoPlaying ? (isAr ? "إيقاف مؤقت" : "Pause") : (isAr ? "تشغيل العرض" : "Play introduction")}</button>
                {[0,1,2].map(step => <button type="button" key={step} aria-label={`Slide ${step+1}`} aria-pressed={demoStep===step} onClick={() => setDemoStep(step)}>{step+1}</button>)}
                <small>{isAr ? "عرض متحرك توضيحي" : "Animated illustration"}</small>
              </div>
            </section>
            <div className="projectScreenshotsSection">
              <div className="galleryHeader">
                <span className="badge"><Images size={16} /> {content.screenshotsTitle}</span>
                <p>{content.screenshotsText}</p>
              </div>

              {screenshots.length === 0 ? (
                <div className="emptyGallery">{content.noScreenshots}</div>
              ) : (
                <div className="screenshotsGrid">
                  {screenshots.map((shot, index) => (
                    <div className="screenshotCard" key={shot.id}>
                      <button type="button" className="qjsGalleryThumb" onClick={()=>setGalleryIndex(index)} aria-label={isAr?"تكبير الصورة":"Enlarge screenshot"}><img loading="lazy" src={shot.image_url} alt={getText(shot,"title") || "Project screenshot"}/><span><Images size={16}/> {isAr?"تكبير":"Enlarge"}</span></button>
                      <div className="screenshotContent">
                        <h3>{getText(shot, "title") || content.screenshotsTitle}</h3>
                        <p>{getText(shot, "description")}</p>
                        {admin && (
                          <button className="dangerMiniBtn" onClick={() => deleteScreenshot(shot.id, shot.project_id)}>
                            <Trash2 size={14} /> {content.deleteScreenshot}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {galleryIndex!==null && screenshots[galleryIndex] && <div className="qjsGalleryViewer" role="dialog" aria-label={isAr?"معرض الصور":"Screenshot viewer"}><div className="qjsGalleryTop"><strong>{getText(screenshots[galleryIndex],"title") || content.screenshotsTitle}</strong><button type="button" onClick={()=>setGalleryIndex(null)} aria-label={content.close}><X size={24}/></button></div><img src={screenshots[galleryIndex].image_url} alt={getText(screenshots[galleryIndex],"title") || "Project screenshot"}/><div className="qjsGalleryControls"><button type="button" onClick={()=>setGalleryIndex(i=>(i+screenshots.length-1)%screenshots.length)}>{isAr?"السابق":"Previous"}</button><span>{galleryIndex+1} / {screenshots.length}</span><button type="button" onClick={()=>setGalleryIndex(i=>(i+1)%screenshots.length)}>{isAr?"التالي":"Next"}</button></div></div>}
            <div className="modalFeaturesBox">
              <h3>{content.features}</h3>
              <ul>
                {getList(selectedProject, "features").length > 0 ? (
                  getList(selectedProject, "features").map((feature, index) => <li key={index}>✓ {feature}</li>)
                ) : (
                  <li>{isAr ? "سيتم نشر تفاصيل الخصائص لاحقاً" : "Feature details are not published yet"}</li>
                )}
              </ul>
            </div>

            <div className="modalActions">
              {selectedProject.app_url && (
                <a className="primary smallAction" href={selectedProject.app_url} target="_blank" rel="noreferrer">
                  <Download size={16} /> {content.downloadApp}
                </a>
              )}
              <button className="primary" onClick={() => requestRelatedQuote(selectedProject,"project")}>{content.contactUs}</button>
              <button className="secondary" onClick={() => setSelectedProject(null)}>{content.close}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}