"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CurrencySelect, guessCurrency } from "@/components/currency-select";
import { Button, ErrorText, Field, TextInput } from "@/components/ui";
import { api } from "@/lib/client-api";
import { rememberGroup, setMe } from "@/lib/local";
import { LIMITS } from "@/lib/validation";

const noopSubscribe = () => () => {};

export function CreateGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const guessed = useSyncExternalStore(noopSubscribe, guessCurrency, () => "EUR");
  const [picked, setCurrency] = useState<string | null>(null);
  const currency = picked ?? guessed;
  const [me, setMeName] = useState("");
  const [others, setOthers] = useState(["", ""]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lastRef = useRef<HTMLInputElement>(null);
  const focusLast = useRef(false);

  useEffect(() => {
    if (focusLast.current) {
      lastRef.current?.focus();
      focusLast.current = false;
    }
  }, [others.length]);

  const addRow = () => {
    if (others.length + 1 >= LIMITS.membersPerGroup) return;
    focusLast.current = true;
    setOthers((o) => [...o, ""]);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const members = [me, ...others].map((s) => s.trim()).filter(Boolean);
    if (!name.trim()) return setError("Give the group a name.");
    if (!me.trim()) return setError("Add your own name so the group knows who you are.");
    const lower = members.map((m) => m.toLocaleLowerCase());
    if (new Set(lower).size !== lower.length) return setError("Two people have the same name. Add an initial to tell them apart.");

    setBusy(true);
    try {
      const res = await api<{ token: string; memberIds: string[] }>("/api/groups", { body: { name, baseCurrency: currency, members } });
      setMe(res.token, res.memberIds[0]);
      rememberGroup(res.token, name.trim());
      router.push(`/g/${res.token}?welcome=1`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-7" noValidate>
      <Field label="Group name" htmlFor="g-name">
        <TextInput id="g-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ski weekend" maxLength={LIMITS.groupName} autoComplete="off" autoFocus />
      </Field>

      <Field label="Settle up in" htmlFor="g-cur" hint="Expenses in other currencies get converted to this one.">
        <CurrencySelect id="g-cur" value={currency} onChange={setCurrency} />
      </Field>

      <Field label="Your name" htmlFor="g-me">
        <TextInput id="g-me" value={me} onChange={(e) => setMeName(e.target.value)} placeholder="Sam" maxLength={LIMITS.memberName} autoComplete="given-name" />
      </Field>

      <fieldset className="space-y-1.5">
        <legend className="label mb-1.5">Who else is in?</legend>
        <div className="space-y-2">
          {others.map((v, i) => (
            <div key={i} className="flex gap-2">
              <TextInput
                ref={i === others.length - 1 ? lastRef : undefined}
                value={v}
                aria-label={`Person ${i + 2}`}
                placeholder={["Maya", "Leo", "Nina", "Tom"][i] ?? "Name"}
                maxLength={LIMITS.memberName}
                autoComplete="off"
                onChange={(e) => setOthers((o) => o.map((x, j) => (j === i ? e.target.value : x)))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (i === others.length - 1 && v.trim()) addRow();
                  }
                }}
              />
              {others.length > 1 ? (
                <button
                  type="button"
                  aria-label={`Remove person ${i + 2}`}
                  className="tap w-12 shrink-0 rounded-2xl bg-raised text-dim hover:text-chalk"
                  onClick={() => setOthers((o) => o.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <button type="button" onClick={addRow} className="tap px-1 text-sm font-semibold text-violet hover:text-violet-hi">
          + Add another person
        </button>
      </fieldset>

      <ErrorText>{error}</ErrorText>

      <Button type="submit" variant="primary" disabled={busy} className="w-full !min-h-14 text-base">
        {busy ? "Creating…" : "Create group"}
      </Button>
      <p className="text-center text-sm text-dim">
        By creating a group you agree to the <a href="/terms" className="underline underline-offset-2">terms</a>. The{" "}
        <a href="/privacy" className="underline underline-offset-2">privacy policy</a> explains what we store.
      </p>
    </form>
  );
}
