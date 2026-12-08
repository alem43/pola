import type { Metadata } from "next";
import { Wordmark } from "@/components/brand";
import { CreateGroupForm } from "./form";

export const metadata: Metadata = { title: "Start a group" };

export default function NewGroupPage() {
  return (
    <div className="mx-auto max-w-xl px-5 pb-24 pt-5 sm:px-8 sm:pt-7">
      <Wordmark />
      <h1 className="display mt-12 text-6xl">New group</h1>
      <p className="mt-3 text-mist">You can add more people and change names later.</p>
      <CreateGroupForm />
    </div>
  );
}
