import {useState,useMemo,useEffect,useRef} from 'react';
import {DESIGNS,cardStyle,fileToCard} from './designs';
import {useLiveQuery} from 'dexie-react-hooks';
import {db,exportJson,importJson} from './db';
import {recommend,cardStats,daysAgo,PERIODS} from './recommend';
import type {Card,Op,Template} from './types';

const money=(n:number)=>n.toLocaleString('uk-UA',{maximumFractionDigits:2})+' ₴';
const fmt=(t:number)=>new Date(t).toLocaleString('uk-UA',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'});
const loc=(t:number)=>new Date(t-new Date(t).getTimezoneOffset()*6e4).toISOString().slice(0,16);
const CATS=['Продукти','Транспорт','Кафе','Зв\'язок','Інше'];
const cname=(c?:Card)=>c?`${c.bank} · ${c.name} ••${c.last4}`:'(видалена)';
const download=(name:string,data:string,type:string)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();};
const monthStart=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1).getTime();};

function CardView({c,s,off,onClick}:{c:Card;s?:any;off?:boolean;onClick?:()=>void}){
 return <div className={'cv'+(off||c.status!=='active'||c.excluded?' off':'')} style={cardStyle(c)} onClick={onClick}>
  <div className="row sp"><b>{c.bank}</b><i className="chip"/><span style={{opacity:.85}}>{c.network}</span></div>
  <div><div>{c.name}</div><div className="row sp"><span>•••• {c.last4}</span>
  {s&&<span style={{fontSize:12}}>{s.m} оп. · {money(s.sum)}</span>}</div></div></div>;
}
function Deck({rank,st,reason,period,setPeriod,onPay,onSel}:any){
 const ref=useRef<HTMLDivElement>(null);const [i,setI]=useState(0);const key=rank.map((c:Card)=>c.id).join();
 useEffect(()=>{ref.current?.scrollTo({left:0,behavior:'smooth'});setI(0);},[key]);
 useEffect(()=>{onSel(rank[i]?.id);},[i,key]);
 const onScroll=()=>{const el=ref.current!;const mid=el.scrollLeft+el.clientWidth/2;let b=0,d=1e9;
  Array.from(el.children).forEach((ch:any,k)=>{const x=Math.abs(ch.offsetLeft+ch.offsetWidth/2-mid);if(x<d){d=x;b=k;}});setI(b);};
 const n=Math.min(i,rank.length-1);const c:Card=rank[n];const s=st.get(c.id);
 return <div className="box hero"><div className="deck" ref={ref} onScroll={onScroll}>
   {rank.map((x:Card,k:number)=><div key={x.id} className={'slide'+(k===n?' cur':'')}><span className="num">{k+1}</span><CardView c={x}/></div>)}</div>
  <div className="row sp" style={{marginTop:10}}><b>№{n+1} з {rank.length}</b><span className="mu">{n===0?'рекомендована':'гортайте вбік ↔'}</span></div>
  <p className="mu">7 дн.: <b>{s.n7}</b> · 30 дн.: <b>{s.n30}</b> · всього: <b>{s.total}</b> · остання: {s.last?fmt(s.last):'—'}</p>
  {n===0&&<p>{reason}</p>}
  <button className="pr big" style={{width:'100%'}} onClick={()=>onPay(c.id)}>Оплатив · {c.bank} ••{c.last4}</button>
  <div className="row" style={{marginTop:10}}><span className="mu">Період аналізу:</span>{PERIODS.map(([v,l])=><button key={v} className={'sm'+(v===period?' pr':'')} onClick={()=>setPeriod(v)}>{l}</button>)}</div></div>;
}
function Modal({children,onClose}:any){return <div className="mod" onClick={onClose}><div onClick={e=>e.stopPropagation()}>{children}</div></div>;}

