import type { Product } from '../types/Product';
import type { Order } from '../types/Order';
import { useEffect, useState } from 'react';
const base = '/api';
export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set('X-Cantina-Request', '1');
  let res: Response;
  try { res = await fetch(`${base}${path}`, {...options, headers, credentials: 'same-origin'}); }
  catch (error) { if (options?.signal?.aborted) throw error; throw new Error('Sem conexão com a cantina. Confira sua internet ou tente novamente.'); }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('cantina:session-expired'));
    if (typeof body.traceId === 'string') throw new Error(`${body.message || 'Erro no servidor.'} Código: ${body.traceId}`);
    throw new Error(body.message || (res.status === 401 ? 'Credenciais inválidas ou sessão encerrada.' : res.status === 403 ? 'Acesso não permitido.' : res.status === 429 ? 'Muitas tentativas. Aguarde um minuto.' : `Erro na API (${res.status}).`));
  }
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('Resposta inesperada do servidor. Confira a versão da API.');
  return res.json() as Promise<T>;
}
export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    request<Product[]>('/products', {signal: controller.signal}).then(setProducts).catch(() => {
      if (!controller.signal.aborted) setError('Não foi possível carregar o cardápio. Confira se a API está ligada.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  return { products, loading, error };
}
export function createOrder(order: Order) {
  return request<Order>('/orders', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id:order.id,customer:order.customer,pickupTime:order.pickupTime,pickupDate:order.pickupDate,payment:order.payment,items:order.items.map(i=>({productId:i.product.id,quantity:i.quantity}))})});
}
