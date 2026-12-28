import type { ServerConfig, UsageWindow } from "virtual:t3";
import { expect, test, vi } from "vitest";

import { accountsOf, age, countdown, limitOf, readAgain, resetText, rowsOf, runsOut } from "./limits.ts";

const now = Date.parse("2026-01-01T00:00:00Z");
const minutes = (count: number) => now + count * 60_000;
const window = (kind: UsageWindow["kind"], label: string, usedPercent: number, extra = {}): UsageWindow => ({
  id: label,
  kind,
  label,
  usedPercent,
  ...extra,
});
const accountOf = (...windows: UsageWindow[]) =>
  accountsOf(
    windows.map((window) => ({ account: { key: "a", displayName: "A", limits: { checkedAt: "" } }, window })),
    now,
  );
const rows = (...windows: UsageWindow[]) =>
  accountOf(...windows).flatMap(({ lines }) =>
    lines.map(({ scope, session, weekly, other }) => [scope, session?.left, weekly?.left, other?.left]),
  );

test("a limit for some models gets its own row once it is used", () => {
  const plan = [window("session", "Session", 10), window("weekly", "Weekly", 20)];
  expect(rows(...plan, window("weekly", "Weekly · Fable", 0))).toStrictEqual([["", 90, 80, undefined]]);
  expect(rows(...plan, window("weekly", "Weekly · Fable", 5))).toStrictEqual([
    ["", 90, 80, undefined],
    ["Fable", undefined, 95, undefined],
  ]);
});

test("a limit that is neither a session nor a week stands alone", () => {
  expect(rows(window("monthly", "Monthly spend", 40))).toStrictEqual([["Monthly spend", undefined, undefined, 60]]);
});

test("a name that is too long for its row goes above the rows", () => {
  const names = (...windows: UsageWindow[]) =>
    accountOf(...windows).flatMap(({ lines }) =>
      lines.map(rowsOf).map(({ heading, rows }) => [heading, ...rows.map(({ name }) => name)]),
    );
  const group = "Claude and GPT";
  const gemini = [window("session", "Session", 22), window("weekly", "Weekly", 70)];
  expect(
    names(...gemini, window("session", `${group} session`, 0), window("weekly", `${group} weekly`, 100)),
  ).toStrictEqual([
    ["", "Session", "Weekly"],
    [group, "Session", "Weekly"],
  ]);
  expect(names(window("weekly", "Weekly · Fable", 5))).toStrictEqual([["", "Fable"]]);
  const go = [window("session", "Go session", 5), window("weekly", "Go weekly", 5), window("monthly", "Go monthly", 5)];
  expect(names(...go)).toStrictEqual([
    ["", "Go session", "Go weekly"],
    ["", "Go monthly"],
  ]);
});

test("a limit without a number is left out", () => {
  expect(rows(window("session", "Session", Number.NaN))).toStrictEqual([]);
});

test("the pace is the share of time left", () => {
  const limit = (resetsIn: number) =>
    limitOf(
      window("session", "5-hour", 50, {
        resetsAt: new Date(minutes(resetsIn)).toISOString(),
        windowDurationMins: 300,
      }),
      now,
    );
  expect(limit(75).pace).toBe(25);
  expect(limit(400).pace).toBe(100);
  expect(limit(-10).pace).toBe(0);
  expect(limitOf(window("session", "5-hour", 50), now).pace).toBe(null);
});

test("countdowns", () => {
  expect([0.5, 59, 60, 1439, 1440, 4565].map((count) => countdown(minutes(count), now))).toStrictEqual([
    "1m",
    "59m",
    "1h 0m",
    "23h 59m",
    "1d 0h",
    "3d 4h",
  ]);
  expect([minutes(0), minutes(-5), Number.NaN].map((time) => countdown(time, now))).toStrictEqual(["", "", ""]);
});

test("a limit without a countdown says why", () => {
  const text = (usedPercent: number, extra: Partial<UsageWindow>) =>
    resetText(limitOf(window("session", "Session", usedPercent, extra), now), now);
  const at = (count: number) => ({ resetsAt: new Date(minutes(count)).toISOString(), windowDurationMins: 300 });
  expect(text(10, at(89))).toBe("1h 29m");
  expect(text(0, at(89))).toBe("1h 29m");
  // Claude and Antigravity send no reset for a session that hasn't started.
  expect(text(0, { windowDurationMins: 300 })).toBe("idle");
  // T3 read this one before it reset.
  expect(text(10, at(-5))).toBe("reset");
  // A spending limit has no time at all, and a used limit isn't idle.
  expect(text(0, {})).toBe("");
  expect(text(100, { windowDurationMins: 300 })).toBe("");
});

test("a limit runs out early only if it is used faster than time passes", () => {
  // Half the time is over and 80% is used, so the last 20% takes a quarter of the time so far.
  const limit = { label: "Session", left: 20, pace: 50, reset: minutes(120), idle: false };
  expect(runsOut(limit, now)).toBe("30m");
  expect(runsOut({ ...limit, left: 46 }, now)).toBe("");
  expect(runsOut({ ...limit, pace: null }, now)).toBe("");
  expect(runsOut({ ...limit, reset: Number.NaN }, now)).toBe("");
});

test("the age of a reading", () => {
  expect(age(minutes(-0.9), now)).toBe("just now");
  // The clock of another computer can be ahead.
  expect(age(minutes(3), now)).toBe("just now");
  expect(age(minutes(-4), now)).toBe("4m ago");
  expect(age(minutes(-26 * 60), now)).toBe("1d 2h ago");
});

test("a refresh asks each connected server for new readings, not for the ones it keeps", async () => {
  const config: ServerConfig = { providers: [], settings: {} };
  const configs = new Map([
    ["here", config],
    ["offline", null],
    ["there", config],
  ]);
  const refreshProviders = vi.fn<Parameters<typeof readAgain>[1]>().mockResolvedValue(undefined);
  await readAgain(configs, refreshProviders);
  const input = { limitsOnly: true, fresh: true };
  expect(refreshProviders.mock.calls).toStrictEqual([
    [{ environmentId: "here", input }],
    [{ environmentId: "there", input }],
  ]);
});
