"use client";

import { useRef, useState } from "react";
import { SubBar } from "@/components/group/bar";
import { ExpenseForm } from "@/components/group/expense-form";
import { newKey, type ItemDraft } from "@/components/group/items-editor";
import { useGroup } from "@/components/group/provider";
import { ButtonLink, ErrorText } from "@/components/ui";
import { api } from "@/lib/client-api";
import { formatMoney, toMajorString } from "@/lib/money";
import { resizeImage } from "@/lib/resize";

type Receipt = {
  merchant: string | null;
  currency: string;
  date: string | null;
  items: { name: string; qty: number; priceMinor: number }[];
  taxMinor: number;
  tipMinor: number;
  serviceMinor: number;
  totalMinor: number | null;
};

type Draft = { title: string; currency: string; date: string | null; items: ItemDraft[]; extras: string };

export default function ScanPage() {
  const { token, state, refresh } = useGroup();
  const { pass, features } = state.group;
  const [stage, setStage] = useState<"pick" | "reading" | "review">("pick");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mismatch, setMismatch] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setStage("reading");
    try {
      const image = await resizeImage(file);
      const form = new FormData();
      form.append("image", image, "receipt.jpg");
      const { receipt } = await api<{ receipt: Receipt; scansLeft: number }>(`/api/g/${token}/receipt`, { form });
      void refresh();
      const extras = receipt.taxMinor + receipt.tipMinor + receipt.serviceMinor;
      const sum = receipt.items.reduce((s, i) => s + i.priceMinor, 0) + extras;
      setMismatch(
        receipt.totalMinor !== null && receipt.totalMinor !== sum
          ? `The lines add up to ${formatMoney(sum, receipt.currency)} but the receipt total says ${formatMoney(receipt.totalMinor, receipt.currency)}. Check for a missed or misread line.`
          : null,
      );
      setDraft({
        title: receipt.merchant ?? "Receipt",
        currency: receipt.currency,
        date: receipt.date,
        extras: extras ? toMajorString(extras, receipt.currency) : "",
        items: receipt.items.map((i) => ({ key: newKey(), name: i.name, qty: i.qty, price: toMajorString(i.priceMinor, receipt.currency), memberIds: [] })),
      });
      setStage("review");
    } catch (err) {
      setError((err as Error).message);
      setStage("pick");
    } finally {
      if (cameraRef.current) cameraRef.current.value = "";
      if (galleryRef.current) galleryRef.current.value = "";
    }
  }

  if (stage === "review" && draft) {
    return (
      <>
        <SubBar title="Check the receipt" />
        <div className="mx-auto max-w-xl px-4 pt-5">
          <p className="text-sm text-mist">The scan can misread things. Fix any line before saving.</p>
          {mismatch ? <p className="mt-3 rounded-2xl bg-amber/12 px-4 py-3 text-sm text-amber">{mismatch}</p> : null}
        </div>
        <ExpenseForm draft={draft} />
      </>
    );
  }

  return (
    <>
      <SubBar title="Scan a receipt" />
      <main className="mx-auto max-w-xl animate-rise px-4 pb-20 pt-8">
        {!features.scan ? (
          <p className="text-lg">Receipt scanning isn&rsquo;t switched on yet.</p>
        ) : !pass.active || pass.scansLeft <= 0 ? (
          <div>
            <h2 className="display text-5xl">{pass.active ? "Out of scans" : "Needs a Trip Pass"}</h2>
            <p className="mt-4 text-lg text-mist">
              {pass.active ? "This group used all the scans on its Trip Pass. A new pass adds more." : "Receipt scanning is the one paid extra. One payment covers the whole group."}
            </p>
            <ButtonLink href={`/g/${token}/pass`} variant="primary" className="mt-8 !min-h-14 w-full text-base">See Trip Pass</ButtonLink>
          </div>
        ) : stage === "reading" ? (
          <div aria-live="polite" className="py-16 text-center">
            <p className="display text-4xl">Reading it…</p>
            <p className="mt-3 text-mist">Usually takes five to fifteen seconds.</p>
            <div className="mx-auto mt-8 h-1 w-48 overflow-hidden rounded-full bg-raised">
              <div className="h-full w-1/3 animate-[slide_1.2s_ease-in-out_infinite] bg-violet" />
            </div>
          </div>
        ) : (
          <div>
            <p className="text-lg">Lay the receipt flat, get the whole thing in frame, and avoid shadows.</p>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} id="camera" />
            <input ref={galleryRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} id="gallery" />
            <div className="mt-8 grid gap-3">
              <label htmlFor="camera" className="tap flex !min-h-16 cursor-pointer items-center justify-center rounded-full bg-violet text-base font-semibold text-night hover:bg-violet-hi">
                Take a photo
              </label>
              <label htmlFor="gallery" className="tap flex !min-h-14 cursor-pointer items-center justify-center rounded-full border border-edge font-semibold hover:border-chalk">
                Choose from gallery
              </label>
            </div>
            <div className="mt-4"><ErrorText>{error}</ErrorText></div>
            <p className="mt-8 text-sm text-mist">
              {pass.scansLeft} {pass.scansLeft === 1 ? "scan" : "scans"} left on this Trip Pass. The photo is read once and thrown away. It&rsquo;s never stored.
            </p>
          </div>
        )}
      </main>
    </>
  );
}
