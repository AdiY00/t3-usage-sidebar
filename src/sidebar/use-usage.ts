import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  collectLimitAccounts,
  collectLimitPools,
  registry,
  serverConfigsAtom,
  serverEnvironment,
  useAtomCommand,
  useClientSettings,
  useComposerDraftStore,
  type ServerConfigs,
} from "virtual:t3";

import { defaultsOf } from "./defaults.ts";
import { accountsOf } from "./limits.ts";

const names: Record<string, string> = {
  antigravity: "Antigravity",
  claudeAgent: "Claude",
  codex: "Codex",
  opencode: "OpenCode",
  openCode: "OpenCode",
};

const subscribe = (listener: () => void) => registry.subscribe(serverConfigsAtom, listener);
const readConfigs = () => registry.get(serverConfigsAtom);

/** Everything the sidebar shows, from the data T3 already has. */
export function useUsage() {
  const configs = useSyncExternalStore(subscribe, readConfigs);
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const remembered = useComposerDraftStore((state) => state.stickyOptionsByModelByProvider);
  const save = useAtomCommand(serverEnvironment.updateSettings, "save model defaults");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const providers = useMemo(
    () =>
      limitsByProvider(configs, now).map(({ driver, accounts }) => ({
        driver,
        name: names[driver] ?? driver,
        accounts,
        defaults: defaultsOf({ driver, configs, remembered, remember: useComposerDraftStore.setState, save }),
      })),
    [configs, now, remembered, save],
  );
  return { providers, showUsed, now };
}

export type Provider = ReturnType<typeof useUsage>["providers"][number];

function limitsByProvider(configs: ServerConfigs, now: number) {
  const servers = [...configs].flatMap(([id, serverConfig]) => (serverConfig ? [{ id, serverConfig }] : []));
  const accounts = collectLimitAccounts(
    new Map(servers.map(({ id, serverConfig }) => [id, { entry: { target: { label: "" } }, serverConfig }])),
  );
  const pools = collectLimitPools(accounts, now).map(({ driver, windows }) => ({
    driver,
    windows: windows.flatMap(({ members }) => members),
  }));
  // A quota source has limits without an account, so they share one row.
  for (const { providers, usageLimitSources = [] } of servers.map((server) => server.serverConfig)) {
    for (const quota of usageLimitSources.flatMap((source) => source.quotaAccounts ?? [])) {
      const driver = providers.find(({ instanceId }) => instanceId === quota.providerInstanceId)?.driver;
      if (!driver) continue;
      let pool = pools.find((candidate) => candidate.driver === driver);
      if (!pool) pools.push((pool = { driver, windows: [] }));
      const known = new Set(pool.windows.map(({ window }) => window.id));
      const account = { key: driver, driver, displayName: null };
      pool.windows.push(...quota.windows.filter(({ id }) => !known.has(id)).map((window) => ({ account, window })));
    }
  }
  const order = accounts.map(({ key }) => key);
  return pools
    .map(({ driver, windows }) => ({
      driver,
      accounts: accountsOf(windows, now).toSorted((a, b) => order.indexOf(a.key) - order.indexOf(b.key)),
    }))
    .filter((provider) => provider.accounts.length > 0);
}
