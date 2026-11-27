// Node 22+, no dependencies. Read-only checks by default; --test-db writes test data.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base = (process.env.CANTINA_URL || 'http://localhost:5080').replace(/\/$/, '');
const full = process.argv.includes('--test-db');
const origin = new URL(base).origin;
const client = () => ({cookie:''});
async function api(session, path, status, {method='GET',body,csrf=true,foreignOrigin}={}) {
  const headers = {'Accept':'application/json'};
  if (csrf) headers['X-Cantina-Request']='1';
  if (session.cookie) headers.Cookie=session.cookie;
  if (body!==undefined) headers['Content-Type']='application/json';
  if (method!=='GET') headers.Origin=foreignOrigin || origin;
  const res=await fetch(base+'/api'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(15000)});
  const set=res.headers.get('set-cookie'); if(set) session.cookie=set.split(';')[0];
  const text=await res.text();
  assert.equal(res.status,status,`${method} ${path}: esperado ${status}, recebido ${res.status}. ${text.slice(0,300)}`);
  console.log(`OK ${method} ${path} → ${status}`);
  try{return JSON.parse(text)}catch{return null}
}
async function main(){
  const guest=client();
  const health=await api(guest,'/health',200); assert.equal(health.version,'9');
  const products=await api(guest,'/products',200); assert.ok(Array.isArray(products));
  const pickup=await api(guest,'/pickup',200); assert.ok(Array.isArray(pickup.slots));
  await api(guest,'/admin/orders',401);
  await api(guest,'/orders',401);
  await api(guest,'/auth/logout',403,{method:'POST',csrf:false});
  await api(guest,'/v9-not-found',404);
  if(origin.startsWith('https:')) await api(guest,'/auth/logout',403,{method:'POST',foreignOrigin:'https://example.invalid'});
  if(!full){console.log('Testes de leitura concluídos. Use --test-db SOMENTE em banco de testes isolado.');return;}
  assert.ok(process.env.CANTINA_ADMIN_PASSWORD,'Defina CANTINA_ADMIN_PASSWORD antes dos testes de escrita.');
  const admin=client(), a=client(), b=client();
  const tag=randomUUID().slice(0,12), pass=randomUUID();
  for (const [session,label] of [[a,'a'],[b,'b']]){
    const account=await api(session,'/auth/register',200,{method:'POST',body:{name:'Teste V9 '+label,email:`v9-${tag}-${label}@example.invalid`,password:pass,role:'Admin'}});
    assert.equal(account.role,'Customer');
  }
  await api(a,'/admin/orders',403);
  await api(a,'/admin/settings',403);
  const adminAccount=await api(admin,'/auth/login',200,{method:'POST',body:{email:process.env.CANTINA_ADMIN_EMAIL||'admin@cantina.local',password:process.env.CANTINA_ADMIN_PASSWORD}});
  assert.equal(adminAccount.role,'Admin');
  await api(admin,'/orders',403);
  const p=products.find(x=>x.stock>=3); assert.ok(p,'Cadastre um produto disponível com pelo menos 3 unidades no banco de teste.');
  const stock=async()=> (await api(guest,'/products',200)).find(x=>x.id===p.id).stock;
  const initial=await stock();
  async function order(){
    const opts=await api(guest,'/pickup',200); const slot=opts.slots.find(s=>s.remaining>0);
    assert.ok(slot && opts.payments.length,'Configure a agenda de teste com horários futuros livres.');
    const body={id:randomUUID(),customer:'Teste V9',pickupDate:slot.date,pickupTime:slot.time,payment:opts.payments[0],items:[{productId:p.id,quantity:1}],total:0};
    const result=await api(a,'/orders',200,{method:'POST',body}); assert.equal(result.total,p.price); assert.ok(result.pickupCode);
    const duplicate=await api(a,'/orders',200,{method:'POST',body}); assert.equal(duplicate.id,result.id);
    return result;
  }
  const patch=(session,path,status,body)=>api(session,path,status,{method:'PATCH',body});
  const o=await order(); assert.equal(await stock(),initial-1);
  assert.ok(!(await api(b,'/orders',200)).some(x=>x.id===o.id));
  await patch(b,`/orders/${o.id}/cancel`,404);
  const adminOrder=(await api(admin,'/admin/orders',200)).find(x=>x.id===o.id);
  assert.ok(adminOrder.hasPickupCode); assert.equal(adminOrder.pickupCode,null);
  await patch(a,`/orders/${o.id}/cancel`,200); assert.equal(await stock(),initial);
  await patch(a,`/orders/${o.id}/cancel`,409); assert.equal(await stock(),initial);
  const second=await order(), path=`/admin/orders/${second.id}`;
  await patch(admin,path+'/status',200,{status:'Preparing'});
  await patch(a,`/orders/${second.id}/cancel`,409);
  await patch(admin,path+'/status',200,{status:'Ready'});
  await patch(admin,path+'/status',400,{status:'Delivered',pickupCode:second.pickupCode});
  await patch(admin,path+'/payment',200,{status:'Paid'});
  await patch(admin,path+'/status',400,{status:'Delivered',pickupCode:'INVALIDO'});
  await patch(admin,path+'/status',200,{status:'Delivered',pickupCode:second.pickupCode});
  const third=await order(), path3=`/admin/orders/${third.id}`;
  await patch(admin,path3+'/payment',200,{status:'Paid'});
  const canceled=await patch(a,`/orders/${third.id}/cancel`,200); assert.equal(canceled.paymentStatus,'RefundPending');
  const refunded=await patch(admin,path3+'/payment',200,{status:'Refunded'});assert.equal(refunded.paymentStatus,'Refunded');
  assert.equal(await stock(),initial-1);
  await api(a,'/auth/logout',200,{method:'POST'});await api(a,'/orders',401);
  console.log('Testes de integração concluídos. Há duas contas e três pedidos de teste no banco, incluindo uma unidade entregue.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
