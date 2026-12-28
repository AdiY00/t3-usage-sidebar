// The parts of T3 that the sidebar uses, under the names they have in T3's source.
// src/patch.ts finds them in the installed T3, so a new one needs a pattern there too.
declare module "virtual:t3" {
  import type { ComponentType } from "react";

  export interface UsageWindow {
    id: string;
    kind: "session" | "weekly" | "monthly" | "other";
    label: string;
    usedPercent: number;
    resetsAt?: string;
    windowDurationMins?: number;
  }

  export interface LimitAccount {
    key: string;
    driver: string;
    displayName: string | null;
    accentColor?: string;
    limits: { checkedAt: string };
  }

  export interface LimitPoolWindow {
    members: { account: LimitAccount; window: UsageWindow }[];
  }

  export interface ModelOption {
    id: string;
    value: string | boolean;
  }

  export interface ModelSelection {
    instanceId: string;
    model: string;
    options?: ModelOption[];
  }

  export interface OptionDescriptor {
    id: string;
    type: string;
    role?: string;
    options: { id: string; label: string; isDefault?: boolean }[];
    currentValue?: string;
    promptInjectedValues?: string[];
  }

  export interface Model {
    slug: string;
    name: string;
    isDefault?: boolean;
    capabilities?: { optionDescriptors?: OptionDescriptor[] } | null;
  }

  export interface Provider {
    instanceId: string;
    driver: string;
    enabled: boolean;
    models: Model[];
  }

  export interface ProjectSettings {
    defaultModelSelection?: ModelSelection | null;
  }

  export interface ServerConfig {
    providers: Provider[];
    settings: ProjectSettings & {
      projectSettingsOverrides?: Record<string, ProjectSettings>;
      providerModelPreferences?: Record<string, { hiddenModels?: string[] }>;
    };
    usageLimitSources?: {
      checkedAt: string;
      quotaAccounts?: { providerInstanceId?: string; windows: UsageWindow[] }[];
    }[];
  }

  export interface SettingsUpdate {
    environmentId: string;
    input: { patch: Partial<ServerConfig["settings"]> };
  }

  export interface ProvidersRefresh {
    environmentId: string;
    /** `fresh` reads the limits again, also if T3 did so a moment ago. */
    input: { limitsOnly: true; fresh: true };
  }

  /** Every connected T3 server by its id. The config is null while a server is offline. */
  export type ServerConfigs = ReadonlyMap<string, ServerConfig | null>;

  interface Atom<T> {
    readonly value?: T;
  }
  export const serverConfigsAtom: Atom<ServerConfigs>;
  /** Since T3 0.1.18, `serverConfigsAtom` omits `providers`; this atom carries the full config per environment. */
  export const presentationsWithProvidersAtom:
    | Atom<ReadonlyMap<string, { readonly serverConfig: ServerConfig | null }>>
    | undefined;
  export const registry: {
    get: <T>(atom: Atom<T>) => T;
    subscribe: (atom: Atom<unknown>, listener: () => void) => () => void;
  };

  export function collectLimitAccounts(
    environments: Map<string, { entry: { target: { label: string } }; serverConfig: ServerConfig }>,
  ): LimitAccount[];
  export function collectLimitPools(
    accounts: LimitAccount[],
    now: number,
  ): { driver: string; windows: LimitPoolWindow[] }[];

  export function useClientSettings<T>(select: (settings: { usageLimitsShowUsed: boolean }) => T): T;

  export interface ComposerDrafts {
    /** What T3 remembers per account and model, such as the effort. */
    stickyOptionsByModelByProvider: Record<string, Record<string, ModelOption[]>>;
  }
  export const useComposerDraftStore: {
    <T>(select: (state: ComposerDrafts) => T): T;
    setState: (change: (state: ComposerDrafts) => ComposerDrafts) => void;
  };

  interface Command<Input> {
    readonly input?: Input;
  }
  export const serverEnvironment: {
    updateSettings: Command<SettingsUpdate>;
    refreshProviders: Command<ProvidersRefresh>;
  };
  export function useAtomCommand<Input>(command: Command<Input>, label: string): (input: Input) => Promise<unknown>;

  export const ProviderInstanceIcon: ComponentType<{
    driverKind: string;
    displayName: string;
    iconClassName?: string;
  }>;
}