function OpForm({cards,ops,tpls,init,rec,onClose,onManage}:any){
 const [f,setF]=useState({id:init.id,kind:init.kind,cardId:init.cardId??rec?.card.id??'',amount:init.amount??'',merchant:init.merchant??'',category:init.category??'Інше',comment:init.comment??'',dt:loc(init.ts??Date.now())});
 const [err,setErr]=useState('');const [busy,setBusy]=useState(false);
 const set=(k:string,v:any)=>setF({...f,[k]:v});
 const usable=cards.filter((c:Card)=>c.status!=='archived');
 const last=ops[0];
 const apply=(t:Template)=>setF({...f,kind:t.kind,amount:t.amount?String(t.amount):'',merchant:t.merchant,category:t.category});
 async function save(){
  const amount=parseFloat(String(f.amount).replace(',','.'));
  if(!f.cardId)return setErr('Оберіть картку');
  if(!(amount>0))return setErr('Сума має бути більшою за 0');
  const ts=new Date(f.dt).getTime();if(isNaN(ts))return setErr('Невірна дата');
  if(!f.id&&ops.some((o:Op)=>o.cardId===+f.cardId&&o.amount===amount&&o.merchant===f.merchant&&Math.abs(Date.now()-o.ts)<6e4)&&!confirm('Така сама операція щойно була додана. Додати ще раз?'))return;
  setBusy(true);
  await db.ops.put({...(f.id?{id:f.id}:{}),cardId:+f.cardId,amount,ts,kind:'warmup',category:f.category,merchant:f.merchant.trim(),comment:f.comment.trim()});
  onClose();
 }
 return <Modal onClose={onClose}><h3>{f.id?'Редагувати прогрів':'Прогрів'}</h3>
  {!f.id&&<div className="chips">{tpls.map((t:Template)=><button key={t.id} className="tp" onClick={()=>apply(t)}>{t.title}{t.amount?` · ${t.amount}₴`:''}</button>)}<button className="tp" onClick={onManage}>＋ шаблони</button></div>}
  
  {f.kind==='purchase'&&!f.id&&last&&<button className="sm" onClick={()=>setF({...f,merchant:last.merchant,category:last.category})}>↻ Повторити: {last.merchant||last.category}</button>}
  <label>Картка</label><select value={f.cardId} onChange={e=>set('cardId',e.target.value)}><option value="">—</option>
   {usable.map((c:Card)=><option key={c.id} value={c.id}>{cname(c)}{c.id===rec?.card.id?' ★ рекомендована':''}</option>)}</select>
  <label>Сума, ₴</label><input inputMode="decimal" value={f.amount} onChange={e=>set('amount',e.target.value)}/>
  <label>Магазин / отримувач</label><input value={f.merchant} onChange={e=>set('merchant',e.target.value)}/>
  <label>Категорія</label><select value={f.category} onChange={e=>set('category',e.target.value)}>{CATS.map(c=><option key={c}>{c}</option>)}</select>
  <label>Дата і час</label><input type="datetime-local" value={f.dt} onChange={e=>set('dt',e.target.value)}/>
  <label>Коментар</label><input value={f.comment} onChange={e=>set('comment',e.target.value)}/>
  {err&&<p style={{color:'var(--er)'}}>{err}</p>}
  <div className="row" style={{marginTop:14}}><button className="pr big" disabled={busy} onClick={save}>Зберегти</button><button onClick={onClose}>Скасувати</button></div></Modal>;
}

function CardForm({init,onClose}:any){
 const [f,setF]=useState<Card>(init);const [err,setErr]=useState('');const set=(k:string,v:any)=>setF({...f,[k]:v});
 async function save(){
  if(!f.bank.trim()||!f.name.trim())return setErr('Вкажіть банк і назву');
  if(!/^\d{4}$/.test(f.last4))return setErr('Потрібно рівно 4 останні цифри (повний номер не зберігається)');
  await db.cards.put({...f,bank:f.bank.trim(),name:f.name.trim()});onClose();
 }
 return <Modal onClose={onClose}><h3>{f.id?'Редагувати картку':'Нова картка'}</h3><CardView c={f}/>
  <label>Банк</label><input value={f.bank} onChange={e=>set('bank',e.target.value)}/>
  <label>Назва картки</label><input value={f.name} onChange={e=>set('name',e.target.value)}/>
  <label>Останні 4 цифри</label><input inputMode="numeric" maxLength={4} value={f.last4} onChange={e=>set('last4',e.target.value.replace(/\D/g,''))}/>
  <label>Платіжна система</label><select value={f.network} onChange={e=>set('network',e.target.value)}><option>Visa</option><option>Mastercard</option><option>Простір</option><option>Інша</option></select>
  <label>Дизайн картки</label>
  <div className="dz">{DESIGNS.map(d=><button key={d.id} className={'dzi'+(!f.image&&(f.design||'color')===d.id?' on':'')} style={{background:d.bg||f.color}} onClick={()=>setF({...f,design:d.id,image:''})}>{d.name}</button>)}
   <label className={'dzi'+(f.image?' on':'')} style={f.image?{background:`url(${f.image}) center/cover`}:{background:'var(--gl)'}}>＋ Своє фото<input type="file" accept="image/*" hidden onChange={async e=>{const x=e.target.files?.[0];if(x)try{setF({...f,image:await fileToCard(x)});}catch{setErr('Не вдалося прочитати зображення');}}}/></label></div>
  {!f.image&&(f.design||'color')==='color'&&<input type="color" value={f.color} onChange={e=>set('color',e.target.value)} style={{height:44,marginTop:8}}/>}
  <label>Примітка</label><input value={f.note} onChange={e=>set('note',e.target.value)}/>
  {err&&<p style={{color:'var(--er)'}}>{err}</p>}
  <div className="row" style={{marginTop:14}}><button className="pr big" onClick={save}>Зберегти</button><button onClick={onClose}>Скасувати</button></div></Modal>;
}

