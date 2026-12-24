const sidebarConfigSubscribe = (fn) => SIDEREG.subscribe(SIDEATOM, fn);
const sidebarConfigRead = () => SIDEREG.get(SIDEATOM);
const sidebarDirection = (s) => s.usageLimitsShowUsed;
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
        rows: windows
          .map((w) => {
            const parts = (w.members?.map((m) => m.window) ?? [w]).map(
              (part) => ({
                value: As(eu(part), used),
                marker: Ir(part, now),
                reset: Date.parse(part.resetsAt),
              }),
            );
            return {
              label: w.label || w.kind,
              value: As(w.remainingPercent ?? eu(w), used),
              parts,
            };
          })
          .filter((r) => Number.isFinite(r.value)),
      }))
      .filter((g) => g.rows.length);
    return { groups, pools, accounts, used, now, Icon };
  }, [configs, used, now, Icon]);
}
