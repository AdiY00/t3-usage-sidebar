import type { ReactNode } from "react";

import type { Choice, Defaults } from "./defaults.ts";

interface Owner {
  id: string;
  icon: ReactNode;
  name: string;
}

export function MenuButton({ id, icon, name }: Owner) {
  return (
    <button
      type="button"
      popoverTarget={id}
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
      // T3's own classes for a button in the sidebar.
      className="rounded-lg outline-none hover:bg-black/[0.035] dark:hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-ring"
    >
      {icon}
      <span className="name">{name}</span>
      <small>▾</small>
    </button>
  );
}

/** The browser's own popover: it closes on Escape or a click outside. */
export function Menu({ id, icon, name, defaults }: Owner & { defaults: Defaults }) {
  return (
    <div id={id} popover="auto" aria-label={`${name} defaults`}>
      <h2>
        {icon}
        <strong>{name}</strong>
        {defaults.count > 1 && <small>all {defaults.count} accounts</small>}
      </h2>
      <Choices label="Model" columns={2} choices={defaults.models} />
      <Choices label="Effort" columns={3} choices={defaults.efforts} />
    </div>
  );
}

function Choices({ label, columns, choices }: { label: string; columns: number; choices: Choice[] }) {
  if (choices.length === 0) return null;
  return (
    <>
      <h3>{label}</h3>
      <div className="choices" style={{ "--columns": `${columns}` }}>
        {choices.map((choice) => (
          <button key={choice.id} type="button" title={choice.label} aria-pressed={choice.on} onClick={choice.pick}>
            {choice.label}
          </button>
        ))}
      </div>
    </>
  );
}
