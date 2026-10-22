export const reviewUrl = "https://share.google/7RSr8Wnwj4OSBMaK2";

export function ReviewInvite({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center gap-3 rounded-xl bg-secondary text-center text-secondary-foreground ${compact ? "p-4" : "mx-auto mt-8 max-w-4xl p-6"}`}>
      <p className={compact ? "text-xl" : "text-3xl"} aria-hidden="true">★★★★★</p>
      <p className="font-menu-display text-xl font-bold">Gostou do nosso atendimento?</p>
      <p className="text-sm">Sua opinião ajuda a Comedoria do Tio Lú a crescer. Leva menos de um minuto!</p>
      <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex animate-pulse items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground shadow-[var(--shadow-action)] transition-transform hover:scale-105 hover:animate-none">⭐ Avalie nossos serviços no Google</a>
    </div>
  );
}
