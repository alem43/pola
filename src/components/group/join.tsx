"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client-api";
import type { GroupState, MemberDTO } from "@/lib/types";
import { LIMITS } from "@/lib/validation";
import { Mark } from "../brand";
import { Avatar, Button, ErrorText, TextInput } from "../ui";

export function JoinScreen({ token, state, onPick, onAdded }: { token: string; state: GroupState; onPick: (id: string) => void; onAdded: () => Promise<void> }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = state.members.filter((m) => !m.archived);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Type your name.");
    setBusy(true);
    setError("");
    try {
      const m = await api<MemberDTO>(`/api/g/${token}/members`, { body: { name } });
      await onAdded();
      onPick(m.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-xl px-5 pb-16 pt-6">
      <Link href="/" aria-label="Home" className="inline-flex"><Mark /></Link>
      <p className="label mt-14 animate-fade-up">You&rsquo;ve been invited to</p>
      <h1 className="display mt-3 animate-fade-up break-words text-6xl [animation-delay:80ms]">{state.group.name}</h1>
      <p className="mt-4 text-lg text-mist">Tap your name so the group knows who&rsquo;s adding what. No account needed.</p>

      <ul className="mt-10 overflow-hidden rounded-[1.75rem] bg-raised">
        {active.map((m, i) => (
          <li key={m.id} className="animate-rise border-b border-line last:border-0" style={{ animationDelay: `${250 + i * 60}ms` }}>
            <button type="button" onClick={() => onPick(m.id)} className="group flex min-h-16 w-full items-center gap-4 px-5 text-left text-lg font-semibold transition duration-150 hover:bg-field active:scale-[0.99]">
              <Avatar name={m.name} index={m.sortOrder} />
              <span className="flex-1 truncate">{m.name}</span>
              <span aria-hidden className="text-violet transition-transform duration-200 group-hover:translate-x-1">→</span>
            </button>
          </li>
        ))}
      </ul>

      {adding ? (
        <form onSubmit={add} className="mt-8 space-y-3">
          <label htmlFor="join-name" className="label block">Your name</label>
          <div className="flex gap-2">
            <TextInput id="join-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.memberName} autoFocus autoComplete="given-name" />
            <Button type="submit" disabled={busy}>{busy ? "Adding…" : "Join"}</Button>
          </div>
          <ErrorText>{error}</ErrorText>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="tap mt-5 px-1 text-base font-semibold text-violet hover:text-violet-hi">
          I&rsquo;m not on the list
        </button>
      )}
    </div>
  );
}
