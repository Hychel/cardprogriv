import Dexie,{Table} from 'dexie';
import type {Card,Op,Template} from './types';
class DB extends Dexie{cards!:Table<Card,number>;ops!:Table<Op,number>;templates!:Table<Template,number>;
constructor(){super('cardflow');this.version(1).stores({cards:'++id,status',ops:'++id,cardId,ts,kind'});this.version(2).stores({templates:'++id'});}}
export const db=new DB();
export const exportJson=async()=>JSON.stringify({v:1,cards:await db.cards.toArray(),ops:await db.ops.toArray(),templates:await db.templates.toArray()});
export async function importJson(t:string){
 const d=JSON.parse(t);
 if(!Array.isArray(d.cards)||!Array.isArray(d.ops))throw new Error('Невірний файл резервної копії');
 await db.transaction('rw',db.cards,db.ops,db.templates,async()=>{await db.cards.clear();await db.ops.clear();await db.templates.clear();await db.templates.bulkAdd(d.templates||[]);await db.cards.bulkAdd(d.cards);await db.ops.bulkAdd(d.ops);});
}
