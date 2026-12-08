"use client";

import { useParams } from "next/navigation";
import { SubBar } from "@/components/group/bar";
import { ExpenseForm } from "@/components/group/expense-form";
import { useGroup } from "@/components/group/provider";
import { SettleForm } from "@/components/group/settle-form";
import { ButtonLink } from "@/components/ui";
import { formatWhen } from "@/lib/format";

export default function EditExpensePage() {
  const { id } = useParams<{ id: string }>();
  const { token, state } = useGroup();
  const expense = state.expenses.find((e) => e.id === id);

  if (!expense) {
    return (
      <>
        <SubBar title="Expense" />
        <div className="mx-auto max-w-xl px-4 pt-10">
          <p className="text-lg">This expense isn&rsquo;t here anymore. Someone may have deleted it.</p>
          <ButtonLink href={`/g/${token}/activity`} variant="outline" className="mt-6">Check the activity log</ButtonLink>
        </div>
      </>
    );
  }

  return (
    <>
      <SubBar title={expense.type === "settlement" ? "Payment" : expense.title} />
      <p className="mx-auto max-w-xl px-4 pt-4 text-xs text-dim">
        Added {formatWhen(expense.createdAt)}
        {expense.updatedAt !== expense.createdAt ? ` · edited ${formatWhen(expense.updatedAt)}` : ""}
      </p>
      {expense.type === "settlement" ? <SettleForm existing={expense} /> : <ExpenseForm existing={expense} />}
    </>
  );
}
