import type { ComposerDrafts, Model, ModelOption, ModelSelection, ServerConfigs, SettingsUpdate } from "virtual:t3";

export interface Choice {
  id: string;
  label: string;
  on: boolean;
  pick: () => void;
}

export interface Defaults {
  count: number;
  models: Choice[];
  efforts: Choice[];
}

interface Source {
  driver: string;
  configs: ServerConfigs;
  /** The options that T3 remembers per account and model, and how to change them. */
  remembered: ComposerDrafts["stickyOptionsByModelByProvider"];
  remember: (change: (state: ComposerDrafts) => ComposerDrafts) => void;
  /** Changes the settings of one T3 server. */
  save: (update: SettingsUpdate) => unknown;
}

/** T3's own names for it, which depend on the provider (REASONING_EFFORT_OPTION_IDS in T3's source). */
const effortIds = [
  "reasoningEffort",
  "effort",
  "reasoning",
  "variant",
  "reasoning_effort",
  "thinking_level",
  "thought_level",
  "thinking",
];

const effortOf = (model: Model) =>
  model.capabilities?.optionDescriptors?.find(
    ({ id, type, role }) => type === "select" && (role === "reasoning" || effortIds.includes(id)),
  );

const withOption = (id: string, value: string, options: ModelOption[] = []) => [
  ...options.filter((option) => option.id !== id),
  { id, value },
];

/** The model and effort that new threads start with, shared by every account of one provider. */
export function defaultsOf({ driver, configs, remembered, remember, save }: Source): Defaults | null {
  const servers = [...configs].flatMap(([environmentId, config]) => (config ? [{ environmentId, ...config }] : []));
  const accounts = servers.flatMap(({ providers, settings }) =>
    providers
      .filter((provider) => provider.driver === driver && provider.enabled)
      .map((provider) => ({
        ...provider,
        hidden: settings.providerModelPreferences?.[provider.instanceId]?.hiddenModels,
      })),
  );
  const ids = new Set(accounts.map(({ instanceId }) => instanceId));
  const selections = servers.flatMap(({ settings: { defaultModelSelection: selection } }) =>
    selection && ids.has(selection.instanceId) ? [selection] : [],
  );
  const models = new Map(
    accounts.flatMap(({ models, hidden }) =>
      models.filter(({ slug }) => !hidden?.includes(slug)).map((model) => [model.slug, model]),
    ),
  );
  const shown = [...models.values()];
  const main = models.get(selections[0]?.model ?? "") ?? shown.find(({ isDefault }) => isDefault) ?? shown[0];
  const effort = main && effortOf(main);
  if (!main || (!effort && selections.length === 0)) return null;

  const current = new Set(
    [...selections.map(({ options }) => options), ...[...ids].map((id) => remembered[id]?.[main.slug])].map(
      (options) =>
        options?.find(({ id }) => id === effort?.id)?.value ??
        effort?.currentValue ??
        effort?.options.find(({ isDefault }) => isDefault)?.id,
    ),
  );

  // T3's own default wins over what it remembers per account, so it has to change too.
  // Projects follow only if they had the same default.
  const saveDefault = (change: (selection: ModelSelection) => ModelSelection) => {
    for (const { environmentId, settings } of servers) {
      const old = settings.defaultModelSelection;
      if (!old || !ids.has(old.instanceId)) continue;
      const defaultModelSelection = change(old);
      const projects = Object.entries(settings.projectSettingsOverrides ?? {})
        .filter(([, project]) => JSON.stringify(project.defaultModelSelection) === JSON.stringify(old))
        .map(([id, project]) => [id, { ...project, defaultModelSelection }] as const);
      const patch = projects.length > 0 ? { projectSettingsOverrides: Object.fromEntries(projects) } : {};
      save({ environmentId, input: { patch: { defaultModelSelection, ...patch } } });
    }
  };

  /** Remembers the effort for every account and model that has it. */
  const rememberEffort = (value: string) =>
    remember(({ stickyOptionsByModelByProvider }) => {
      const next = { ...stickyOptionsByModelByProvider };
      for (const { instanceId, models } of accounts) {
        for (const model of models) {
          const own = effortOf(model);
          if (!own?.options.some(({ id }) => id === value)) continue;
          const options = next[instanceId]?.[model.slug];
          next[instanceId] = { ...next[instanceId], [model.slug]: withOption(own.id, value, options) };
        }
      }
      return { stickyOptionsByModelByProvider: next };
    });

  return {
    count: ids.size,
    // Only the provider behind T3's default account decides the model of a new thread.
    models: (selections.length > 0 ? shown : []).map(({ slug, name }) => ({
      id: slug,
      label: name,
      on: selections.every(({ model }) => model === slug),
      pick: () =>
        saveDefault(({ instanceId, options }) => {
          const next = remembered[instanceId]?.[slug] ?? options;
          return { instanceId, model: slug, ...(next && { options: next }) };
        }),
    })),
    // A value such as "ultrathink" is a keyword that T3 adds to the message, not an effort.
    efforts: (effort?.options ?? [])
      .filter(({ id }) => !effort?.promptInjectedValues?.includes(id))
      .map(({ id, label }) => ({
        id,
        label,
        on: current.size === 1 && current.has(id),
        pick: () => {
          rememberEffort(id);
          saveDefault((selection) => ({
            ...selection,
            options: withOption(effort?.id ?? "", id, selection.options),
          }));
        },
      })),
  };
}
