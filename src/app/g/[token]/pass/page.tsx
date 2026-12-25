"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SubBar } from "@/components/group/bar";
import { useGroup } from "@/components/group/provider";
import { Button, ButtonLink, ErrorText } from "@/components/ui";
import { api } from "@/lib/client-api";
import { PASS } from "@/lib/site";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

function PassInner() {
  const { token, state, refresh } = useGroup();
  const { pass, features } = state.group;
  const params = useSearchParams();
  const returning = params.has("checkout");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [waitedOut, setWaitedOut] = useState(false);
  const [startNow, setStartNow] = useState(false);

  useEffect(() => {
    if (!returning || pass.active) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      void refresh();
      if (tries >= 20) {
        clearInterval(timer);
        setWaitedOut(true);
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [returning, pass.active, refresh]);

  async function buy() {
    setBusy(true);
    setError("");
    try {
      const { url } = await api<{ url: string }>(`/api/g/${token}/checkout`, { body: {} });
      window.location.assign(url);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (pass.active) {
    return (
      <div>
        <p className="label">Trip Pass</p>
        <h2 className="display mt-2 text-6xl">Active</h2>
        <p className="mt-4 text-lg text-mist">
          Valid until {dateFmt.format(new Date(pass.expiresAt!))}. {pass.scansLeft} {pass.scansLeft === 1 ? "scan" : "scans"} left.
        </p>
        <ButtonLink href={`/g/${token}/scan`} variant="primary" className="mt-8 !min-h-14 w-full text-base">Scan a receipt</ButtonLink>
      </div>
    );
  }

  if (returning) {
    return (
      <div aria-live="polite">
        <h2 className="display text-5xl">{waitedOut ? "Almost there" : "Payment received"}</h2>
        <p className="mt-4 text-lg text-mist">
          {waitedOut
            ? "The payment went through but the pass hasn't switched on yet. It usually takes under a minute. Refresh this page shortly. If it still isn't active after ten minutes, email us with your receipt and we'll sort it out."
            : "Switching on your Trip Pass. This takes a few seconds."}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="animate-pop rounded-[2rem] bg-violet p-6 text-night sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Optional, for this group only</p>
          <p className="num rounded-full bg-night px-4 py-1.5 text-sm font-semibold text-chalk">{PASS.price} once</p>
        </div>
        <h2 className="display mt-5 text-6xl">Trip Pass</h2>
        <ul className="mt-6 space-y-3 text-[1.05rem] leading-snug">
          <li className="flex gap-3"><span aria-hidden>→</span>Photograph a receipt and every line becomes an item.</li>
          <li className="flex gap-3"><span aria-hidden>→</span>Each person taps what they had. Shared plates split themselves.</li>
          <li className="flex gap-3"><span aria-hidden>→</span>Tax, tip and service are shared in proportion to what each person had.</li>
        </ul>
        <p className="mt-6 text-sm text-night/85">{PASS.days} days, up to {PASS.scans} scans, for everyone in the group.</p>
        {features.checkout ? (
          <>
            <label className="mt-7 flex cursor-pointer items-start gap-3 text-sm leading-snug">
              <input
                type="checkbox"
                checked={startNow}
                onChange={(e) => setStartNow(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-night"
              />
              <span>
                I want Trip Pass to start as soon as I pay. I understand that I lose my 14-day right to withdraw once the
                group makes its first scan.
              </span>
            </label>
            <Button className="mt-5 !min-h-14 w-full !bg-night text-base !text-chalk hover:!bg-raised" disabled={busy || !startNow} onClick={buy}>
              {busy ? "Opening checkout…" : `Get Trip Pass for ${PASS.price}`}
            </Button>
          </>
        ) : (
          <p className="mt-7 rounded-2xl bg-night/15 px-4 py-3 text-sm font-medium">Payments aren&rsquo;t switched on yet.</p>
        )}
      </div>
      <div className="mt-4"><ErrorText>{error}</ErrorText></div>
      <p className="mt-6 px-1 text-sm leading-relaxed text-dim">
        One payment, no subscription. Checkout is handled by Polar, who act as the seller and handle tax and receipts.
        Everything else in the app stays free either way. See the <a href="/terms#trip-pass" className="text-violet underline underline-offset-2">terms</a> for refunds.
      </p>
    </div>
  );
}

export default function PassPage() {
  return (
    <>
      <SubBar title="Trip Pass" />
      <main className="mx-auto max-w-xl animate-rise px-4 pb-20 pt-8">
        <Suspense fallback={null}>
          <PassInner />
        </Suspense>
      </main>
    </>
  );
}
