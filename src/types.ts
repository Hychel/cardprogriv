export type Status='active'|'paused'|'archived';
export interface Card{id?:number;bank:string;name:string;last4:string;network:string;color:string;note:string;design?:string;image?:string;status:Status;excluded:boolean;createdAt:number}
export interface Op{id?:number;cardId:number;amount:number;ts:number;kind:'purchase'|'warmup';category:string;merchant:string;comment:string}
export interface Template{id?:number;title:string;kind:'purchase'|'warmup';amount:number;merchant:string;category:string}
