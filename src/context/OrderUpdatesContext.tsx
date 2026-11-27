import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useLiveOrders } from '../hooks/useLiveOrders';
import { statusLabels, type Order } from '../types/Order';

const Context = createContext<ReturnType<typeof useLiveOrders> & {unread:number; markRead:()=>void} | null>(null);
export function OrderUpdatesProvider({children}:{children:ReactNode}) {
  const {user}=useAuth();
  const id=user?.role==='Customer'?user.id:undefined;
  // Keying by account prevents notifications or snapshots leaking between users.
  return <AccountUpdates key={id??'guest'} id={id}>{children}</AccountUpdates>;
}
function AccountUpdates({id,children}:{id?:string;children:ReactNode}) {
  const live=useLiveOrders(id);
  const previous=useRef<Map<string,Order['status']>|null>(null);
  const [unread,setUnread]=useState(0);
  const [notice,setNotice]=useState<{id:string; text:string}|null>(null);
  useEffect(()=>{
    if(!id||!live.lastSync||live.error)return;
    const current=new Map(live.orders.map(o=>[o.id,o.status]));
    if(previous.current){
      const changes=live.orders.filter(o=>previous.current!.has(o.id)&&previous.current!.get(o.id)!==o.status);
      if(changes.length){
        const o=changes.find(o=>o.status==='Ready')??changes[0];
        setUnread(n=>n+changes.length);
        setNotice({id:o.id,text:changes.length>1?`${changes.length} pedidos atualizados. Confira seus pedidos.`:o.status==='Ready'?'Seu pedido está pronto para retirada!':`Pedido #${o.id.slice(0,8).toUpperCase()}: ${statusLabels[o.status]}.`});
      }
    }
    previous.current=current;
  },[id,live.orders,live.lastSync,live.error]);
  useEffect(()=>{if(!notice)return;const t=window.setTimeout(()=>setNotice(null),10000);return()=>window.clearTimeout(t);},[notice]);
  return <Context.Provider value={{...live,unread,markRead:()=>{setUnread(0);setNotice(null);}}}>{children}{notice&&<aside className="order-toast" role="status"><div><strong>Atualização do pedido</strong><p>{notice.text}</p><Link to="/pedidos" onClick={()=>{setUnread(0);setNotice(null);}}>Ver pedidos →</Link></div><button aria-label="Fechar aviso" onClick={()=>setNotice(null)}>×</button></aside>}</Context.Provider>;
}
export function useOrderUpdates(){const ctx=useContext(Context);if(!ctx)throw new Error('OrderUpdatesProvider ausente');return ctx;}
