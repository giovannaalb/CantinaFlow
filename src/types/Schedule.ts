export interface Settings { open:boolean; days:string; opensAt:string; closesAt:string; slotMinutes:number; capacity:number; pix:boolean; cash:boolean; card:boolean; }
export interface PickupSlot { date:string; time:string; remaining:number; }
export interface PickupOptions { open:boolean; slots:PickupSlot[]; payments:string[]; }
export const dateLabel=(date:string)=>date.split('-').reverse().join('/');
export const slotKey=(slot:PickupSlot)=>`${slot.date} ${slot.time}`;
