"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiFailure } from "@/lib/client-api";
import { forgetGroup, getMe, readCache, rememberGroup, setMe as storeMe, writeCache } from "@/lib/local";
import type { GroupState, MemberDTO } from "@/lib/types";
import { JoinScreen } from "./join";
import { GroupMissing, GroupLoading } from "./states";

type Ctx = {
  token: string;
  state: GroupState;
  me: MemberDTO;
  offline: boolean;
  nameOf: (id: string) => string;
  member: (id: string) => MemberDTO | undefined;
  active: MemberDTO[];
  refresh: () => Promise<void>;
  switchPerson: () => void;
};

const GroupCtx = createContext<Ctx | null>(null);

// Latest request per group wins, so a slow response can't overwrite a newer one.
const generation = new Map<string, number>();

export function useGroup(): Ctx {
  const ctx = useContext(GroupCtx);
  if (!ctx) throw new Error("useGroup outside GroupProvider");
  return ctx;
}

export function GroupProvider({ token, children }: { token: string; children: ReactNode }) {
  const [state, setState] = useState<GroupState | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    const gen = (generation.get(token) ?? 0) + 1;
    generation.set(token, gen);
    try {
      const next = await api<GroupState>(`/api/g/${token}`);
      if (generation.get(token) !== gen) return;
      setState(next);
      setOffline(false);
      writeCache(token, next);
      rememberGroup(token, next.group.name);
    } catch (err) {
      if (generation.get(token) !== gen) return;
      if (err instanceof ApiFailure && err.status === 404) {
        forgetGroup(token);
        setMissing(true);
      } else {
        setOffline(true);
      }
    } finally {
      setReady(true);
    }
  }, [token]);

  useEffect(() => {
    const boot = async () => {
      const cached = readCache<GroupState>(token);
      if (cached?.group && Array.isArray(cached.members)) setState(cached);
      setMeId(getMe(token));
      await refresh();
    };
    void boot();

    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 20_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
      generation.set(token, (generation.get(token) ?? 0) + 1);
    };
  }, [token, refresh]);

  const pickMe = useCallback((id: string | null) => {
    storeMe(token, id);
    setMeId(id);
  }, [token]);

  const value = useMemo<Ctx | null>(() => {
    if (!state) return null;
    const byId = new Map(state.members.map((m) => [m.id, m]));
    const me = meId ? byId.get(meId) : undefined;
    if (!me || me.archived) return null;
    return {
      token,
      state,
      me,
      offline,
      nameOf: (id) => byId.get(id)?.name ?? "Someone",
      member: (id) => byId.get(id),
      active: state.members.filter((m) => !m.archived),
      refresh,
      switchPerson: () => pickMe(null),
    };
  }, [state, meId, offline, token, refresh, pickMe]);

  if (missing) return <GroupMissing />;
  if (!state) return ready && offline ? <GroupMissing offline /> : <GroupLoading />;
  if (!value) return <JoinScreen token={token} state={state} onPick={pickMe} onAdded={refresh} />;
  return <GroupCtx.Provider value={value}>{children}</GroupCtx.Provider>;
}
