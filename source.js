const sidebarConfigSubscribe = (fn) => SIDEREG.subscribe(SIDEATOM, fn);
const sidebarConfigRead = () => SIDEREG.get(SIDEATOM);
const sidebarDirection = (s) => s.usageLimitsShowUsed;
function sidebarAccounts(driver, windows, read) {
  const found = new Map();
  for (const w of windows)
    for (const { account, window } of w.members ?? [
      { account: { key: driver }, window: w },
    ]) {
      const limit = read(window);
      if (!Number.isFinite(limit.value)) continue;
      if (!found.has(account.key))
        found.set(account.key, {
          key: account.key,
          name: account.displayName,
          accent: account.accentColor,
          limits: [],
          lines: new Map(),
        });
      const { limits, lines } = found.get(account.key);
      limits.push(limit);
      // "Weekly · Fable" pairs with "Session · Fable"; anything but session and weekly stands alone.
      const kind = /^(session|weekly)$/.test(window.kind) ? window.kind : "other";
      const scope =
        kind === "other"
          ? limit.label
          : limit.label
              .replace(/\b(session|weekly|\d+-(hour|day))\b/i, "")
              .replace(/^[\s·]+|[\s·]+$/g, "");
      if (!lines.has(scope)) lines.set(scope, { scope });
      lines.get(scope)[kind] = limit;
    }
  // A limit for some models only stays in the tooltip until it is used.
  return [...found.values()].map((account) => ({
    ...account,
    lines: [...account.lines.values()].filter(
      (line, i) =>
        i === 0 ||
        line.other ||
        [line.session, line.weekly].some((limit) => limit?.left < 100),
    ),
  }));
}
const sidebarEffort = (model) =>
  model?.capabilities?.optionDescriptors?.find(
    (option) => option.type === "select" && /effort$/i.test(option.id),
  );
