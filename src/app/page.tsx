import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { HeroDemo } from "@/components/landing/hero-demo";
import { CalculatorSection } from "@/components/landing/calculator";
import { CurrencyMarquee } from "@/components/landing/marquee";
import { RecentGroups } from "@/components/recent-groups";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink } from "@/components/ui";
import { PASS } from "@/lib/site";

const STEPS = [
  ["Start a group", "Name it, pick the currency you'll settle in, add everyone. About twenty seconds."],
  ["Drop the link in the chat", "WhatsApp, iMessage, Messenger, whatever you already use. People open it and tap their own name. That's the whole sign-up."],
  ["Log costs as they happen", "Split equally, by exact amounts, or by shares when someone had two drinks to your one. Paid in another currency? Enter it as it was, and it's converted at that day's rate."],
  ["Square up in as few payments as possible", "Pola nets everything out and suggests the shortest list of who pays who. Tap a payment when it's done and the balances move."],
];

const FAQ = [
  ["Why “Pola”?", "It's short for pola-pola: half and half, fifty-fifty. Which is the whole idea."],
  ["Is it actually free?", "Yes. Groups, people, expenses, currencies, settling up: all free and unlimited. The only paid thing is Trip Pass, an optional one-off for receipt scanning."],
  ["Who can see my group?", "Only people who have the link. It contains a long random code that can't be guessed, and group pages are hidden from search engines. Treat it like a house key."],
  ["What stops someone from messing with the numbers?", "Same as a shared spreadsheet: trust. The difference is that every add, edit and delete is logged with a name and a time, and anything deleted can be put back with one tap."],
  ["Which currencies work?", "All of them. Rates come from central bank reference data for the day of the expense. If a rate isn't available, or your card charged something different, you type it in."],
  ["Do I need to install anything?", "No. It runs in the browser. If you want an icon on your phone, use Add to Home Screen and it opens like an app."],
  ["How do people pay each other?", "However you already do: bank transfer, Revolut, cash. Pola tells you who owes what and records it when it's paid. It never touches the money."],
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <Wordmark />
        <nav className="flex items-center gap-1 sm:gap-6">
          <a href="#how" className="hidden px-2 py-2 text-sm text-mist hover:text-chalk sm:inline">How it works</a>
          <a href="#pricing" className="hidden px-2 py-2 text-sm text-mist hover:text-chalk sm:inline">Pricing</a>
          <ButtonLink href="/new" variant="light" className="!min-h-10 !px-5 text-sm">Start a group</ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-14 px-5 pb-24 pt-16 sm:px-8 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-24">
          <div>
            <p className="label mb-6 animate-fade-up">For trips, flats, dinners and stag dos</p>
            <h1 className="display text-[clamp(3.2rem,10.5vw,6.6rem)]">
              <span className="block animate-fade-up [animation-delay:80ms]">Split it.</span>
              <span className="block animate-fade-up [animation-delay:170ms]">Settle it.</span>
              <span className="block text-lime">
                <span className="inline-block animate-[split-in-l_1100ms_cubic-bezier(0.16,1,0.3,1)_300ms_both]">Pola</span>
                <span className="inline-block animate-[split-in-r_1100ms_cubic-bezier(0.16,1,0.3,1)_300ms_both]">-pola.</span>
              </span>
            </h1>
            <p className="mt-8 max-w-[33rem] animate-fade-up text-lg leading-relaxed text-mist [animation-delay:380ms]">
              One link for the whole group. Everyone taps their name, adds what they paid, and Pola works out who owes who.
              No app to install, no accounts, no limit on how many expenses you log.
            </p>
            <div className="mt-10 flex animate-fade-up flex-wrap items-center gap-x-5 gap-y-3 [animation-delay:460ms]">
              <ButtonLink href="/new" className="!min-h-14 !px-8 text-base">
                Start a group <span aria-hidden className="transition-transform duration-300 group-hover/btn:translate-x-1">→</span>
              </ButtonLink>
              <span className="text-sm text-dim">Free. No sign-up.</span>
            </div>
            <RecentGroups />
          </div>

          <HeroDemo />
        </section>

        <CurrencyMarquee />

        <section id="how" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 data-reveal className="display text-5xl sm:text-6xl">How it works</h2>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-[2rem] border border-line bg-line md:grid-cols-[1.25fr_1fr]">
            {STEPS.map(([title, body], i) => (
              <li key={title} className={`group bg-night p-7 transition-colors duration-300 hover:bg-raised sm:p-9 ${i === 0 ? "md:row-span-2 md:flex md:flex-col md:justify-between" : ""} ${i === 3 ? "md:col-span-2" : ""}`}>
                <span data-reveal style={{ "--d": `${i * 110}ms` } as React.CSSProperties} className={`display num block transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-1 ${i === 0 ? "text-7xl text-violet md:text-[8rem]" : "text-4xl text-violet"}`}>{String(i + 1).padStart(2, "0")}</span>
                <div data-reveal style={{ "--d": `${i * 110 + 90}ms` } as React.CSSProperties} className={i === 0 ? "mt-10" : "mt-5"}>
                  <h3 className={`font-display font-bold tracking-tight ${i === 0 ? "text-3xl" : "text-xl"}`}>{title}</h3>
                  <p className="mt-2 max-w-xl leading-relaxed text-mist">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <CalculatorSection />

        <section className="overflow-x-clip bg-lime text-night">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 md:grid-cols-2 md:items-end">
            <h2 data-reveal className="display text-5xl sm:text-7xl">What you won&rsquo;t find here</h2>
            <ul className="text-xl font-semibold sm:text-2xl">
              {["A sign-up form", "A cap on expenses per day", "Ads, or anyone buying your data", "An app store page"].map((x, i) => (
                <li key={x} data-reveal="right" style={{ "--d": `${i * 120}ms` } as React.CSSProperties} className="flex items-baseline gap-4 border-b border-night/20 py-4">
                  <span className="text-base">✕</span>
                  <span className="strike">{x}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1fr_1fr]">
            <h2 data-reveal className="display text-4xl sm:text-5xl">
              Anyone with the link can edit. <span className="text-violet">On purpose.</span>
            </h2>
            <div data-reveal style={{ "--d": "120ms" } as React.CSSProperties} className="space-y-4 text-lg leading-relaxed text-mist">
              <p>A shared ledger shouldn&rsquo;t need an admin. Whoever paid adds it, whoever spots a mistake fixes it.</p>
              <p>
                Every change is logged with who made it and when. Deleted expenses go to the activity log, where anyone can bring them back.
                No one can quietly rewrite history.
              </p>
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
          <div className="grid gap-4 md:grid-cols-[0.85fr_1.15fr]">
            <div data-reveal className="rounded-[2rem] border border-line bg-raised p-8 transition-colors duration-300 hover:border-edge sm:p-10">
              <p className="label">The app</p>
              <p className="display mt-4 text-7xl">Free</p>
              <p className="mt-6 max-w-sm text-lg leading-relaxed text-mist">
                Unlimited groups, people and expenses. Every currency. Settle-up suggestions. No trial, no catch.
              </p>
            </div>
            <div data-reveal style={{ "--d": "140ms" } as React.CSSProperties} className="rounded-[2rem] bg-violet p-8 text-night transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-rotate-1 sm:p-10">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="text-sm font-semibold">Optional, per group</p>
                <p className="num rounded-full bg-night px-4 py-1.5 text-sm font-semibold text-chalk">{PASS.price} once</p>
              </div>
              <p className="display mt-4 text-7xl">Trip Pass</p>
              <p className="mt-6 max-w-md text-lg leading-relaxed">
                Photograph a receipt, everyone taps what they had, and tax, tip and service charge get shared out fairly.
                Lasts {PASS.days} days, up to {PASS.scans} scans. One payment, no subscription.
              </p>
              <p className="mt-4 max-w-md text-sm text-night/70">
                Most groups never need it. It&rsquo;s for the restaurant bill with fourteen lines and six people.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
          <h2 data-reveal className="display text-5xl">Questions</h2>
          <div className="mt-10 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a], i) => (
              <details key={q} data-reveal style={{ "--d": `${i * 60}ms` } as React.CSSProperties} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-raised text-violet transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:bg-field group-open:rotate-45">+</span>
                </summary>
                <p className="pb-6 pr-12 leading-relaxed text-mist group-open:animate-rise">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-16 flex flex-wrap items-center gap-5">
            <ButtonLink href="/new" className="!min-h-14 !px-8 text-base">
              Start a group <span aria-hidden className="transition-transform duration-300 group-hover/btn:translate-x-1">→</span>
            </ButtonLink>
            <Link href="#how" className="text-sm text-mist hover:text-chalk">Back to how it works</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
