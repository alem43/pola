import { Mark } from "../brand";
import { Avatar } from "../ui";

// One trip, worked out for real: these are the payments Pola suggests for it.
const SCRATCH = [
  { text: "Chalet  480 ÷ 4 = 120", tone: "" },
  { text: "Lift passes  312 ÷ 3 = 104  (Nina skipped)", tone: "" },
  { text: "Groceries  86.40 ÷ 4 = 21.60", tone: "" },
  { text: "Dinner in Geneva  CHF 120 = € ??", tone: "text-coral" },
  { text: "Leo paid Sam back 50. Or was it 40?", tone: "text-coral" },
  { text: "So who owes who…", tone: "text-mist", strike: true },
];

const PAYMENTS = [
  { from: ["Leo", 2], to: ["Sam", 0], amount: "€141.15" },
  { from: ["Nina", 3], to: ["Maya", 1], amount: "€34.45" },
  { from: ["Nina", 3], to: ["Sam", 0], amount: "€11.30" },
] as const;

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

export function CalculatorSection() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <div className="grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
        <h2 data-reveal className="display text-5xl sm:text-6xl">
          Why not just use a <span className="text-violet">calculator?</span>
        </h2>
        <p data-reveal style={delay(100)} className="max-w-md text-lg leading-relaxed text-mist md:justify-self-end">
          For one dinner split evenly, you should. Pola is for the trip: lots of expenses, different people paying, someone who skipped
          the boat, and a dinner in francs.
        </p>
      </div>

      <div className="mt-14 grid gap-5 md:grid-cols-2 md:items-center">
        <div data-reveal style={delay(0)} className="rounded-[2rem] border border-dashed border-edge p-7 md:-rotate-1 sm:p-9">
          <p className="label">Calculator maths, day 3</p>
          <ul className="num mt-6 space-y-3.5 text-[1.05rem]">
            {SCRATCH.map((line, i) => (
              <li key={line.text} data-reveal style={delay(150 + i * 140)} className={line.tone}>
                {"strike" in line ? <span className="strike">{line.text}</span> : line.text}
              </li>
            ))}
          </ul>
        </div>

        <div data-reveal style={delay(900)} className="rounded-[2rem] bg-raised p-3">
          <div className="flex items-center justify-between px-3 pb-3 pt-2">
            <span className="flex items-center gap-2 text-sm font-semibold"><Mark size={16} /> Same trip in Pola</span>
            <span className="text-xs text-dim">4 people · EUR</span>
          </div>
          <div className="rounded-3xl bg-night p-5">
            <p className="display text-4xl">
              3 payments. <span className="text-lime">Done.</span>
            </p>
            <ul className="mt-5 space-y-3">
              {PAYMENTS.map((p, i) => (
                <li key={i} data-reveal style={delay(1100 + i * 150)} className="flex items-center gap-3">
                  <span className="flex shrink-0 items-center -space-x-2">
                    <Avatar name={p.from[0]} index={p.from[1]} size="sm" />
                    <span className="rounded-full ring-2 ring-night">
                      <Avatar name={p.to[0]} index={p.to[1]} size="sm" />
                    </span>
                  </span>
                  <span className="flex-1 text-[0.95rem]">
                    <span className="font-semibold">{p.from[0]}</span>
                    <span className="mx-1.5 text-dim">→</span>
                    <span className="font-semibold">{p.to[0]}</span>
                  </span>
                  <span className="num font-semibold">{p.amount}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="px-3 pb-2 pt-4 text-sm text-mist">
            Worked out again every time someone adds something, with the day&rsquo;s exchange rate and every payback counted. Everyone sees the
            same numbers.
          </p>
        </div>
      </div>
    </section>
  );
}
