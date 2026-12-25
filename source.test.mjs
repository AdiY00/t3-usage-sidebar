import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("source.js", import.meta.url), "utf8");
const model = (slug, efforts, extra) => ({
  slug,
  name: slug,
  capabilities: {
    optionDescriptors: [
      {
        id: "effort",
        type: "select",
        options: efforts.map((id) => ({ id, label: id, isDefault: id === "medium" })),
        promptInjectedValues: ["ultrathink"],
      },
    ],
  },
  ...extra,
});
const all = ["medium", "high", "xhigh", "ultrathink"];
const big = model("big", all, { isDefault: true });
const small = model("small", ["medium", "high"]);
const old = model("old", all);
const provider = (instanceId, driver = "claude", extra) => ({
  instanceId,
  driver,
  enabled: true,
  models: [big, small, old],
  ...extra,
});
const pick = (instanceId, slug, effort) => ({
  instanceId,
  model: slug,
  options: [{ id: "effort", value: effort }],
});

function setup({ settings, remembered = {} } = {}) {
  let state = { stickyOptionsByModelByProvider: remembered };
  const Drafts = { setState: (change) => (state = { ...state, ...change(state) }) };
  const defaults = new Function("Drafts", `${source}; return sidebarDefaults;`)(Drafts);
  const saved = [];
  const config = {
    providers: [
      provider("a"),
      provider("b"),
      provider("off", "claude", { enabled: false }),
      provider("codex", "codex"),
    ],
    settings: { providerModelPreferences: { a: { hiddenModels: ["old"] }, b: { hiddenModels: ["old"] } }, ...settings },
  };
  const read = (driver) =>
    defaults(
      driver,
      new Map([["env", config], ["offline", null]]),
      state.stickyOptionsByModelByProvider,
      (input) => saved.push(input),
    );
  return { read, saved, state: () => state.stickyOptionsByModelByProvider };
}
const click = (list, id) => list.find((choice) => choice.id === id).pick();
const on = (list) => list.filter((choice) => choice.on).map((choice) => choice.id);

test("an effort reaches every enabled account and every model that has it", () => {
  const { read, saved, state } = setup({
    remembered: { a: { big: [{ id: "fast", value: true }, { id: "effort", value: "high" }] } },
  });
  assert.deepEqual(on(read("claude").efforts), []);
  click(read("claude").efforts, "xhigh");
  assert.deepEqual(state(), {
    a: {
      big: [{ id: "fast", value: true }, { id: "effort", value: "xhigh" }],
      old: [{ id: "effort", value: "xhigh" }],
    },
    b: {
      big: [{ id: "effort", value: "xhigh" }],
      old: [{ id: "effort", value: "xhigh" }],
    },
  });
  assert.deepEqual(on(read("claude").efforts), ["xhigh"]);
  assert.deepEqual(saved, []);
});

test("T3's default follows, with the projects that shared it", () => {
  const { read, saved } = setup({
    settings: {
      defaultModelSelection: pick("a", "big", "high"),
      projectSettingsOverrides: {
        same: { defaultModelSelection: pick("a", "big", "high"), other: 1 },
        pinned: { defaultModelSelection: pick("a", "small", "medium") },
        none: { other: 1 },
      },
    },
  });
  click(read("claude").efforts, "xhigh");
  click(read("claude").models, "small");
  const patch = (selection) => ({
    environmentId: "env",
    input: {
      patch: {
        defaultModelSelection: selection,
        projectSettingsOverrides: { same: { defaultModelSelection: selection, other: 1 } },
      },
    },
  });
  assert.deepEqual(saved, [patch(pick("a", "big", "xhigh")), patch(pick("a", "small", "high"))]);
});

test("models show only for the provider behind the default account, without hidden ones", () => {
  const { read } = setup({ settings: { defaultModelSelection: pick("a", "big", "high") } });
  assert.deepEqual(read("claude").models.map((choice) => choice.id), ["big", "small"]);
  assert.deepEqual(on(read("claude").models), ["big"]);
  assert.deepEqual(read("codex").models, []);
  assert.equal(read("claude").count, 2);
});

test("a keyword that T3 adds to the message is not an effort", () => {
  assert.deepEqual(setup().read("claude").efforts.map((choice) => choice.id), ["medium", "high", "xhigh"]);
});

test("a provider with every model hidden has no menu", () => {
  const hiddenModels = ["big", "small", "old"];
  const { read } = setup({
    settings: {
      defaultModelSelection: pick("a", "big", "high"),
      providerModelPreferences: { a: { hiddenModels }, b: { hiddenModels } },
    },
  });
  assert.equal(read("claude"), null);
});
