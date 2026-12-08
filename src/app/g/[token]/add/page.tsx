"use client";

import { SubBar } from "@/components/group/bar";
import { ExpenseForm } from "@/components/group/expense-form";

export default function AddExpensePage() {
  return (
    <>
      <SubBar title="New expense" />
      <ExpenseForm />
    </>
  );
}
