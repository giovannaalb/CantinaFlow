import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from '../services/api';
import type { Order } from '../types/Order';

export type LiveConnection = 'connecting' | 'live' | 'fallback' | 'offline';
export function useLiveOrders(accountId: string | undefined, admin = false) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<LiveConnection>('connecting');
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const refreshRef = useRef<() => void>(() => {});
  const refresh = useCallback(() => refreshRef.current(), []);
  useEffect(() => {
    setOrders([]); setLoading(!!accountId); setError(''); setLastSync(null); setConnection('connecting');
    if (!accountId) return;
    let active = true, fetching = false, queued = false, streamOpen = false;
    const controller = new AbortController();
    let source: EventSource | undefined;
    async function load() {
      if (!active) return;
      if (fetching) { queued = true; return; }
      fetching = true;
      try {
        const data = await request<Order[]>(admin ? '/admin/orders' : '/orders', {signal: controller.signal});
        if (!active) return;
        setOrders(data); setError(''); setLastSync(new Date());
        setConnection(streamOpen ? 'live' : 'fallback');
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Falha ao atualizar pedidos.'); setConnection('offline');
      } finally {
        fetching = false;
        if (active) { setLoading(false); if (queued) { queued = false; void load(); } }
      }
    }
    refreshRef.current = () => { void load(); };
    if (typeof EventSource !== 'undefined') {
      source = new EventSource('/api/orders/events');
      source.onopen = () => { streamOpen = true; void load(); };
      source.addEventListener('orders', () => { void load(); });
      source.onerror = () => { streamOpen = false; setConnection(c => c === 'offline' ? c : 'fallback'); };
    }
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 15000);
    const focus = () => { if (!document.hidden) void load(); };
    window.addEventListener('focus', focus); document.addEventListener('visibilitychange', focus);
    return () => {
      active = false; controller.abort(); source?.close(); window.clearInterval(timer);
      window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', focus);
      refreshRef.current = () => {};
    };
  }, [accountId, admin]);
  return {orders, loading, error, connection, lastSync, refresh};
}
export const connectionLabels: Record<LiveConnection, string> = {connecting:'Conectando…',live:'Ao vivo',fallback:'Atualização automática',offline:'Sem atualização — tentando novamente'};
