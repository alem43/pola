"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { forgetGroup } from "@/lib/local";
import { Mark } from "../brand";
import { useToast } from "../toast";
import { exportCsv } from "./csv";
import { useGroup } from "./provider";
import { shareGroup } from "./share";

export function SubBar({ title, back }: { title: string; back?: string }) {
  const { token } = useGroup();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-night pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-3">
        <Link href={back ?? `/g/${token}`} className="tap -ml-1 inline-flex items-center gap-1 px-2 text-sm font-semibold" aria-label="Back">
          <span aria-hidden className="text-lg leading-none">←</span> Back
        </Link>
        <h1 className="truncate text-base font-semibold">{title}</h1>
      </div>
    </header>
  );
}

export function GroupBar() {
  const { token, state, me, switchPerson } = useGroup();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const item = "block w-full px-5 py-3 text-left text-[0.95rem] hover:bg-field";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-night pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-3">
        <Link href="/" aria-label="Home" className="tap inline-flex items-center px-1.5"><Mark size={20} /></Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{state.group.name}</h1>
        <button type="button" onClick={() => shareGroup(token, state.group.name, toast)} className="inline-flex min-h-10 items-center rounded-full bg-chalk px-4 text-sm font-semibold text-night hover:bg-white">
          Share
        </button>
        <div className="relative" ref={menuRef}>
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid h-10 w-10 place-items-center rounded-full text-xl leading-none text-mist hover:bg-raised hover:text-chalk">
            ⋯
          </button>
          {open ? (
            <div role="menu" className="absolute right-0 top-12 z-40 w-64 animate-rise overflow-hidden rounded-3xl border border-line bg-raised py-2">
              <Link role="menuitem" href={`/g/${token}/activity`} className={item}>Activity &amp; restore</Link>
              <Link role="menuitem" href={`/g/${token}/people`} className={item}>People</Link>
              <Link role="menuitem" href={`/g/${token}/pass`} className={item}>Trip Pass {state.group.pass.active ? "· active" : ""}</Link>
              <button role="menuitem" type="button" className={item} onClick={() => { exportCsv(state); setOpen(false); }}>Export as CSV</button>
              <div className="my-2 border-t border-line" />
              <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); switchPerson(); }}>Not {me.name}? Switch person</button>
              <button
                role="menuitem"
                type="button"
                className={`${item} text-coral`}
                onClick={() => {
                  forgetGroup(token);
                  router.push("/");
                }}
              >
                Remove from this device
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
