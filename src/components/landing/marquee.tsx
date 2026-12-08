const CURRENCIES = [
  ["USD", "$"], ["EUR", "€"], ["GBP", "£"], ["JPY", "¥"], ["CHF", "Fr"], ["CAD", "C$"], ["AUD", "A$"], ["SEK", "kr"],
  ["MXN", "Mex$"], ["THB", "฿"], ["INR", "₹"], ["KRW", "₩"], ["PLN", "zł"], ["TRY", "₺"], ["AED", "د.إ"], ["BRL", "R$"],
];
const COLORS = ["text-violet", "text-lime", "text-coral", "text-sky", "text-amber", "text-pink"];

export function CurrencyMarquee() {
  const row = CURRENCIES.map(([code, sym], i) => (
    <span key={code} className="flex items-center gap-3 px-6">
      <span className={`display text-4xl ${COLORS[i % COLORS.length]}`}>{sym}</span>
      <span className="text-sm font-semibold text-mist">{code}</span>
    </span>
  ));
  return (
    <section aria-label="Supported currencies" className="marquee overflow-hidden border-y border-line py-6 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div className="marquee-track flex" aria-hidden>
        {row}
        {row}
      </div>
      <p className="sr-only">Works in every currency, converted at that day&apos;s rate.</p>
    </section>
  );
}
