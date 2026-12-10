"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SubBar } from "@/components/group/bar";
import { useGroup } from "@/components/group/provider";
import { useToast } from "@/components/toast";
import { Button, ErrorText, Field, TextInput } from "@/components/ui";
import { api } from "@/lib/client-api";
import { forgetGroup, moveGroup } from "@/lib/local";
import { formatMoney } from "@/lib/money";
import type { MemberDTO } from "@/lib/types";
import { LIMITS } from "@/lib/validation";

export default function PeoplePage() {
  const { token, state, me, refresh } = useGroup();
  const toast = useToast();
  const base = state.group.baseCurrency;
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const router = useRouter();
  const [confirmName, setConfirmName] = useState("");
  const [dangerError, setDangerError] = useState("");

  async function resetGroupLink() {
    if (!window.confirm("Make a new link for this group? The current link will stop working for everyone, so you'll need to share the new one.")) return;
    setBusy(true);
    setDangerError("");
    try {
      const res = await api<{ token: string }>(`/api/g/${token}/link`, { body: { actorId: me.id } });
      moveGroup(token, res.token, state.group.name);
      toast("New link ready. Share it with the group");
      router.replace(`/g/${res.token}`);
    } catch (err) {
      setDangerError((err as Error).message);
      setBusy(false);
    }
  }

  async function removeGroup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setDangerError("");
    try {
      await api(`/api/g/${token}`, { method: "DELETE", body: { confirmName } });
      forgetGroup(token);
      toast("Group deleted");
      router.replace("/");
    } catch (err) {
      setDangerError((err as Error).message);
      setBusy(false);
    }
  }

  const active = state.members.filter((m) => !m.archived);
  const archived = state.members.filter((m) => m.archived);

  async function patch(m: MemberDTO, body: { name?: string; archived?: boolean }, done: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/g/${token}/members/${m.id}`, { method: "PATCH", body: { ...body, actorId: me.id } });
      await refresh();
      setEditing(null);
      toast(done);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/g/${token}/members`, { body: { name: newName, actorId: me.id } });
      await refresh();
      toast(`Added ${newName.trim()}`);
      setNewName("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SubBar title="People" />
      <main className="mx-auto max-w-xl animate-rise px-4 pb-20 pt-6">
        <ul className="border-t border-edge">
          {active.map((m) => {
            const bal = state.balances[m.id] ?? 0;
            return (
              <li key={m.id} className="border-b border-line py-3">
                {editing === m.id ? (
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void patch(m, { name: draft }, "Renamed"); }}>
                    <TextInput value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={LIMITS.memberName} autoFocus aria-label={`New name for ${m.name}`} />
                    <Button type="submit" disabled={busy}>Save</Button>
                    <Button variant="quiet" onClick={() => setEditing(null)}>Cancel</Button>
                  </form>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{m.name}{m.id === me.id ? <span className="ml-2 text-sm font-normal text-dim">you</span> : null}</p>
                      <p className={`num text-sm ${bal > 0 ? "text-lime" : bal < 0 ? "text-violet" : "text-dim"}`}>
                        {bal > 0 ? `is owed ${formatMoney(bal, base)}` : bal < 0 ? `owes ${formatMoney(-bal, base)}` : "square"}
                      </p>
                    </div>
                    <button type="button" className="tap px-2 text-sm font-semibold text-mist hover:text-chalk" onClick={() => { setEditing(m.id); setDraft(m.name); }}>
                      Rename
                    </button>
                    {m.id !== me.id ? (
                      <button
                        type="button"
                        disabled={busy || bal !== 0}
                        title={bal !== 0 ? "Settle their balance first" : undefined}
                        className="tap px-2 text-sm font-semibold text-coral hover:underline disabled:cursor-not-allowed disabled:text-dim disabled:no-underline"
                        onClick={() => patch(m, { archived: true }, `Removed ${m.name}`)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-mist">People can only be removed once they&rsquo;re square. Their past expenses stay in the history.</p>

        <form onSubmit={add} className="mt-8 space-y-2">
          <label htmlFor="new-person" className="label block">Add someone</label>
          <div className="flex gap-2">
            <TextInput id="new-person" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={LIMITS.memberName} placeholder="Name" />
            <Button type="submit" disabled={busy || !newName.trim()}>Add</Button>
          </div>
        </form>
        <div className="mt-4"><ErrorText>{error}</ErrorText></div>

        {archived.length > 0 ? (
          <section className="mt-12">
            <h2 className="label">Removed</h2>
            <ul className="mt-2 border-t border-line">
              {archived.map((m) => (
                <li key={m.id} className="flex items-center justify-between border-b border-line py-3">
                  <span className="text-mist">{m.name}</span>
                  <button type="button" disabled={busy} className="tap px-2 text-sm font-semibold text-violet hover:underline" onClick={() => patch(m, { archived: false }, `${m.name} is back`)}>
                    Bring back
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-16 border-t border-line pt-8" aria-labelledby="group-danger">
          <h2 id="group-danger" className="label">Group link and data</h2>
          <p className="mt-2 text-sm text-mist">
            Anyone with the link can open and edit this group. If it reached someone it shouldn&rsquo;t have, make a new one.
          </p>
          <Button variant="outline" className="mt-4" disabled={busy} onClick={resetGroupLink}>
            Make a new link
          </Button>

          <form onSubmit={removeGroup} className="mt-10 space-y-3">
            <Field label="Delete this group" htmlFor="confirm-delete" hint={<>Deletes every expense and person for everyone. This can&rsquo;t be undone. Type <strong>{state.group.name}</strong> to confirm.</>}>
              <TextInput id="confirm-delete" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoComplete="off" />
            </Field>
            <Button
              type="submit"
              variant="danger"
              disabled={busy || confirmName.trim().toLocaleLowerCase() !== state.group.name.trim().toLocaleLowerCase()}
            >
              Delete group
            </Button>
          </form>
          <div className="mt-4"><ErrorText>{dangerError}</ErrorText></div>
        </section>
      </main>
    </>
  );
}
