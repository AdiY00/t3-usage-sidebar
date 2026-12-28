import { Fragment, useEffect, type CSSProperties } from "react";
import { ProviderInstanceIcon } from "virtual:t3";

import { age, countdown, resetText, rowsOf, runsOut, type Account, type Limit, type Line } from "./limits.ts";
import { Menu, MenuButton } from "./menu.tsx";
import { isRefreshKey, refreshAriaKey, refreshKeyLabel } from "./refresh-key.ts";
import { Resizable } from "./resizable.tsx";
import { useReorder } from "./use-reorder.ts";
import { useUsage, type Provider } from "./use-usage.ts";

/** How to show a limit. T3's "Show usage consumed" setting decides `showUsed`. */
interface View {
  showUsed: boolean;
  now: number;
}

const percent = (left: number, { showUsed }: View) => `${showUsed ? 100 - left : left}%`;

function describe(limit: Limit, view: View) {
  const reset = countdown(limit.reset, view.now);
  const end = runsOut(limit, view.now);
  return [
    limit.label,
    `${percent(limit.left, view)} ${view.showUsed ? "used" : "left"}`,
    reset && `resets in ${reset}`,
    end && `runs out in ${end}`,
    limit.idle && "its time starts when you use it",
    limit.reset <= view.now && "reset since the last update",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The tooltip of a row. Screen readers get the same text. */
function hint(name: string, { checked }: Account, limits: Limit[], view: View) {
  const title = [name, ...limits.map((limit) => describe(limit, view)), `updated ${age(checked, view.now)}`].join("\n");
  return { title, "aria-label": title };
}

function Bar({ limit, view }: { limit: Limit; view: View }) {
  return (
    <>
      <strong>{percent(limit.left, view)}</strong>
      <div className="bar">
        <div style={{ width: percent(limit.left, view) }} />
        {limit.pace !== null && <i style={{ "--pace": percent(limit.pace, view) }} />}
      </div>
    </>
  );
}

function Title({ provider: { driver, name, defaults } }: { provider: Provider }) {
  const icon = <ProviderInstanceIcon driverKind={driver} displayName={name} iconClassName="size-3.5" />;
  const id = `t3-usage-${driver}`;
  return (
    <>
      {defaults ? (
        <MenuButton id={id} icon={icon} name={name} />
      ) : (
        <>
          {icon}
          <span className="name">{name}</span>
        </>
      )}
      <hr />
      {defaults && <Menu id={id} icon={icon} name={name} defaults={defaults} />}
    </>
  );
}

/** One account: a row per limit, with the countdown at the end of its bar. */
function Single({ provider, account, view }: { provider: Provider; account: Account; view: View }) {
  return (
    <>
      <header className="title select-none" {...hint(provider.name, account, account.limits, view)}>
        <Title provider={provider} />
      </header>
      {account.lines.map((line) => {
        const { heading, rows } = rowsOf(line);
        return (
          <Fragment key={line.scope}>
            {heading && <small className="heading">{heading}</small>}
            {rows.map(({ name, limit }) => {
              const reset = resetText(limit, view.now);
              return (
                <div key={limit.label} className="row" {...hint(provider.name, account, [limit], view)}>
                  <span className="name">{name}</span>
                  <Bar limit={limit} view={view} />
                  {reset && <time>{reset}</time>}
                </div>
              );
            })}
          </Fragment>
        );
      })}
    </>
  );
}

/** Several accounts: a row each, with the session next to the week. */
function Several({ provider, view }: { provider: Provider; view: View }) {
  return (
    <>
      <header className="row pair title select-none">
        <span>
          <Title provider={provider} />
        </span>
        <small>session</small>
        <span>
          <hr />
          <small>weekly</small>
        </span>
      </header>
      {provider.accounts.map((account) => {
        const name = account.name ?? provider.name;
        const color: CSSProperties = account.color ? { "--color": account.color, "--fill": "60%" } : {};
        return account.lines.map((line, index) => (
          <div key={line.scope} style={color} {...hint(name, account, account.limits, view)} className={rowClass(line)}>
            <span className="name">{index === 0 ? name : line.scope}</span>
            <Bars line={line} view={view} />
          </div>
        ));
      })}
    </>
  );
}

const rowClass = ({ other }: Line) => (other ? "row pair wide" : "row pair");

function Bars({ line, view }: { line: Line; view: View }) {
  const limits = line.other ? { other: line.other } : { session: line.session, weekly: line.weekly };
  return (
    <>
      {Object.entries(limits).map(([kind, limit]) => (
        <Fragment key={kind}>{limit ? <Bar limit={limit} view={view} /> : <span className="none" />}</Fragment>
      ))}
      <span />
      {Object.entries(limits).map(([kind, limit]) => (
        <small key={kind}>{limit && resetText(limit, view.now)}</small>
      ))}
    </>
  );
}

/** The age of the oldest reading. A click or the refresh shortcut reads the limits of all accounts again. */
function Refresh({ providers, now, refreshing, refresh }: ReturnType<typeof useUsage>) {
  const checked = Math.min(...providers.flatMap(({ accounts }) => accounts.map((account) => account.checked)));
  const text = providers.length === 0 ? "Usage unavailable" : `Updated ${age(checked, now)}`;
  const shortcut = refreshKeyLabel();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isRefreshKey(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void refresh();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [refresh]);
  return (
    <button
      type="button"
      className="refresh"
      title={`Refresh usage (${shortcut})`}
      aria-keyshortcuts={refreshAriaKey()}
      aria-busy={refreshing}
      onClick={() => void refresh()}
    >
      <span>{refreshing ? "Refreshing…" : text}</span>
      <kbd>{shortcut}</kbd>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5" />
      </svg>
    </button>
  );
}

export function Sidebar() {
  const usage = useUsage();
  const { providers, ...view } = usage;
  const { ordered, sectionProps } = useReorder(providers);
  return (
    <div className="t3-usage">
      {providers.length > 0 && (
        <Resizable>
          {ordered.map((provider) => {
            const [account, ...others] = provider.accounts;
            return (
              <section key={provider.driver} {...sectionProps(provider.driver)}>
                {account && others.length === 0 ? (
                  <Single provider={provider} account={account} view={view} />
                ) : (
                  <Several provider={provider} view={view} />
                )}
              </section>
            );
          })}
        </Resizable>
      )}
      <Refresh {...usage} />
    </div>
  );
}
