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
function useSidebarData() {
  const configs = Z.useSyncExternalStore(
    sidebarConfigSubscribe,
    sidebarConfigRead,
  );
  const used = Es(sidebarDirection);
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
      .filter((g) => g.accounts.length);
    return { groups, used, now, Icon };
  }, [configs, used, now, Icon]);
}
