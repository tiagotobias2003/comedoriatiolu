// Comanda para bobina de 58 mm (32 colunas, fonte padrão ESC/POS) enviada ao app RawBT.
export const TICKET_COLUMNS = 32;

export type TicketOrder = {
  order_number: number;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  fulfillment_type: string;
  order_source: string;
  payment_method: string;
  notes: string;
  address: string | null;
  address_number: string | null;
  address_complement: string | null;
  neighborhood: string | null;
  subtotal_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  discount_cents?: number;
  coupon_code?: string | null;
  promotion_name?: string | null;
  change_for_cents: number | null;
  items: { item_name: string; quantity: number; unit_price_cents: number; notes: string; selections: unknown }[];
  payments: { payment_method: string; amount_cents: number }[];
  /** Número provisório (ex.: OFF-3) de venda feita sem internet. */
  label?: string;
};

const paymentNames: Record<string, string> = { cash: "Dinheiro", pix: "Pix", debit_card: "Debito", credit_card: "Credito", digital_wallet: "Carteira digital", convenio: "Convenio" };

export const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "");
const brl = (c: number) => "R$ " + (c / 100).toFixed(2).replace(".", ",");

export function wrap(text: string, width = TICKET_COLUMNS, indent = ""): string[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let word of words) {
    while (word.length > width - indent.length) { if (line) { lines.push(line); line = ""; } lines.push(indent + word.slice(0, width - indent.length)); word = word.slice(width - indent.length); }
    const prefix = line ? line + " " : indent;
    if ((prefix + word).length > width) { lines.push(line); line = indent + word; } else line = prefix + word;
  }
  if (line) lines.push(line);
  return lines;
}

export function row(left: string, right: string, width = TICKET_COLUMNS): string[] {
  const r = plain(right);
  const l = wrap(left, width - r.length - 1);
  const first = l[0] ?? "";
  return [first + " ".repeat(Math.max(1, width - first.length - r.length)) + r, ...l.slice(1)];
}

/** Troco devolvido ao cliente: só existe quando há "troco para" maior que o total. */
export function ticketChange(order: Pick<TicketOrder, "change_for_cents" | "total_cents">) {
  return order.change_for_cents && order.change_for_cents > order.total_cents ? order.change_for_cents - order.total_cents : 0;
}

export function buildTicketLines(order: TicketOrder): string[] {
  const sep = "-".repeat(TICKET_COLUMNS);
  const delivery = order.fulfillment_type === "delivery";
  const out: string[] = [];
  out.push("COMEDORIA DO TIO LU", order.label ? `PEDIDO ${order.label} OFFLINE` : `PEDIDO #${String(order.order_number).padStart(4, "0")}`, delivery ? "*** DELIVERY ***" : order.order_source === "counter" ? "*** BALCAO ***" : "*** RETIRADA ***");
  out.push(new Date(order.created_at).toLocaleString("pt-BR", { timeZone: "America/Maceio", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), sep);
  out.push(...wrap("Cliente: " + order.customer_name));
  if (order.customer_phone) out.push(...wrap("Tel: " + order.customer_phone));
  if (delivery) {
    out.push(...wrap("End: " + [order.address, order.address_number].filter(Boolean).join(", ")));
    if (order.address_complement) out.push(...wrap("Compl: " + order.address_complement));
    if (order.neighborhood) out.push(...wrap("Bairro: " + order.neighborhood));
  }
  out.push(sep);
  for (const item of order.items) {
    out.push(...row(`${item.quantity}x ${item.item_name}`, brl(item.unit_price_cents * item.quantity)));
    const selections = Array.isArray(item.selections) ? item.selections as { name?: string; quantity?: number; type?: string }[] : [];
    for (const s of selections) if (s?.name) out.push(...wrap(`${s.type === "extra" ? "+" : "-"} ${s.quantity && s.quantity > 1 ? s.quantity + "x " : ""}${s.name}`, TICKET_COLUMNS, "  "));
    if (item.notes) out.push(...wrap("Obs: " + item.notes, TICKET_COLUMNS, "  "));
  }
  out.push(sep);
  if (order.notes) out.push(...wrap("Obs. pedido: " + order.notes), sep);
  out.push(...row("Subtotal", brl(order.subtotal_cents)));
  if (order.discount_cents) out.push(...row("Desconto", "- " + brl(order.discount_cents)));
  if (order.coupon_code) out.push(...wrap("Cupom: " + order.coupon_code));
  if (order.promotion_name) out.push(...wrap("Promocao: " + order.promotion_name));
  if (order.delivery_fee_cents) out.push(...row("Taxa entrega", brl(order.delivery_fee_cents)));
  out.push(...row("TOTAL", brl(order.total_cents)));
  if (order.payments.length) for (const p of order.payments) out.push(...row(paymentNames[p.payment_method] ?? p.payment_method, brl(p.amount_cents)));
  else out.push(...row("Pagamento", paymentNames[order.payment_method] ?? order.payment_method));
  const change = ticketChange(order);
  if (change) out.push(...row("Troco para", brl(order.change_for_cents ?? 0)), ...row("TROCO", brl(change)));
  out.push(sep, "COMPROVANTE NAO FISCAL", "Obrigado pela preferencia!");
  return out;
}

/** Bytes ESC/POS: inicializa, imprime texto, avança e corta. */
export function buildEscPos(order: TicketOrder): Uint8Array {
  const lines = buildTicketLines(order);
  const bytes: number[] = [0x1b, 0x40];
  const text = (s: string) => { for (const ch of s) bytes.push(ch.charCodeAt(0)); bytes.push(0x0a); };
  lines.forEach((line, i) => {
    const header = i < 3;
    if (header) bytes.push(0x1b, 0x61, 1, 0x1b, 0x45, 1); else if (i === 3) bytes.push(0x1b, 0x61, 0, 0x1b, 0x45, 0);
    const strong = line.startsWith("TOTAL") || line.startsWith("TROCO");
    if (strong) bytes.push(0x1b, 0x45, 1);
    text(line);
    if (strong) bytes.push(0x1b, 0x45, 0);
  });
  bytes.push(0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x42, 0x00);
  return new Uint8Array(bytes);
}

export function rawbtUrl(order: TicketOrder): string {
  let binary = "";
  for (const b of buildEscPos(order)) binary += String.fromCharCode(b);
  return "rawbt:base64," + btoa(binary);
}

/** Abre o RawBT. Deve ser chamado direto no clique (o Chrome bloqueia apps externos após espera). */
export function openRawbt(order: TicketOrder) {
  const url = rawbtUrl(order);
  const android = /Android/i.test(navigator.userAgent);
  const target = android ? "intent:" + url.slice("rawbt:".length) + "#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;" : url;
  try { (window.top ?? window).location.href = target; } catch { window.location.href = target; }
}