const sidebarWithOption = (options, id, value) => [
  ...(options ?? []).filter((option) => option.id !== id),
  { id, value },
];
// The model and effort that new threads start with, shared by every account of one provider.
function sidebarDefaults(driver, configs, remembered, save) {
  const environments = [...configs].filter(([, config]) => config);
  const instances = environments.flatMap(([, config]) =>
    config.providers.filter((p) => p.driver === driver && p.enabled),
  );
  const ids = new Set(instances.map((p) => p.instanceId));
  const defaults = environments
    .map(([, config]) => config.settings.defaultModelSelection)
    .filter((selection) => ids.has(selection?.instanceId));
  const models = new Map();
  for (const [, config] of environments)
    for (const { instanceId, models: all } of config.providers) {
      if (!ids.has(instanceId)) continue;
      const hidden =
        config.settings.providerModelPreferences?.[instanceId]?.hiddenModels;
      for (const model of all)
        if (!hidden?.includes(model.slug)) models.set(model.slug, model);
    }
  const shown = [...models.values()];
  const main =
    models.get(defaults[0]?.model) ?? shown.find((m) => m.isDefault) ?? shown[0];
  const effort = sidebarEffort(main);
  if (!main || (!effort && !defaults.length)) return null;
  const picked = new Set(
    [
      ...defaults.map((selection) => selection.options),
      ...[...ids].map((id) => remembered[id]?.[main.slug]),
    ].map(
      (options) =>
        options?.find((option) => option.id === effort?.id)?.value ??
        effort?.currentValue ??
        effort?.options.find((option) => option.isDefault)?.id,
    ),
  );
  // T3's own default wins over what it remembers per account, so it has to change too.
  // Projects follow only if they had the same default.
  const saveDefault = (change) => {
    for (const [environmentId, { settings }] of environments) {
      const old = settings.defaultModelSelection;
      if (!ids.has(old?.instanceId)) continue;
      const defaultModelSelection = change(old);
      const projects = Object.entries(settings.projectSettingsOverrides ?? {})
        .filter(
          ([, project]) =>
            JSON.stringify(project.defaultModelSelection) === JSON.stringify(old),
        )
        .map(([id, project]) => [id, { ...project, defaultModelSelection }]);
      save({
        environmentId,
        input: {
          patch: {
            defaultModelSelection,
            ...(projects.length
              ? { projectSettingsOverrides: Object.fromEntries(projects) }
              : {}),
          },
        },
      });
    }
  };
  return {
    count: ids.size,
    // Only the provider behind T3's default account decides the model of a new thread.
    models: defaults.length
      ? shown.map(({ slug, name }) => ({
          id: slug,
          label: name,
          on: defaults.every((selection) => selection.model === slug),
          pick: () =>
            saveDefault(({ instanceId, options }) => ({
              instanceId,
              model: slug,
              options: remembered[instanceId]?.[slug] ?? options,
            })),
        }))
      : [],
    efforts: (effort?.options ?? [])
      .filter(({ id }) => !effort.promptInjectedValues?.includes(id))
      .map(({ id: value, label }) => ({
        id: value,
        label,
        on: picked.size === 1 && picked.has(value),
        pick: () => {
          Drafts.setState((state) => {
            const next = { ...state.stickyOptionsByModelByProvider };
            for (const { instanceId, models: all } of instances)
              for (const model of all) {
                const own = sidebarEffort(model);
                if (own?.options.some((option) => option.id === value))
                  next[instanceId] = {
                    ...next[instanceId],
                    [model.slug]: sidebarWithOption(
                      next[instanceId]?.[model.slug],
                      own.id,
                      value,
                    ),
                  };
              }
            return { stickyOptionsByModelByProvider: next };
          });
          saveDefault((selection) => ({
            ...selection,
            options: sidebarWithOption(selection.options, effort.id, value),
          }));
        },
      })),
  };
}
function useSidebarData() {
  const configs = Z.useSyncExternalStore(
    sidebarConfigSubscribe,
    sidebarConfigRead,
  );
  const used = Es(sidebarDirection);
  const remembered = Z.useSyncExternalStore(
    Drafts.subscribe,
    () => Drafts.getState().stickyOptionsByModelByProvider,
  );
  const save = useCommand(serverApi.updateSettings, "save model defaults");
  const [now, tick] = Z.useState(Date.now);
  const [Icon, setIcon] = Z.useState(null);
  Z.useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    import("ICONPATH")
      .then((mod) => setIcon(() => mod.ICONEXPORT))
      .catch(() => {});
    return () => clearInterval(timer);
  }, []);
  return Z.useMemo(() => {
    const entries = new Map();
    for (const [id, serverConfig] of configs)
      if (serverConfig)
        entries.set(id, { entry: { target: { label: "" } }, serverConfig });
    const accounts = Mo(entries);
    const pools = Tc(accounts, now);
    for (const { serverConfig } of entries.values()) {
      for (const src of serverConfig.usageLimitSources ?? [])
        for (const account of src.quotaAccounts ?? []) {
          const driver = serverConfig.providers.find(
            (p) => p.instanceId === account.providerInstanceId,
          )?.driver;
          if (!driver) continue;
          let group = pools.find((g) => g.driver === driver);
          if (!group) pools.push((group = { driver, windows: [] }));
          for (const w of account.windows)
            if (!group.windows.some((x) => x.id === w.id))
              group.windows.push(w);
        }
    }
    const order = accounts.map((a) => a.key);
    const groups = pools
      .map(({ driver, windows }) => ({
        driver,
        name:
          {
            antigravity: "Antigravity",
            codex: "Codex",
            claudeAgent: "Claude",
            opencode: "OpenCode",
            openCode: "OpenCode",
          }[driver] || driver,
        accounts: sidebarAccounts(driver, windows, (w) => ({
          label: w.label || w.kind,
          left: eu(w),
          value: As(eu(w), used),
          marker: Ir(w, now),
          reset: Date.parse(w.resetsAt),
        })).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)),
      }))
      .filter((g) => g.accounts.length)
      .map((group) => ({
        ...group,
        defaults: sidebarDefaults(group.driver, configs, remembered, save),
      }));
    return { groups, used, now, Icon };
  }, [configs, used, remembered, now, Icon]);
}
