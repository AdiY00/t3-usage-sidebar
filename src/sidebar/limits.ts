import type { LimitAccount, ProvidersRefresh, ServerConfigs, UsageWindow } from "virtual:t3";

export interface Limit {
  label: string;
  /** Percent left, whichever way T3 shows it. */
  left: number;
  /** Percent of the time until the reset that is left. An even pace has `left` at the same number. */
  pace: number | null;
  /** When it resets, or NaN if T3 doesn't know. */
  reset: number;
}

/** One row of bars: a session and a weekly limit, or one limit of another kind. */
export interface Line {
  scope: string;
  session?: Limit;
  weekly?: Limit;
  other?: Limit;
}

export interface Account {
  key: string;
  name: string | null;
  color: string | undefined;
  /** When T3 last read its limits. A failed reading doesn't change it. */
  checked: number;
  limits: Limit[];
  lines: Line[];
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** Rounds the same way as T3's own usage page. */
export function limitOf(window: UsageWindow, now: number): Limit {
  const reset = Date.parse(window.resetsAt ?? "");
  const length = (window.windowDurationMins ?? 0) * 60_000;
  return {
    label: window.label || window.kind,
    left: Math.round(100 - clamp(window.usedPercent)),
    pace: length > 0 && Number.isFinite(reset) ? Math.round(clamp((100 * (reset - now)) / length)) : null,
    reset,
  };
}

/** Sorts one provider's limits into rows per account. */
export function accountsOf(
  windows: { account: Pick<LimitAccount, "key" | "displayName" | "accentColor" | "limits">; window: UsageWindow }[],
  now: number,
): Account[] {
  const accounts = new Map<string, Account>();
  for (const { account, window } of windows) {
    const limit = limitOf(window, now);
    if (Number.isNaN(limit.left)) continue;
    let found = accounts.get(account.key);
    if (!found) {
      found = {
        key: account.key,
        name: account.displayName,
        color: account.accentColor,
        checked: Date.parse(account.limits.checkedAt),
        limits: [],
        lines: [],
      };
      accounts.set(account.key, found);
    }
    found.limits.push(limit);
    // "Weekly · Fable" belongs next to "Session · Fable". Anything but session and weekly stands alone.
    const kind = window.kind === "session" || window.kind === "weekly" ? window.kind : "other";
    const scope =
      kind === "other"
        ? limit.label
        : limit.label
            .replace(/\b(session|weekly|\d+-(hour|day))\b/i, "")
            .split("·")
            .map((part) => part.trim())
            .filter(Boolean)
            .join(" · ");
    let line = found.lines.find((candidate) => candidate.scope === scope);
    if (!line) found.lines.push((line = { scope }));
    line[kind] = limit;
  }
  // A limit for only some models stays in the tooltip until it is used.
  const inUse = ({ other, session, weekly }: Line) =>
    other !== undefined || [session, weekly].some((limit) => limit !== undefined && limit.left < 100);
  return [...accounts.values()].map((account) => ({
    ...account,
    lines: account.lines.filter((line, index) => index === 0 || inUse(line)),
  }));
}

/** The time from `now` until `time`, such as "3d 4h", or "" if it is unknown or over. */
export function countdown(time: number, now: number) {
  if (!(time > now)) return "";
  const minutes = Math.ceil((time - now) / 60_000);
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** How long ago T3 read a limit. */
export const age = (checked: number, now: number) =>
  now - checked < 60_000 ? "just now" : `${countdown(now, checked)} ago`;

/** Asks every connected T3 server to read the limits of all accounts again. */
export const readAgain = (configs: ServerConfigs, refreshProviders: (refresh: ProvidersRefresh) => Promise<unknown>) =>
  Promise.all(
    [...configs].flatMap(([environmentId, config]) =>
      config ? [refreshProviders({ environmentId, input: { limitsOnly: true, fresh: true } })] : [],
    ),
  );

/** The time until the limit is empty at its average speed so far, or "" if it lasts until the reset. */
export function runsOut({ left, pace, reset }: Limit, now: number) {
  if (pace === null || pace >= 100 || left >= pace - 5 || !(reset > now)) return "";
  const elapsed = ((reset - now) * (100 - pace)) / pace;
  return countdown(now + (elapsed * left) / (100 - left), now);
}
