import assert from "node:assert/strict";
import test from "node:test";

import type { UsageWindow } from "virtual:t3";

import { accountsOf, countdown, limitOf, runsOut } from "../src/sidebar/limits.ts";

const now = Date.parse("2026-01-01T00:00:00Z");
const minutes = (count: number) => now + count * 60_000;
const window = (kind: UsageWindow["kind"], label: string, usedPercent: number, extra = {}): UsageWindow => ({
  id: label,
  kind,
  label,
  usedPercent,
  ...extra,
});
const rows = (...windows: UsageWindow[]) =>
  accountsOf(
    windows.map((window) => ({ account: { key: "a", displayName: "A" }, window })),
    now,
  ).flatMap(({ lines }) =>
    lines.map(({ scope, session, weekly, other }) => [scope, session?.left, weekly?.left, other?.left]),
  );

test("a limit for some models gets its own row once it is used", () => {
  const plan = [window("session", "Session", 10), window("weekly", "Weekly", 20)];
  assert.deepEqual(rows(...plan, window("weekly", "Weekly · Fable", 0)), [["", 90, 80, undefined]]);
  assert.deepEqual(rows(...plan, window("weekly", "Weekly · Fable", 5)), [
    ["", 90, 80, undefined],
    ["Fable", undefined, 95, undefined],
  ]);
});

test("a limit that is neither a session nor a week stands alone", () => {
  assert.deepEqual(rows(window("monthly", "Monthly spend", 40)), [["Monthly spend", undefined, undefined, 60]]);
});

test("a limit without a number is left out", () => {
  assert.deepEqual(rows(window("session", "Session", Number.NaN)), []);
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
  assert.equal(limit(75).pace, 25);
  assert.equal(limit(400).pace, 100);
  assert.equal(limit(-10).pace, 0);
  assert.equal(limitOf(window("session", "5-hour", 50), now).pace, null);
});

test("countdowns", () => {
  assert.deepEqual(
    [0.5, 59, 60, 1439, 1440, 4565].map((count) => countdown(minutes(count), now)),
    ["1m", "59m", "1h 0m", "23h 59m", "1d 0h", "3d 4h"],
  );
  assert.deepEqual(
    [minutes(0), minutes(-5), Number.NaN].map((time) => countdown(time, now)),
    ["", "", ""],
  );
});

test("a limit runs out early only if it is used faster than time passes", () => {
  // Half the time is over and 80% is used, so the last 20% takes a quarter of the time so far.
  const limit = { label: "Session", left: 20, pace: 50, reset: minutes(120) };
  assert.equal(runsOut(limit, now), "30m");
  assert.equal(runsOut({ ...limit, left: 46 }, now), "");
  assert.equal(runsOut({ ...limit, pace: null }, now), "");
  assert.equal(runsOut({ ...limit, reset: Number.NaN }, now), "");
});
