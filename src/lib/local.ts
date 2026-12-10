// Everything here lives only in this browser. Nothing is sent anywhere.

export type RecentGroup = { token: string; name: string; seen: number };

const KEY_RECENT = "pola:recent";
const meKey = (token: string) => `pola:me:${token}`;
const cacheKey = (token: string) => `pola:cache:${token}`;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode). The app still works, it just forgets.
  }
}

export const getMe = (token: string) => read<string>(meKey(token));
export const setMe = (token: string, memberId: string | null) => write(meKey(token), memberId);

export const readCache = <T,>(token: string) => read<T>(cacheKey(token));
export const writeCache = (token: string, state: unknown) => write(cacheKey(token), state);

export function recentGroups(): RecentGroup[] {
  const list = read<RecentGroup[]>(KEY_RECENT);
  return Array.isArray(list) ? list.filter((g) => typeof g?.token === "string").sort((a, b) => b.seen - a.seen) : [];
}

export function rememberGroup(token: string, name: string) {
  const rest = recentGroups().filter((g) => g.token !== token);
  write(KEY_RECENT, [{ token, name, seen: Date.now() }, ...rest].slice(0, 20));
}

export function forgetGroup(token: string) {
  write(KEY_RECENT, recentGroups().filter((g) => g.token !== token));
  setMe(token, null);
  writeCache(token, null);
}

/** Moves everything stored for a group to its new link after a reset. */
export function moveGroup(from: string, to: string, name: string) {
  const me = getMe(from);
  const cache = readCache(from);
  forgetGroup(from);
  if (me) setMe(to, me);
  if (cache) writeCache(to, cache);
  rememberGroup(to, name);
}
