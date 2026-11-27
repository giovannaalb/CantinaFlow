import { Link, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, CreditCard, RefreshCw } from 'lucide-react';
import { createOrder, request } from '../../services/api';
import Header from '../../components/Header/Header';
import { useCart } from '../../context/CartContext';
import { useOrderUpdates } from '../../context/OrderUpdatesContext';
import { useAuth } from '../../context/AuthContext';
import type { Order } from '../../types/Order';
import { dateLabel, slotKey, type PickupOptions } from '../../types/Schedule';
const money=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export default function Checkout() {
  const {items,totalPrice,clearCart}=useCart(); const navigate=useNavigate();
  const {user}=useAuth(); const {refresh}=useOrderUpdates();
  const [customer,setCustomer]=useState(user?.name??'');
  const [options,setOptions]=useState<PickupOptions|null>(null);
  const [date,setDate]=useState(''),[slot,setSlot]=useState(''),[payment,setPayment]=useState('');
  const [error,setError]=useState(''),[loadError,setLoadError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const pending=useRef<{id:string;key:string}|null>(null),lock=useRef(false);
  const load=useCallback(async(signal?:AbortSignal)=>{
    setLoading(true);setLoadError('');
    try{const data=await request<PickupOptions>('/pickup',{signal});if(!signal?.aborted)setOptions(data);}
    catch(e){if(!signal?.aborted){setOptions(null);setLoadError(e instanceof Error?e.message:'Não foi possível consultar horários.');}}
    finally{if(!signal?.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{const controller=new AbortController();void load(controller.signal);return()=>controller.abort();},[load]);
  const available=options?.slots.filter(s=>s.remaining>0)??[];
  const dates=[...new Set(available.map(s=>s.date))];
  const chosen=available.find(s=>slotKey(s)===slot&&s.date===date);
  const validPayment=options?.payments.includes(payment)??false;
  async function finishOrder(event:React.FormEvent){
    event.preventDefault();if(lock.current||!items.length||!customer.trim()||!chosen||!validPayment||loading)return;
    lock.current=true;setBusy(true);setError('');
    const key=JSON.stringify({customer,slot,payment,items});if(pending.current?.key!==key)pending.current={id:crypto.randomUUID(),key};
    const order:Order={id:pending.current!.id,createdAt:new Date().toISOString(),customer:customer.trim(),pickupDate:chosen.date,pickupTime:chosen.time,payment,items,total:totalPrice,status:'Received'};
    try{await createOrder(order);clearCart();refresh();navigate('/pedidos',{replace:true});}
    catch(e){setError(e instanceof Error?e.message:'Falha ao registrar pedido.');await load();}
    finally{lock.current=false;setBusy(false);}
  }
  return <div className="page-shell"><Header/><main className="inner-page narrow-page checkout-v8"><span className="eyebrow">FINALIZE SEU PEDIDO</span><h1>Retirada e pagamento</h1><p className="muted">Reserve um horário disponível. O pagamento é confirmado pela cantina.</p>
  {!items.length?<div className="empty-cart"><h2>Seu carrinho está vazio</h2><Link className="primary-button" to="/cardapio">Ver cardápio</Link></div>:<form onSubmit={finishOrder}>
  <section className="form-card"><h2>1. Identificação</h2><label>Nome para retirada<input required maxLength={100} value={customer} disabled={busy} onChange={e=>setCustomer(e.target.value)}/></label></section>
  <section className="form-card"><div className="checkout-heading"><h2><CalendarDays size={21}/> 2. Agende a retirada</h2><button className="admin-secondary" type="button" disabled={loading||busy} onClick={()=>void load()}><RefreshCw size={15}/> Atualizar</button></div><p className="muted">Horário de Brasília · próximos 7 dias</p>
  {loading?<p>Consultando horários…</p>:loadError?<p role="alert">{loadError}</p>:!options?.open?<p role="status">A cantina está temporariamente fechada para novos pedidos.</p>:!dates.length?<p>Não há horários disponíveis nos próximos 7 dias.</p>:<><label>Data<select required value={dates.includes(date)?date:''} disabled={busy} onChange={e=>{setDate(e.target.value);setSlot('');}}><option value="">Selecione a data</option>{dates.map(d=><option key={d} value={d}>{dateLabel(d)}</option>)}</select></label><div className="slot-grid">{(options?.slots??[]).filter(s=>s.date===date).map(s=><button type="button" key={slotKey(s)} aria-pressed={slot===slotKey(s)&&s.remaining>0} className={`slot-choice ${slot===slotKey(s)&&s.remaining>0?'selected':''}`} disabled={busy||s.remaining===0} onClick={()=>setSlot(slotKey(s))}><strong>{s.time}</strong><small>{s.remaining?s.remaining+' vaga(s)':'Lotado'}</small></button>)}</div></>}
  </section><section className="form-card"><h2><CreditCard size={21}/> 3. Forma de pagamento</h2><div className="payment-choices">{options?.payments.map(p=><label key={p} className={`payment-choice ${payment===p?'selected':''}`}><input type="radio" name="payment" required disabled={busy||loading} checked={payment===p} onChange={()=>setPayment(p)}/>{p}</label>)}</div><p className="muted">Nenhuma cobrança automática. Combine o Pix com a cantina ou pague na retirada. O pedido começa aguardando confirmação.</p></section>
  <div className="summary-card">{items.map(i=><div key={i.product.id}><span>{i.quantity} × {i.product.name}</span><strong>{money(i.quantity*i.product.price)}</strong></div>)}<div className="summary-total"><span>Total</span><strong>{money(totalPrice)}</strong></div>{chosen&&<p>Retirada: {dateLabel(chosen.date)} às {chosen.time}</p>}{error&&<p className="order-feedback error" role="alert">{error}</p>}<button className="primary-button checkout-button" type="submit" disabled={busy||loading||!chosen||!validPayment}>{busy?'Enviando…':'Confirmar pedido'}</button></div>
  </form>}</main></div>;
}