function TplForm({init,onClose}:any){
 const [f,setF]=useState<Template>(init);const [err,setErr]=useState('');const set=(k:string,v:any)=>setF({...f,[k]:v});
 async function save(){if(!f.title.trim())return setErr('Вкажіть назву');await db.templates.put({...f,title:f.title.trim(),amount:parseFloat(String(f.amount).replace(',','.'))||0});onClose();}
 return <Modal onClose={onClose}><h3>{f.id?'Редагувати шаблон':'Новий шаблон'}</h3>
  <label>Назва</label><input value={f.title} onChange={e=>set('title',e.target.value)}/>
  
  <label>Сума, ₴ (порожньо — вписувати щоразу)</label><input inputMode="decimal" value={f.amount||''} onChange={e=>set('amount',e.target.value)}/>
  <label>Магазин / отримувач</label><input value={f.merchant} onChange={e=>set('merchant',e.target.value)}/>
  <label>Категорія</label><select value={f.category} onChange={e=>set('category',e.target.value)}>{CATS.map(c=><option key={c}>{c}</option>)}</select>
  {err&&<p style={{color:'var(--er)'}}>{err}</p>}
  <div className="row" style={{marginTop:14}}><button className="pr big" onClick={save}>Зберегти</button><button onClick={onClose}>Скасувати</button></div></Modal>;
}
const Bars=({rows}:{rows:[string,number,string?][]})=>{const mx=Math.max(1,...rows.map(r=>r[1]));
 return <div>{rows.map(([l,v,t],i)=><div key={i} style={{margin:'6px 0'}}><div className="row sp mu"><span>{l}</span><span>{t??v}</span></div><div className="bar" style={{width:`${v/mx*100}%`}}/></div>)}</div>;};

