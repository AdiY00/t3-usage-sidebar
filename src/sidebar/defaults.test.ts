import type {
  ComposerDrafts,
  Model,
  OptionDescriptor,
  ProjectSettings,
  Provider,
  ServerConfig,
  SettingsUpdate,
} from "virtual:t3";
import { expect, test } from "vitest";

import { defaultsOf, type Choice } from "./defaults.ts";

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
const click = (choices: Choice[] | undefined, id: string) => choices?.find((choice) => choice.id === id)?.pick();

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
  expect(on(read("claude")?.efforts)).toStrictEqual([]);
  click(read("claude")?.efforts, "xhigh");
  const xhigh = { id: "effort", value: "xhigh" };
  expect(remembered()).toStrictEqual({
    a: { big: [{ id: "fast", value: true }, xhigh], old: [xhigh] },
    b: { big: [xhigh], old: [xhigh] },
  });
  expect(on(read("claude")?.efforts)).toStrictEqual(["xhigh"]);
  expect(saved).toStrictEqual([]);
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
  expect(saved).toStrictEqual([update(selection("a", "big", "xhigh")), update(selection("a", "small", "high"))]);
});

test("models show only for the provider behind the default account, without hidden ones", () => {
  const { read } = setup({ settings: { defaultModelSelection: selection("a", "big", "high") } });
  expect(ids(read("claude")?.models)).toStrictEqual(["big", "small"]);
  expect(on(read("claude")?.models)).toStrictEqual(["big"]);
  expect(ids(read("codex")?.models)).toStrictEqual([]);
  expect(read("claude")?.count).toBe(2);
});

test("each provider has its own name for the effort", () => {
  const level = (id: string, extra = {}) => ({
    id,
    type: "select",
    options: [{ id: "high", label: "High" }],
    ...extra,
  });
  const efforts = (...optionDescriptors: OptionDescriptor[]) => {
    const settings = {};
    const one = { ...provider("a", "other"), models: [{ slug: "m", name: "M", capabilities: { optionDescriptors } }] };
    const configs = new Map([["server", { providers: [one], settings }]]);
    return defaultsOf({ driver: "other", configs, remembered: {}, remember: () => {}, save: () => {} })?.efforts ?? [];
  };
  for (const id of ["effort", "reasoningEffort", "thought_level", "variant", "thinking"]) {
    expect(ids(efforts(level("contextWindow"), level(id)))).toStrictEqual(["high"]);
  }
  expect(ids(efforts(level("depth", { role: "reasoning" })))).toStrictEqual(["high"]);
  expect(efforts(level("contextWindow"), level("thinking", { type: "boolean", options: [] }))).toStrictEqual([]);
});

test("a keyword that T3 adds to the message is not an effort", () => {
  expect(ids(setup().read("claude")?.efforts)).toStrictEqual(["medium", "high", "xhigh"]);
});

test("a provider with every model hidden has no menu", () => {
  const hiddenModels = ["big", "small", "old"];
  const { read } = setup({
    settings: {
      defaultModelSelection: selection("a", "big", "high"),
      providerModelPreferences: { a: { hiddenModels }, b: { hiddenModels } },
    },
  });
  expect(read("claude")).toBe(null);
});
