"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SubBar } from "@/components/group/bar";
import { SettleForm } from "@/components/group/settle-form";

function Inner() {
  const q = useSearchParams();
  const amount = Number(q.get("amount"));
  return <SettleForm preset={{ from: q.get("from") ?? undefined, to: q.get("to") ?? undefined, amount: Number.isSafeInteger(amount) ? amount : undefined }} />;
}

export default function SettlePage() {
  return (
    <>
      <SubBar title="Record a payment" />
      <Suspense fallback={null}>
        <Inner />
      </Suspense>
    </>
  );
}
