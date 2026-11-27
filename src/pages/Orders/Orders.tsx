import { ClipboardList, CheckCircle2, Clock3, ChefHat, PackageCheck, XCircle, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '../../components/Header/Header';
import { useEffect, useState, useRef } from 'react';
import { request } from '../../services/api';
import { useOrderUpdates } from '../../context/OrderUpdatesContext';
import { connectionLabels } from '../../hooks/useLiveOrders';
import {dateLabel} from '../../types/Schedule';
import { statusLabels, paymentLabels, type Order, type OrderStatus } from '../../types/Order';
const stages: OrderStatus[]=['Received','Preparing','Ready','Delivered'];
const icons={Received:ClipboardList,Preparing:ChefHat,Ready:CheckCircle2,Delivered:PackageCheck,Cancelled:XCircle};
const descriptions:Record<OrderStatus,string>={Received:'Aguardando a cantina iniciar o preparo.',Preparing:'Seu lanche está sendo preparado.',Ready:'Seu pedido está pronto para retirada!',Delivered:'Pedido retirado. Aproveite!',Cancelled:'Este pedido foi cancelado.'};
export default function Orders(){
  const {orders,loading,error,connection,lastSync,refresh,markRead,unread}=useOrderUpdates();
  const [busy,setBusy]=useState<string|null>(null),[actionError,setActionError]=useState(''),[notice,setNotice]=useState('');
  const [confirmId,setConfirmId]=useState<string|null>(null);
  const lock=useRef(false);
  const [cancelled,setCancelled]=useState<Record<string,Order>>({});
  useEffect(()=>{markRead();},[unread]);
  async function cancel(id:string){
    if(lock.current)return;lock.current=true;setBusy(id);setActionError('');setNotice('');setConfirmId(null);
    try{const updated=await request<Order>(`/orders/${id}/cancel`,{method:'PATCH'});setCancelled(old=>({...old,[id]:updated}));setNotice('Pedido cancelado com sucesso.');}
    catch(e){setActionError(e instanceof Error?e.message:'Não foi possível cancelar o pedido.');}
    finally{refresh();setBusy(null);lock.current=false;}
  }
  return <div className="page-shell"><Header/><main className="inner-page narrow-page orders-page"><span className="eyebrow">ACOMPANHE TUDO</span><h1>Meus pedidos</h1><p className="muted">Acompanhe o andamento do seu pedido sem atualizar a página.</p>
    <div className="live-toolbar"><span className={`live-indicator ${connection}`}><i/>{connectionLabels[connection]}</span>{lastSync&&<small>Atualizado às {lastSync.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small>}<button type="button" className="admin-secondary" onClick={refresh} disabled={loading}><RefreshCw size={14}/> Atualizar</button></div>
    {(error||actionError)&&<p className="order-feedback error" role="alert">{actionError||error}</p>}{notice&&<p className="order-feedback success" role="status">{notice}</p>}
    {loading?<p>Carregando pedidos…</p>:!orders.length&&!error?<div className="empty-cart"><span className="empty-cart-icon"><ClipboardList size={30}/></span><h2>Nenhum pedido por enquanto</h2><Link to="/cardapio" className="primary-button">Explorar cardápio</Link></div>:orders.map(o=>{
      const order=o.status==='Cancelled'?o:cancelled[o.id]??o;const Icon=icons[order.status];const stage=stages.indexOf(order.status);
      return <article className={`form-card order-card status-${order.status}`} key={order.id}><div className="order-heading"><h2>Pedido #{order.id.slice(0,8).toUpperCase()}</h2><span className={`order-status ${order.status}`}><Icon size={16}/>{statusLabels[order.status]}</span></div><p className="muted">{new Date(order.createdAt).toLocaleString('pt-BR')} · {order.customer}</p>
      <div className={`status-message ${order.status}`}><Icon size={21}/><strong>{descriptions[order.status]}</strong></div>
      {stage>=0&&<ol className="order-progress" aria-label="Etapas do pedido">{stages.map((s,i)=><li key={s} className={`${i<=stage?'complete':''} ${i===stage?'current':''}`} aria-current={i===stage?'step':undefined}><span>{i<stage?'✓':i+1}</span><small>{statusLabels[s]}</small></li>)}</ol>}
      <div className="order-pickup"><Clock3 size={18}/> {order.status==='Cancelled'?'Horário originalmente solicitado:':'Retirada solicitada:'} {order.pickupDate?dateLabel(order.pickupDate)+' às ':''}{order.pickupTime}</div>{order.pickupCode&&order.status!=='Cancelled'&&order.status!=='Delivered'&&<div className="pickup-code"><small>Código de retirada · apresente na cantina</small><strong>{order.pickupCode}</strong></div>}<ul className="order-items">{order.items.map(i=><li key={i.product.id}>{i.quantity} × {i.product.name}</li>)}</ul><div className="order-heading"><span>{order.payment} <span className={`finance-status ${order.paymentStatus??'Legacy'}`}>{paymentLabels[order.paymentStatus??'Legacy']}</span></span><strong>{order.total.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</strong></div>
      {order.status==='Received'&&(confirmId===order.id?<div className="cancel-confirm"><strong>Cancelar este pedido?</strong><p>Não será possível desfazer esta ação. Se já pagou, a cantina deverá confirmar o estorno manualmente.</p><div><button type="button" className="cancel-order-button" disabled={!!busy} onClick={()=>cancel(order.id)}>Confirmar cancelamento</button><button type="button" className="admin-secondary" onClick={()=>setConfirmId(null)}>Manter pedido</button></div></div>:<button type="button" className="cancel-order-button" disabled={!!busy} onClick={()=>setConfirmId(order.id)}>{busy===order.id?'Cancelando…':'Cancelar pedido'}</button>)}
      {(order.status==='Preparing'||order.status==='Ready')&&<p className="muted demo-note">Para cancelar após o início do preparo, fale com a cantina.</p>}
      </article>;
    })}
  </main></div>;
}
