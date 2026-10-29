// Armazenamento local (IndexedDB) do modo offline. Usar apenas no navegador (efeitos/eventos).
import { get, set, update } from "idb-keyval";
import { isNetworkFailure, offlineLabel } from "@/lib/offline-rules";

export type OfflineSale = {
  clientSaleId: string;
  label: string;
  createdAt: string;
  totalCents: number;
  payload: Record<string, unknown>;
  status: "pending" | "review";
  error?: string;
};
export type OfflineStatusUpdate = { id: string; status: string; createdAt: string };

const SALES = "offline-sales", STATUS = "offline-status", SEQ = "offline-seq";
const EVENT = "offline-queue-changed";
const notify = () => window.dispatchEvent(new Event(EVENT));
export const onQueueChange = (fn: () => void) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };
export const isOnline = () => typeof navigator === "undefined" || navigator.onLine;

/** Busca no servidor e guarda a cópia; sem internet devolve a última cópia guardada. */
export async function cachedFetch<T>(key: string, fn: () => Promise<T>): Promise<T> {
  try {
    const value = await fn();
    void set(`cache:${key}`, value).catch(() => {});
    return value;
  } catch (error) {
    if (isNetworkFailure(error, isOnline())) {
      const cached = await get<T>(`cache:${key}`);
      if (cached !== undefined) return cached;
    }
    throw error;
  }
}

export async function listSales() { return (await get<OfflineSale[]>(SALES)) ?? []; }
export async function listStatusUpdates() { return (await get<OfflineStatusUpdate[]>(STATUS)) ?? []; }

export async function queueSale(input: Omit<OfflineSale, "label" | "status" | "clientSaleId">) {
  let seq = 0;
  await update<number>(SEQ, (v) => (seq = (v ?? 0) + 1));
  const sale: OfflineSale = { ...input, clientSaleId: crypto.randomUUID(), label: offlineLabel(seq), status: "pending" };
  await update<OfflineSale[]>(SALES, (list) => [...(list ?? []), sale]);
  notify();
  return sale;
}

export async function queueStatusUpdate(id: string, status: string) {
  await update<OfflineStatusUpdate[]>(STATUS, (list) => [...(list ?? []).filter((u) => u.id !== id), { id, status, createdAt: new Date().toISOString() }]);
  notify();
}

export async function discardSale(clientSaleId: string) {
  await update<OfflineSale[]>(SALES, (list) => (list ?? []).filter((s) => s.clientSaleId !== clientSaleId));
  notify();
}

let syncing = false;
/** Envia a fila uma venda por vez. A mesma venda nunca é gravada duas vezes (client_sale_id único). */
export async function syncQueue(sell: (sale: OfflineSale) => Promise<unknown>, saveStatus: (u: OfflineStatusUpdate) => Promise<unknown>) {
  if (syncing || !isOnline()) return;
  syncing = true;
  try {
    for (const sale of (await listSales()).filter((s) => s.status === "pending")) {
      try {
        await sell(sale);
        await update<OfflineSale[]>(SALES, (list) => (list ?? []).filter((s) => s.clientSaleId !== sale.clientSaleId));
      } catch (error) {
        if (isNetworkFailure(error, isOnline())) break;
        const message = error instanceof Error ? error.message : "Venda recusada.";
        await update<OfflineSale[]>(SALES, (list) => (list ?? []).map((s) => s.clientSaleId === sale.clientSaleId ? { ...s, status: "review", error: message } : s));
      }
      notify();
    }
    for (const change of await listStatusUpdates()) {
      try { await saveStatus(change); } catch (error) { if (isNetworkFailure(error, isOnline())) break; }
      await update<OfflineStatusUpdate[]>(STATUS, (list) => (list ?? []).filter((u) => u.id !== change.id));
      notify();
    }
  } finally {
    syncing = false;
  }
}
