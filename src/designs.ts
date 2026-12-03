import type {Card} from './types';
export const DESIGNS:{id:string;name:string;bg:string}[]=[
 {id:'color',name:'Свій колір',bg:''},
 {id:'noir',name:'Нуар',bg:'linear-gradient(135deg,#2e2e33,#050505)'},
 {id:'ocean',name:'Океан',bg:'linear-gradient(135deg,#0ea5e9,#1e3a8a)'},
 {id:'sunset',name:'Захід',bg:'linear-gradient(135deg,#f97316,#db2777 60%,#4c1d95)'},
 {id:'mint',name:'М\'ята',bg:'linear-gradient(135deg,#34d399,#0f766e)'},
 {id:'aurora',name:'Аврора',bg:'linear-gradient(135deg,#22d3ee,#7c5cff 55%,#ec4899)'},
 {id:'gold',name:'Золото',bg:'linear-gradient(135deg,#f5d77a,#b8860b 55%,#3b2a05)'},
 {id:'rose',name:'Рожеве золото',bg:'linear-gradient(135deg,#fbc2b5,#c97b84 55%,#5b2a3a)'},
 {id:'carbon',name:'Карбон',bg:'repeating-linear-gradient(45deg,#17171b 0 4px,#232329 4px 8px)'},
 {id:'forest',name:'Ліс',bg:'linear-gradient(135deg,#4ade80,#14532d)'},
 {id:'lava',name:'Лава',bg:'linear-gradient(135deg,#ef4444,#7f1d1d 70%,#1c0a0a)'},
 {id:'lilac',name:'Бузок',bg:'linear-gradient(135deg,#c4b5fd,#6d28d9 70%,#2e1065)'},
 {id:'steel',name:'Сталь',bg:'linear-gradient(135deg,#cbd5e1,#64748b 60%,#1e293b)'},
 {id:'mesh',name:'Мезг',bg:'radial-gradient(at 20% 20%,#ff5ca8,transparent 50%),radial-gradient(at 80% 30%,#22d3ee,transparent 50%),radial-gradient(at 50% 100%,#7c5cff,transparent 60%),#1b1340'}
];
export const cardStyle=(c:Card)=>{
 if(c.image)return {background:`linear-gradient(#0000,#0008),url(${c.image}) center/cover`};
 const d=DESIGNS.find(x=>x.id===c.design);
 if(d&&d.bg)return {background:d.bg};
 return {background:`linear-gradient(135deg,${c.color} 0%,${c.color}aa 50%,#14142b 135%)`};
};
export const fileToCard=(f:File):Promise<string>=>new Promise((res,rej)=>{
 const r=new FileReader();r.onerror=()=>rej();
 r.onload=()=>{const im=new Image();im.onerror=()=>rej();
  im.onload=()=>{const w=640,h=Math.round(w/1.586),cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const k=Math.max(w/im.width,h/im.height),sw=w/k,sh=h/k;
   cv.getContext('2d')!.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,0,0,w,h);res(cv.toDataURL('image/jpeg',.82));};
  im.src=r.result as string;};
 r.readAsDataURL(f);
});
