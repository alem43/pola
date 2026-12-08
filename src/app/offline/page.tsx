import type { Metadata } from "next";
import { Wordmark } from "@/components/brand";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

export default function Offline() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-6">
      <Wordmark />
      <h1 className="display mt-16 text-5xl">You&rsquo;re offline</h1>
      <p className="mt-4 text-lg text-mist">Groups you&rsquo;ve opened on this phone before still show their last saved state. Adding expenses needs a connection.</p>
    </div>
  );
}
