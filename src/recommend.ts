import type {Card,Op} from './types';
const D=864e5;
export const PERIODS:[number,string][]=[[7,'7 днів'],[30,'30 днів'],[90,'90 днів'],[0,'весь період']];
export interface CS{total:number;purchases:number;warmups:number;nP:number;n7:number;n30:number;sum30:number;last:number}
export function cardStats(cards:Card[],ops:Op[],period:number,now=Date.now()){
 const m=new Map<number,CS>();
 for(const c of cards)m.set(c.id!,{total:0,purchases:0,warmups:0,nP:0,n7:0,n30:0,sum30:0,last:0});
 for(const o of ops){const s=m.get(o.cardId);if(!s)continue;
  s.total++;o.kind==='warmup'?s.warmups++:s.purchases++;
  if(o.ts>s.last)s.last=o.ts;const age=now-o.ts;
  if(!period||age<=period*D)s.nP++;
  if(age<=7*D)s.n7++;
  if(age<=30*D){s.n30++;s.sum30+=o.amount;}}
 return m;
}
export const daysAgo=(t:number,now=Date.now())=>Math.floor((now-t)/D);
export function recommend(cards:Card[],ops:Op[],period:number,now=Date.now()){
 const cand=cards.filter(c=>c.status==='active'&&!c.excluded);
 if(!cand.length)return null;
 const st=cardStats(cards,ops,period,now);
 // пріоритет: менше операцій за період -> менше за весь час -> менше за 7 днів -> давніше використання -> менша сума за 30 днів -> раніше додана
 const sorted=[...cand].sort((a,b)=>{const x=st.get(a.id!)!,y=st.get(b.id!)!;
  return x.nP-y.nP||x.total-y.total||x.n7-y.n7||x.last-y.last||x.sum30-y.sum30||a.createdAt-b.createdAt;});
 const card=sorted[0],s=st.get(card.id!)!;
 const avg=cand.reduce((t,c)=>t+st.get(c.id!)!.nP,0)/cand.length;
 const label=PERIODS.find(p=>p[0]===period)![1];
 const reason=(s.total===0?'Ще немає жодної операції — найкращий вибір для вирівнювання. ':
  `Найменше операцій за ${label}: ${s.nP} (у середньому ${avg.toFixed(1)}). `)+
  (s.last?`Не використовувалась ${daysAgo(s.last,now)} дн.`:'');
 return {card,stats:s,reason,ranking:sorted};
}
