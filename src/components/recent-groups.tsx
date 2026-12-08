"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { recentGroups, type RecentGroup } from "@/lib/local";

const EMPTY: RecentGroup[] = [];
let snapshot: RecentGroup[] = EMPTY;
let raw = "";

function getSnapshot() {
  let next = "";
  try {
    next = localStorage.getItem("pola:recent") ?? "";
  } catch {}
  if (next !== raw) {
    raw = next;
    snapshot = recentGroups();
  }
  return snapshot;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

export function RecentGroups() {
  const groups = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  if (groups.length === 0) return null;
  return (
    <div className="mt-12 max-w-md animate-rise">
      <p className="label mb-3">Your groups on this device</p>
      <ul className="overflow-hidden rounded-3xl border border-line bg-raised">
        {groups.slice(0, 5).map((g) => (
          <li key={g.token} className="border-b border-line last:border-0">
            <Link href={`/g/${g.token}`} className="group flex items-center justify-between px-5 py-4 font-semibold transition-colors hover:bg-field">
              <span className="truncate">{g.name}</span>
              <span aria-hidden className="text-violet transition-transform duration-200 group-hover:translate-x-1">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