export default function App(){
 const cards:Card[]=useLiveQuery(()=>db.cards.toArray(),[])||[];
 const ops:Op[]=useLiveQuery(()=>db.ops.orderBy('ts').reverse().toArray(),[])||[];
 const tpls:Template[]=useLiveQuery(()=>db.templates.toArray(),[])||[];
 const [tab,setTab]=useState('home');
 const [period,setPeriod]=useState(+(localStorage.period||30));
 const [light,setLight]=useState(localStorage.theme==='light');
 const [tf,setTf]=useState<any>(null);const [form,setForm]=useState<any>(null);const [cf,setCf]=useState<any>(null);
 const [flt,setFlt]=useState({card:'',kind:'',cat:'',q:'',from:'',to:'',sort:'date'});
 const [sp,setSp]=useState(30);const [sk,setSk]=useState('');
 useEffect(()=>{document.documentElement.dataset.theme=light?'light':'dark';localStorage.theme=light?'light':'dark';},[light]);
 useEffect(()=>{localStorage.period=String(period);},[period]);
 useEffect(()=>{if(localStorage.seeded)return;localStorage.seeded='1';db.templates.count().then(n=>{if(!n)db.templates.bulkAdd([
  {title:'SIM',kind:'warmup',amount:10,merchant:'Поповнення SIM',category:'Зв\'язок'},
  {title:'Leocard',kind:'warmup',amount:10,merchant:'Leocard',category:'Транспорт'},
  {title:'Продукти',kind:'purchase',amount:0,merchant:'',category:'Продукти'},
  {title:'Аврора',kind:'purchase',amount:0,merchant:'Аврора',category:'Продукти'},
  {title:'Інше',kind:'purchase',amount:0,merchant:'',category:'Інше'}]);});},[]);
 const rec=useMemo(()=>recommend(cards,ops,period),[cards,ops,period]);
 const st=useMemo(()=>cardStats(cards,ops,period),[cards,ops,period]);
 const [deckId,setDeckId]=useState<number|null>(null);
 const curId=rec?.ranking.some(c=>c.id===deckId)?deckId:rec?.card.id;
 const byId=new Map(cards.map(c=>[c.id!,c]));
 const ms=monthStart();const mOps=ops.filter(o=>o.ts>=ms);
 const newCard=()=>setCf({bank:'',name:'',last4:'',network:'Visa',color:'#3b6fd4',note:'',status:'active',excluded:false,createdAt:Date.now()});
 const addOp=(kind:string,extra:any={})=>cards.some(c=>c.status!=='archived')?setForm({kind,...extra}):(alert('Спочатку додайте картку'),setTab('cards'));
 const delOp=(o:Op)=>confirm('Видалити операцію?')&&db.ops.delete(o.id!);

 const OpRow=({o}:{o:Op})=><div className="op"><div className="row sp"><b>{o.merchant||o.category}</b><b>{money(o.amount)}</b></div>
  <div className="row sp mu"><span>{cname(byId.get(o.cardId))}</span><span>{fmt(o.ts)}</span></div>
  <div className="row"><span className="tag">{o.category}</span>{o.comment&&<span className="mu">{o.comment}</span>}
  <span style={{flex:1}}/><button className="sm" onClick={()=>setForm({...o})}>✎</button><button className="sm dg" onClick={()=>delOp(o)}>✕</button></div></div>;

 const home=()=>{
  const active=cards.filter(c=>c.status==='active');
  const stale=active.map(c=>({c,l:st.get(c.id!)!.last})).sort((a,b)=>a.l-b.l).filter(x=>!x.l||daysAgo(x.l)>=14).slice(0,4);
  const lastW=ops.find(o=>o.kind==='warmup');
  return <>
   <div className="row sp"><h1>CardFlow</h1><button onClick={()=>setTab('settings')}>⚙</button></div>
   <div className="kpi"><div className="k1"><span className="mu">Картки</span><b>{cards.filter(c=>c.status!=='archived').length}</b></div>
    <div className="k2"><span className="mu">Прогрівів / міс.</span><b>{mOps.length}</b></div><div className="k3"><span className="mu">Витрати / міс.</span><b>{money(mOps.reduce((t,o)=>t+o.amount,0))}</b></div></div>
   <h2>Наступна картка</h2>
   {rec?<Deck rank={rec.ranking} st={st} reason={rec.reason} period={period} setPeriod={setPeriod} onSel={setDeckId} onPay={(id:number)=>addOp('purchase',{cardId:id})}/>
   :<div className="box">Немає активних карток для рекомендації. <button onClick={()=>setTab('cards')}>Додати картку</button></div>}
   <h2>Швидкі шаблони</h2><div className="chips">{tpls.map(t=><button key={t.id} className="tp" onClick={()=>addOp(t.kind,{cardId:curId??'',amount:t.amount||'',merchant:t.merchant,category:t.category})}>{t.title}{t.amount?` · ${t.amount}₴`:''}</button>)}</div>
   {stale.length>0&&<><h2>Давно не використовувались</h2><div className="box">{stale.map(({c,l})=><div key={c.id} className="row sp op"><span>{cname(c)}</span><span className="mu">{l?`${daysAgo(l)} дн.`:'ніколи'}</span></div>)}</div></>}
   <h2>Останні прогріви</h2><div className="box">{ops.slice(0,5).map(o=><OpRow key={o.id} o={o}/>)}{!ops.length&&<span className="mu">Операцій поки немає</span>}</div>
   <h2>Активність (14 днів)</h2><Bars rows={Array.from({length:14},(_,i)=>{const d=new Date();d.setDate(d.getDate()-13+i);const k=d.toDateString();return [d.toLocaleDateString('uk-UA',{day:'2-digit',month:'2-digit'}),ops.filter(o=>new Date(o.ts).toDateString()===k).length] as [string,number]})}/>
  </>;};

 const cardsPage=()=><>
  <div className="row sp"><h1>Мої картки</h1><button className="pr" onClick={newCard}>+ Додати</button></div>
  {cards.map(c=>{const s=st.get(c.id!)!;const mo=ops.filter(o=>o.cardId===c.id&&o.ts>=ms);
   return <div key={c.id} className="box"><CardView c={c} s={{m:mo.length,sum:mo.reduce((t,o)=>t+o.amount,0)}} onClick={()=>{setFlt({...flt,card:String(c.id)});setTab('history');}}/>
   <div className="row sp mu" style={{marginTop:8}}><span>Остання: {s.last?fmt(s.last):'—'}</span><span>Прогрівів: {s.total}</span></div>
   <div className="row" style={{marginTop:8}}>
    <span className="tag">{c.status==='active'?'активна':c.status==='paused'?'призупинена':'архів'}</span>{c.excluded&&<span className="tag">поза рекомендаціями</span>}<span style={{flex:1}}/>
    <button className="sm" onClick={()=>setCf(c)}>Ред.</button>
    {c.status==='active'?<button className="sm" onClick={()=>db.cards.update(c.id!,{status:'paused'})}>Пауза</button>:<button className="sm" onClick={()=>db.cards.update(c.id!,{status:'active'})}>Активувати</button>}
    <button className="sm" onClick={()=>db.cards.update(c.id!,{excluded:!c.excluded})}>{c.excluded?'У рекомендації':'Виключити'}</button>
    {c.status!=='archived'&&<button className="sm dg" onClick={()=>confirm('Архівувати? Історія збережеться.')&&db.cards.update(c.id!,{status:'archived'})}>Архів</button>}
   </div></div>;})}
  {!cards.length&&<p className="mu">Додайте першу картку.</p>}</>;

 const historyPage=()=>{
  let l=ops.filter(o=>(!flt.card||o.cardId===+flt.card)&&(!flt.kind||o.kind===flt.kind)&&(!flt.cat||o.category===flt.cat)
   &&(!flt.from||o.ts>=new Date(flt.from).getTime())&&(!flt.to||o.ts<=new Date(flt.to).getTime()+864e5)
   &&(!flt.q||(o.merchant+' '+o.comment).toLowerCase().includes(flt.q.toLowerCase())));
  if(flt.sort==='amount')l=[...l].sort((a,b)=>b.amount-a.amount);
  const f=(k:string,v:string)=>setFlt({...flt,[k]:v});
  return <><h1>Історія</h1><div className="box">
   <input placeholder="Пошук за магазином чи коментарем" value={flt.q} onChange={e=>f('q',e.target.value)}/>
   <div className="row" style={{marginTop:8}}>
    <select style={{flex:1}} value={flt.card} onChange={e=>f('card',e.target.value)}><option value="">Усі картки</option>{cards.map(c=><option key={c.id} value={c.id}>{cname(c)}</option>)}</select>
    
    <select style={{flex:1}} value={flt.cat} onChange={e=>f('cat',e.target.value)}><option value="">Усі категорії</option>{CATS.map(c=><option key={c}>{c}</option>)}</select></div>
   <div className="row" style={{marginTop:8}}><input type="date" style={{flex:1}} value={flt.from} onChange={e=>f('from',e.target.value)}/><input type="date" style={{flex:1}} value={flt.to} onChange={e=>f('to',e.target.value)}/>
    <select style={{flex:1}} value={flt.sort} onChange={e=>f('sort',e.target.value)}><option value="date">За датою</option><option value="amount">За сумою</option></select></div>
   <div className="row sp" style={{marginTop:8}}><span className="mu">{l.length} оп. · {money(l.reduce((t,o)=>t+o.amount,0))}</span>
    <span className="row"><button className="sm" onClick={()=>setFlt({card:'',kind:'',cat:'',q:'',from:'',to:'',sort:'date'})}>Скинути</button><button className="sm pr" onClick={()=>addOp('purchase')}>+ Прогрів</button></span></div></div>
   <div className="box">{l.map(o=><OpRow key={o.id} o={o}/>)}{!l.length&&<span className="mu">Нічого не знайдено</span>}</div></>;};

 const statsPage=()=>{
  const f=ops.filter(o=>(!sk||o.kind===sk)&&(!sp||Date.now()-o.ts<=sp*864e5));
  const tot=f.reduce((t,o)=>t+o.amount,0);
  const per=cards.filter(c=>c.status!=='archived'||f.some(o=>o.cardId===c.id)).map(c=>({c,n:f.filter(o=>o.cardId===c.id).length,s:f.filter(o=>o.cardId===c.id).reduce((t,o)=>t+o.amount,0)}));
  const months:Record<string,number>={};f.forEach(o=>{const k=new Date(o.ts).toISOString().slice(0,7);months[k]=(months[k]||0)+o.amount;});
  return <><h1>Статистика</h1><div className="row"><select style={{flex:1}} value={sp} onChange={e=>setSp(+e.target.value)}>{PERIODS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
   </div>
   <div className="kpi" style={{marginTop:10}}><div><span className="mu">Операцій</span><b>{f.length}</b></div><div><span className="mu">Сума</span><b>{money(tot)}</b></div><div><span className="mu">Середня</span><b>{money(f.length?tot/f.length:0)}</b></div></div>
   <h2>Кількість операцій по картках</h2><div className="box"><Bars rows={per.sort((a,b)=>b.n-a.n).map(p=>[cname(p.c),p.n])}/></div>
   <h2>Розподіл сум по картках</h2><div className="box"><Bars rows={per.sort((a,b)=>b.s-a.s).map(p=>[cname(p.c),p.s,money(p.s)])}/></div>
   <h2>Витрати за місяцями</h2><div className="box"><Bars rows={Object.entries(months).sort().map(([k,v])=>[k,v,money(v)] as [string,number,string])}/></div></>;};

 const settingsPage=()=><><div className="row sp"><h1>Налаштування</h1><button onClick={()=>setTab('home')}>✕</button></div>
  <div className="box"><label>Тема</label><button onClick={()=>setLight(!light)}>{light?'Світла → темна':'Темна → світла'}</button></div>
  <div className="box"><div className="row sp"><h3>Шаблони</h3><button className="pr sm" onClick={()=>setTf({title:'',kind:'warmup',amount:0,merchant:'',category:'Інше'})}>+ Додати</button></div>
   {tpls.map(t=><div key={t.id} className="row sp op"><span>{t.title} <span className="mu">{t.amount?money(t.amount):'сума вручну'}</span></span>
    <span className="row"><button className="sm" onClick={()=>setTf(t)}>✎</button><button className="sm dg" onClick={()=>confirm('Видалити шаблон?')&&db.templates.delete(t.id!)}>✕</button></span></div>)}</div>
  <div className="box"><h3>Резервна копія</h3><p className="mu">Дані зберігаються лише на цьому пристрої. Робіть копію регулярно та для перенесення на інший пристрій.</p>
   <div className="row"><button className="pr" onClick={async()=>download(`cardflow-${new Date().toISOString().slice(0,10)}.json`,await exportJson(),'application/json')}>Експорт JSON</button>
   <label className="sm" style={{border:'1px solid var(--bd)',borderRadius:12,padding:'10px 12px',margin:0,cursor:'pointer'}}>Імпорт JSON<input type="file" accept=".json" hidden onChange={async e=>{const f=e.target.files?.[0];if(!f)return;
    if(!confirm('Поточні дані буде замінено. Продовжити?'))return;try{await importJson(await f.text());alert('Відновлено');}catch(x:any){alert(x.message);}}}/></label>
   <button onClick={()=>{const q=(s:string)=>`"${String(s).replace(/"/g,'""')}"`;
    download('cardflow-operations.csv','\ufeff'+['Дата;Картка;Сума;Тип;Категорія;Магазин;Коментар',...ops.map(o=>[fmt(o.ts),cname(byId.get(o.cardId)),String(o.amount).replace('.',','),'прогрів',o.category,o.merchant,o.comment].map(q).join(';'))].join('\n'),'text/csv');}}>Експорт CSV</button></div></div></>;

 const tabs=[['home','Головна'],['cards','Картки'],['history','Історія'],['stats','Статистика']];
 return <><main key={tab}>{tab==='home'?home():tab==='cards'?cardsPage():tab==='history'?historyPage():tab==='stats'?statsPage():settingsPage()}</main>
  <nav className="nav">{tabs.map(([k,l])=><button key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{l}</button>)}</nav>
  {form&&<OpForm cards={cards} ops={ops} tpls={tpls} init={form} rec={rec} onClose={()=>setForm(null)} onManage={()=>{setForm(null);setTab('settings');}}/>}
  {tf&&<TplForm init={tf} onClose={()=>setTf(null)}/>}
  {cf&&<CardForm init={cf} onClose={()=>setCf(null)}/>}</>;
}
