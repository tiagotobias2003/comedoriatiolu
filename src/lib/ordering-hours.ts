const OPEN_SECONDS = (10 * 60 + 30) * 60;
const CLOSE_SECONDS = (22 * 60 + 30) * 60;
export const ORDERING_HOURS_LABEL = 'Todos os dias · 10h30 às 22h30 · horário de Maceió';
export const ORDERING_CLOSED_MESSAGE = 'Restaurante fechado. Os pedidos pelo cardápio são recebidos das 10h30 às 22h30, no horário de Maceió.';

const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Maceio', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function orderingHours(now: Date = new Date()) {
  const parts = localTime.formatToParts(now);
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
  const seconds = part('hour') * 3600 + part('minute') * 60 + part('second');
  const open = seconds >= OPEN_SECONDS && seconds < CLOSE_SECONDS;
  const remainingSeconds = open ? CLOSE_SECONDS - seconds : seconds < OPEN_SECONDS ? OPEN_SECONDS - seconds : 86400 - seconds + OPEN_SECONDS;
  const countdown = [Math.floor(remainingSeconds / 3600), Math.floor(remainingSeconds % 3600 / 60), remainingSeconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  return { open, countdown, remainingSeconds };
}

export function assertOrderingOpen(now: Date = new Date()) {
  if (!orderingHours(now).open) throw new Error(ORDERING_CLOSED_MESSAGE);
}