import { apiFetch } from '@/src/api/client';
import type { DailyRevenue, RevenueSummary } from '@/src/db/queries/reports';

export async function fetchSummary(): Promise<RevenueSummary> {
  const { data } = await apiFetch('/reports/summary');
  return {
    todayTotal: data.todayTotal,
    monthTotal: data.monthTotal,
    expenseMonthTotal: data.expenseMonthTotal,
    last7Days: data.last7Days as DailyRevenue[],
    otherIncomeTotal: data.otherIncomeTotal,
    totalCash: data.totalCash,
  };
}

export type RemoteOrder = {
  id: number;
  orderNumber: string;
  status: 'pending_confirmation' | 'confirmed' | 'completed' | 'voided';
  source: 'mobile' | 'app';
  customerName: string | null;
  customerPhone: string | null;
  subtotal: number;
  total: number;
  paymentMethod: string;
  fulfillmentMethod: 'pickup' | 'delivery' | null;
  deliveryAddress: string | null;
  deliveryFee: number;
  note: string | null;
  createdAt: string;
  items: { productName: string; recipientName: string | null; qty: number; unitPrice: number }[];
};

export async function fetchOrders(): Promise<RemoteOrder[]> {
  const { data } = await apiFetch('/orders');
  return data.orders;
}

/**
 * Kirim perkiraan ongkir+total ke customer via WA (TIDAK mengubah status order) -
 * customer balas lewat chat WA biasa, admin baru confirmOrder() beneran kalau sudah OK.
 */
export async function proposeDeliveryFee(orderId: number, deliveryFee: number): Promise<void> {
  await apiFetch(`/orders/${orderId}/propose-delivery-fee`, {
    method: 'POST',
    body: JSON.stringify({ delivery_fee: deliveryFee }),
  });
}

/** Konfirmasi pesanan tamu (self-order) - deliveryFee cuma dipakai kalau fulfillmentMethod 'delivery'. */
export async function confirmOrder(orderId: number, deliveryFee: number): Promise<void> {
  await apiFetch(`/orders/${orderId}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ delivery_fee: deliveryFee }),
  });
}

export async function rejectOrder(orderId: number): Promise<void> {
  await apiFetch(`/orders/${orderId}/reject`, { method: 'POST' });
}

export type RemoteExpense = {
  id: number;
  description: string;
  amount: number;
  createdAt: string;
};

export async function fetchExpenses(): Promise<RemoteExpense[]> {
  const { data } = await apiFetch('/expenses');
  return data.expenses;
}

export type RemoteOtherIncome = {
  id: number;
  description: string;
  amount: number;
  createdAt: string;
};

export async function fetchOtherIncomes(): Promise<RemoteOtherIncome[]> {
  const { data } = await apiFetch('/other-incomes');
  return data.otherIncomes;
}
