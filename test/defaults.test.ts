import assert from "node:assert/strict";
import test from "node:test";

import type { ComposerDrafts, Model, ProjectSettings, Provider, ServerConfig, SettingsUpdate } from "virtual:t3";

import { defaultsOf, type Choice } from "../src/sidebar/defaults.ts";

const model = (slug: string, efforts: string[], isDefault = false): Model => ({
  slug,
  name: slug,
  isDefault,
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
});
const all = ["medium", "high", "xhigh", "ultrathink"];
const models = [model("big", all, true), model("small", ["medium", "high"]), model("old", all)];
const provider = (instanceId: string, driver: string, enabled = true): Provider => ({
  instanceId,
  driver,
  enabled,
  models,
});
const selection = (instanceId: string, slug: string, effort: string) => ({
  instanceId,
  model: slug,
  options: [{ id: "effort", value: effort }],
});

function setup({
  settings = {},
  remembered = {},
}: { settings?: ServerConfig["settings"]; remembered?: ComposerDrafts["stickyOptionsByModelByProvider"] } = {}) {
  let state: ComposerDrafts = { stickyOptionsByModelByProvider: remembered };
  const saved: SettingsUpdate[] = [];
  const config: ServerConfig = {
    providers: [
      provider("a", "claude"),
      provider("b", "claude"),
      provider("off", "claude", false),
      provider("codex", "codex"),
    ],
    settings: {
      providerModelPreferences: { a: { hiddenModels: ["old"] }, b: { hiddenModels: ["old"] } },
      ...settings,
    },
  };
  const read = (driver: string) =>
    defaultsOf({
      driver,
      configs: new Map([
        ["server", config],
        ["offline", null],
      ]),
      remembered: state.stickyOptionsByModelByProvider,
      remember: (change) => (state = change(state)),
      save: (update) => saved.push(update),
    });
  return { read, saved, remembered: () => state.stickyOptionsByModelByProvider };
}

const ids = (choices: Choice[] = []) => choices.map(({ id }) => id);
const on = (choices: Choice[] = []) => ids(choices.filter((choice) => choice.on));
const click = (choices: Choice[] = [], id: string) => choices.find((choice) => choice.id === id)?.pick();

test("an effort reaches every enabled account and every model that has it", () => {
  const { read, saved, remembered } = setup({
    remembered: {
      a: {
        big: [
          { id: "fast", value: true },
          { id: "effort", value: "high" },
        ],
      },
    },
  });
  assert.deepEqual(on(read("claude")?.efforts), []);
  click(read("claude")?.efforts, "xhigh");
  const xhigh = { id: "effort", value: "xhigh" };
  assert.deepEqual(remembered(), {
    a: { big: [{ id: "fast", value: true }, xhigh], old: [xhigh] },
    b: { big: [xhigh], old: [xhigh] },
  });
  assert.deepEqual(on(read("claude")?.efforts), ["xhigh"]);
  assert.deepEqual(saved, []);
});

test("T3's default follows, with the projects that shared it", () => {
  const { read, saved } = setup({
    settings: {
      defaultModelSelection: selection("a", "big", "high"),
      projectSettingsOverrides: {
        same: { defaultModelSelection: selection("a", "big", "high") },
        pinned: { defaultModelSelection: selection("a", "small", "medium") },
        none: {},
      },
    },
  });
  click(read("claude")?.efforts, "xhigh");
  click(read("claude")?.models, "small");
  const update = (defaultModelSelection: NonNullable<ProjectSettings["defaultModelSelection"]>) => ({
    environmentId: "server",
    input: { patch: { defaultModelSelection, projectSettingsOverrides: { same: { defaultModelSelection } } } },
  });
  assert.deepEqual(saved, [update(selection("a", "big", "xhigh")), update(selection("a", "small", "high"))]);
});

test("models show only for the provider behind the default account, without hidden ones", () => {
  const { read } = setup({ settings: { defaultModelSelection: selection("a", "big", "high") } });
  assert.deepEqual(ids(read("claude")?.models), ["big", "small"]);
  assert.deepEqual(on(read("claude")?.models), ["big"]);
  assert.deepEqual(ids(read("codex")?.models), []);
  assert.equal(read("claude")?.count, 2);
});

test("a keyword that T3 adds to the message is not an effort", () => {
  assert.deepEqual(ids(setup().read("claude")?.efforts), ["medium", "high", "xhigh"]);
});

test("a provider with every model hidden has no menu", () => {
  const hiddenModels = ["big", "small", "old"];
  const { read } = setup({
    settings: {
      defaultModelSelection: selection("a", "big", "high"),
      providerModelPreferences: { a: { hiddenModels }, b: { hiddenModels } },
    },
  });
  assert.equal(read("claude"), null);
});
