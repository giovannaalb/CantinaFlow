import type { CartItem } from '../context/CartContext';
export interface Order { id: string; createdAt: string; customer: string; pickupTime: string; pickupDate?: string | null; hasPickupCode?: boolean; pickupCode?: string | null; paymentStatus?: PaymentStatus; payment: string; items: CartItem[]; total: number; status: OrderStatus; }
export interface Profile { name: string; email: string; }

export type OrderStatus = "Received" | "Preparing" | "Ready" | "Delivered" | "Cancelled";
export const statusLabels: Record<OrderStatus, string> = {Received:"Recebido",Preparing:"Em preparo",Ready:"Pronto",Delivered:"Entregue",Cancelled:"Cancelado"};
export const nextStatuses: Record<OrderStatus, OrderStatus[]> = {Received:["Preparing","Cancelled"],Preparing:["Ready","Cancelled"],Ready:["Delivered","Cancelled"],Delivered:[],Cancelled:[]};

export type PaymentStatus = 'Legacy' | 'Pending' | 'Paid' | 'Cancelled' | 'RefundPending' | 'Refunded';
export const paymentLabels: Record<PaymentStatus,string> = {Legacy:'Sem registro financeiro',Pending:'Aguardando pagamento',Paid:'Pago',Cancelled:'Pagamento cancelado',RefundPending:'Estorno pendente',Refunded:'Estornado'};
