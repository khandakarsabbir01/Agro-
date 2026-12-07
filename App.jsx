import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Activity, ArrowDownLeft, ArrowUpRight, Beef, CalendarDays, ChartNoAxesCombined, ChevronDown, CircleDollarSign, ClipboardList, Download, FileText, Home, LogOut, Menu, Milk, Plus, Settings, ShieldCheck, Users, Wallet, X } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const categories = {
  income: ['দুধ বিক্রি', 'অন্যান্য আয়'],
  expense: ['গরুর খাদ্য', 'ঔষধ ও চিকিৎসা', 'বিদ্যুৎ বিল', 'কর্মচারীর বেতন', 'পরিবহন', 'মেরামত', 'অন্যান্য খরচ'],
  owner_deposit: ['মালিকের মূলধন জমা'],
  owner_withdrawal: ['মালিকের ব্যক্তিগত উত্তোলন']
};
const labels = { income:'আয়', expense:'ব্যয়', owner_deposit:'মালিকের জমা', owner_withdrawal:'মালিকের উত্তোলন' };
const money = n => '৳' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits:2 });
const dateNow = () => new Date().toISOString().slice(0,10);

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [farm, setFarm] = useState('dairy');
  const [tab, setTab] = useState('dashboard');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({transaction_date:dateNow(), type:'income', category:'দুধ বিক্রি', amount:'', quantity:'', unit:'কেজি', counterparty:'', notes:''});
  const [month, setMonth] = useState(dateNow().slice(0,7));
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadProfile(); else {setProfile(null);setRows([]);} }, [session, farm]);
  async function loadProfile() {
    setLoading(true);
    const {data:p} = await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
    setProfile(p);
    const {data:f} = await supabase.from('farms').select('*').eq('farm_type',farm).maybeSingle();
    if (f) {
      const {data:r,error} = await supabase.from('transactions').select('*').eq('farm_id',f.id).order('transaction_date',{ascending:false}).limit(500);
      if(error) setNotice(error.message); else setRows(r || []);
    } else setRows([]);
    setLoading(false);
  }
  async function authenticate(e) {
    e.preventDefault(); setNotice('');
    const action = authMode === 'login' ? supabase.auth.signInWithPassword({email,password}) : supabase.auth.signUp({email,password});
    const {error} = await action;
    setNotice(error ? error.message : authMode === 'login' ? 'লগইন সফল হয়েছে।' : 'অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল ভেরিফিকেশন লাগতে পারে।');
  }
  async function saveEntry(e) {
    e.preventDefault(); setNotice('');
    const {data:f} = await supabase.from('farms').select('id').eq('farm_type',farm).maybeSingle();
    if (!f) { setNotice('ডাটাবেজে এই ফার্ম তৈরি নেই। আগে SQL সেটআপ সম্পন্ন করুন।'); return; }
    const payload = {...form, farm_id:f.id, amount:Number(form.amount), quantity:form.quantity ? Number(form.quantity) : null, created_by:session.user.id};
    const {error} = await supabase.from('transactions').insert(payload);
    if(error) setNotice(error.message); else {setNotice('হিসাব সংরক্ষণ হয়েছে।');setShowForm(false);setForm({...form,amount:'',quantity:'',counterparty:'',notes:''});loadProfile();}
  }
  async function deleteEntry(id) {
    if(!confirm('এই হিসাবটি মুছে ফেলতে চান?')) return;
    const {error} = await supabase.from('transactions').delete().eq('id',id);
    setNotice(error ? error.message : 'হিসাব মুছে ফেলা হয়েছে।'); loadProfile();
  }

  const filtered = rows.filter(r => r.transaction_date?.startsWith(month));
  const stats = useMemo(() => {
    const sum = (arr,t) => arr.filter(x=>x.type===t).reduce((a,x)=>a+Number(x.amount),0);
    const milk = rows.filter(x=>x.category==='দুধ বিক্রি').reduce((a,x)=>a+Number(x.quantity||0),0);
    return {income:sum(filtered,'income'),expense:sum(filtered,'expense'),deposit:sum(filtered,'owner_deposit'),withdraw:sum(filtered,'owner_withdrawal'),milk};
  },[rows,month]);
  const yearRows = rows.filter(r=>r.transaction_date?.startsWith(month.slice(0,4)));
  const chart = Array.from({length:12},(_,i)=>{
    const m=String(i+1).padStart(2,'0'), rs=rows.filter(r=>r.transaction_date?.startsWith(`${month.slice(0,4)}-${m}`));
    return {month:['জানু','ফেব্রু','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগ','সেপ্টে','অক্টো','নভে','ডিসে'][i], আয়:rs.filter(x=>x.type==='income').reduce((a,x)=>a+Number(x.amount),0), ব্যয়:rs.filter(x=>x.type==='expense').reduce((a,x)=>a+Number(x.amount),0)};
  });
  const nav = [{id:'dashboard',name:'ড্যাশবোর্ড',icon:Home},{id:'transactions',name:'লেনদেনের খাতা',icon:ClipboardList},{id:'reports',name:'মাসিক ও বাৎসরিক রিপোর্ট',icon:ChartNoAxesCombined},{id:'team',name:'ব্যবহারকারী ও ভূমিকা',icon:Users}];

  if (!supabase) return <SetupScreen />;
  if (!session) return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark"><Beef size={28}/></div><p className="eyebrow">KHANDAKER ALTAF AGRO</p><h1>ফার্ম হিসাব ব্যবস্থাপনা</h1><p className="muted">আপনার খামারের আয়-ব্যয়, দুধ বিক্রি ও মূলধনের হিসাব এক জায়গায়।</p><form onSubmit={authenticate}><label>ইমেইল<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="name@example.com"/></label><label>পাসওয়ার্ড<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="6" placeholder="কমপক্ষে ৬ অক্ষর"/></label><button className="primary full">{authMode==='login'?'লগইন করুন':'অ্যাকাউন্ট তৈরি করুন'}</button></form><button className="link-btn" onClick={()=>setAuthMode(authMode==='login'?'signup':'login')}>{authMode==='login'?'নতুন অ্যাকাউন্ট তৈরি করবেন?':'আগে অ্যাকাউন্ট আছে? লগইন করুন'}</button>{notice&&<p className="notice">{notice}</p>}</div></div>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'open':''}`}><div className="brand"><div className="brand-mark"><Beef/></div><div><b>Khandaker Altaf</b><small>AGRO MANAGEMENT</small></div><button className="mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="farm-switch"><span>বর্তমান ফার্ম</span><select value={farm} onChange={e=>setFarm(e.target.value)}><option value="dairy">গরুর খামার</option><option value="poultry">পোল্ট্রি ফার্ম</option></select><small>পোল্ট্রি ফার্ম ভবিষ্যতে সক্রিয় করা যাবে</small></div>
      <p className="nav-caption">WORKSPACE</p>{nav.map(n=><button key={n.id} className={`nav-item ${tab===n.id?'active':''}`} onClick={()=>{setTab(n.id);setMobileNav(false)}}><n.icon size={18}/>{n.name}</button>)}
      <div className="sidebar-bottom"><div className="secure"><ShieldCheck size={17}/><span>নিরাপদ ডাটাবেজ<br/><small>Role-based access</small></span></div><button className="nav-item" onClick={()=>supabase.auth.signOut()}><LogOut size={18}/>লগআউট</button></div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)} />}
    <main className="main"><header className="topbar"><button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div><p className="eyebrow">FARM ACCOUNTING / {farm==='dairy'?'DAIRY':'POULTRY'}</p><h2>{nav.find(n=>n.id===tab)?.name}</h2></div><div className="user-pill"><div className="avatar">{session.user.email?.[0]?.toUpperCase()}</div><span>{session.user.email}<small>{profile?.role||'role pending'}</small></span><ChevronDown size={16}/></div></header>
      {notice&&<div className="notice-bar">{notice}<button onClick={()=>setNotice('')}><X size={16}/></button></div>}
      {tab==='dashboard'&&<><section className="welcome"><div><p className="eyebrow">OVERVIEW · {new Date().toLocaleDateString('bn-BD',{month:'long',year:'numeric'})}</p><h1>আসসালামু আলাইকুম 👋</h1><p>আপনার ফার্মের হিসাবের সারসংক্ষেপ এখানে দেখুন।</p></div><button className="primary" onClick={()=>setShowForm(true)}><Plus size={18}/> নতুন হিসাব যোগ করুন</button></section>
        <div className="filter-row"><label>মাস নির্বাচন <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label><span className="muted">সর্বশেষ ৫০০টি লেনদেন থেকে হিসাব</span></div>
        <section className="stats-grid"><Stat icon={ArrowDownLeft} title="মাসের মোট আয়" value={money(stats.income)} tone="green"/><Stat icon={ArrowUpRight} title="মাসের মোট ব্যয়" value={money(stats.expense)} tone="red"/><Stat icon={CircleDollarSign} title="মাসের লাভ / লোকসান" value={money(stats.income-stats.expense)} tone="blue"/><Stat icon={Milk} title="দুধ বিক্রির পরিমাণ (সর্বমোট)" value={`${stats.milk.toLocaleString('bn-BD')} কেজি`} tone="amber"/></section>
        <section className="content-grid"><div className="panel chart-panel"><div className="panel-head"><div><h3>আয় বনাম ব্যয়</h3><p>নির্বাচিত বছরের মাসভিত্তিক তুলনা</p></div><ChartNoAxesCombined/></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month" tickLine={false}/><YAxis tickFormatter={v=>v>=1000?`${v/1000}k`:v}/><Tooltip formatter={v=>money(v)}/><Bar dataKey="আয়" fill="#1f9d72" radius={[5,5,0,0]}/><Bar dataKey="ব্যয়" fill="#e26b70" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></div>
          <div className="panel quick-panel"><div className="panel-head"><div><h3>মালিকের হিসাব</h3><p>ব্যবসার মূলধন ও উত্তোলন</p></div><Wallet/></div><div className="quick-line"><span>মালিকের মোট জমা</span><b>{money(stats.deposit)}</b></div><div className="quick-line"><span>মালিকের মোট উত্তোলন</span><b>{money(stats.withdraw)}</b></div><div className="quick-line total"><span>নিট মূলধন</span><b>{money(stats.deposit-stats.withdraw)}</b></div><p className="hint">মালিকের জমা/উত্তোলন আয়-ব্যয়ের লাভ-লোকসানে অন্তর্ভুক্ত নয়।</p></div></section>
        <section className="panel table-panel"><div className="panel-head"><div><h3>সাম্প্রতিক লেনদেন</h3><p>সর্বশেষ ৮টি হিসাব</p></div><button className="text-btn" onClick={()=>setTab('transactions')}>সব দেখুন →</button></div><TransactionTable rows={rows.slice(0,8)} onDelete={deleteEntry}/></section>
      </>}
      {tab==='transactions'&&<section className="panel table-panel"><div className="panel-head"><div><h3>লেনদেনের খাতা</h3><p>সকল আয়, ব্যয়, মালিকের জমা ও উত্তোলন</p></div><button className="primary" onClick={()=>setShowForm(true)}><Plus size={17}/> হিসাব যোগ করুন</button></div><TransactionTable rows={rows} onDelete={deleteEntry}/></section>}
      {tab==='reports'&&<><section className="stats-grid"><Stat icon={CalendarDays} title="নির্বাচিত মাসের আয়" value={money(stats.income)} tone="green"/><Stat icon={Activity} title="নির্বাচিত মাসের ব্যয়" value={money(stats.expense)} tone="red"/><Stat icon={Wallet} title="বছরের মোট আয়" value={money(yearRows.filter(x=>x.type==='income').reduce((a,x)=>a+Number(x.amount),0))} tone="blue"/><Stat icon={FileText} title="বছরের মোট ব্যয়" value={money(yearRows.filter(x=>x.type==='expense').reduce((a,x)=>a+Number(x.amount),0))} tone="amber"/></section><div className="panel"><div className="panel-head"><div><h3>রিপোর্টের সময় নির্বাচন</h3><p>মাস ও বছর পরিবর্তন করে রিপোর্ট দেখুন</p></div><input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></div><div className="report-summary"><div><span>মাসের নিট লাভ/লোকসান</span><b>{money(stats.income-stats.expense)}</b></div><div><span>মাসে দুধ বিক্রি</span><b>{filtered.filter(x=>x.category==='দুধ বিক্রি').reduce((a,x)=>a+Number(x.quantity||0),0).toLocaleString('bn-BD')} কেজি</b></div><div><span>বছরের নিট লাভ/লোকসান</span><b>{money(yearRows.filter(x=>x.type==='income').reduce((a,x)=>a+Number(x.amount),0)-yearRows.filter(x=>x.type==='expense').reduce((a,x)=>a+Number(x.amount),0))}</b></div></div><button className="secondary" onClick={()=>downloadCSV(filtered)}><Download size={17}/> নির্বাচিত মাসের রিপোর্ট CSV ডাউনলোড</button></div></>}
      {tab==='team'&&<div className="panel"><h3>ব্যবহারকারী ও ভূমিকা</h3><p className="muted">এই সংস্করণে Owner, Manager ও Employee ভূমিকার ডাটাবেজ কাঠামো প্রস্তুত। নতুন ব্যবহারকারী যোগ ও ভূমিকা পরিবর্তনের জন্য Supabase Dashboard-এর profiles টেবিল ব্যবহার করুন।</p><div className="role-grid"><Role name="Owner" desc="সব ফার্ম, সব হিসাব, ব্যবহারকারী ও সেটিংস নিয়ন্ত্রণ"/><Role name="Manager" desc="দৈনিক লেনদেন, কর্মচারী ও রিপোর্ট পরিচালনা"/><Role name="Employee" desc="অনুমোদিত হিসাব এন্ট্রি; সীমিত অ্যাক্সেস"/></div><p className="hint">নিরাপত্তার জন্য নতুন সাইন-আপ ডিফল্টভাবে Employee হবে। Owner অনুমতি ডাটাবেজ থেকে নির্ধারণ করতে হবে।</p></div>}
    </main>
    {showForm&&<div className="modal-backdrop" onClick={()=>setShowForm(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">NEW RECORD</p><h3>নতুন হিসাব যোগ করুন</h3></div><button className="icon-btn" onClick={()=>setShowForm(false)}><X/></button></div><form onSubmit={saveEntry}><label>হিসাবের ধরন<select value={form.type} onChange={e=>setForm({...form,type:e.target.value,category:categories[e.target.value][0]})}>{Object.entries(labels).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><label>খাত<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories[form.type].map(c=><option key={c}>{c}</option>)}</select></label><div className="form-row"><label>তারিখ<input type="date" value={form.transaction_date} onChange={e=>setForm({...form,transaction_date:e.target.value})} required/></label><label>টাকার পরিমাণ (৳)<input type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} required/></label></div>{form.category==='দুধ বিক্রি'&&<div className="form-row"><label>পরিমাণ<input type="number" min="0" step="0.01" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/></label><label>একক<select value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}><option>কেজি</option><option>লিটার</option></select></label></div>}<label>ক্রেতা / সরবরাহকারী / বিবরণ<input value={form.counterparty} onChange={e=>setForm({...form,counterparty:e.target.value})} placeholder="নাম (ঐচ্ছিক)"/></label><label>নোট<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="অতিরিক্ত তথ্য"/></label><button className="primary full">হিসাব সংরক্ষণ করুন</button></form></div></div>}
  </div>;
}

function Stat({icon:Icon,title,value,tone}) {return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><p>{title}</p><strong>{value}</strong></div>}
function Role({name,desc}) {return <div className="role-card"><ShieldCheck/><b>{name}</b><p>{desc}</p></div>}
function TransactionTable({rows,onDelete}) {return <div className="table-scroll"><table><thead><tr><th>তারিখ</th><th>খাত</th><th>ধরন</th><th>পরিমাণ</th><th>টাকা</th><th>বিবরণ</th><th></th></tr></thead><tbody>{rows.length?rows.map(r=><tr key={r.id}><td>{new Date(r.transaction_date+'T00:00:00').toLocaleDateString('bn-BD')}</td><td>{r.category}</td><td><span className={`type-tag ${r.type}`}>{labels[r.type]}</span></td><td>{r.quantity?`${Number(r.quantity).toLocaleString('bn-BD')} ${r.unit||''}`:'—'}</td><td className="amount">{money(r.amount)}</td><td>{r.counterparty||r.notes||'—'}</td><td><button className="delete-btn" onClick={()=>onDelete(r.id)}>মুছুন</button></td></tr>):<tr><td colSpan="7" className="empty">এখনো কোনো হিসাব যোগ করা হয়নি।</td></tr>}</tbody></table></div>}
function downloadCSV(rows) {const header=['তারিখ','ধরন','খাত','টাকা','পরিমাণ','একক','বিবরণ','নোট'];const lines=rows.map(r=>[r.transaction_date,labels[r.type],r.category,r.amount,r.quantity||'',r.unit||'',r.counterparty||'',r.notes||'']);const csv=[header,...lines].map(a=>a.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='altaf-agro-report.csv';a.click();URL.revokeObjectURL(a.href);}
function SetupScreen(){return <div className="auth-wrap"><div className="auth-card setup"><div className="brand-mark"><Beef/></div><p className="eyebrow">KHANDAKER ALTAF AGRO</p><h1>ডাটাবেজ সংযোগ বাকি</h1><p>ওয়েবসাইটের ফাইল প্রস্তুত। চালু করতে Supabase প্রজেক্ট তৈরি করে URL ও Anon Key যুক্ত করতে হবে।</p><ol><li>Supabase-এ নতুন প্রজেক্ট তৈরি করুন।</li><li><code>supabase/schema.sql</code> ফাইলের SQL Editor-এ রান করুন।</li><li><code>.env.example</code> কপি করে <code>.env</code> করুন এবং Supabase URL ও anon key বসান।</li><li><code>npm install</code> তারপর <code>npm run dev</code> চালান।</li></ol><p className="hint">ডাটাবেজ সংযোগ না থাকায় কোনো হিসাব এখনো সংরক্ষণ হচ্ছে না।</p></div></div>}
export default App;
