// T3's own thread-details usage rows, one per account, with session and weekly side by side.
const sidebarPeriod = /\b(session|weekly|monthly|\d+-(hour|day))\b/i;
const sidebarRow = { gridColumn: "1 / -1", paddingInline: "0.625rem 0.25rem" };
const sidebarScope = (label) =>
  label.replace(sidebarPeriod, "").replace(/^[\s·]+|[\s·]+$/g, "");
function sidebarAccountRows(pools, accounts) {
  const order = new Map(accounts.map((a, i) => [a.key, i]));
  return pools.flatMap(({ driver, windows }) => {
    const found = new Map();
    for (const w of windows)
      for (const { account, window } of w.members ?? [
        { account: { key: driver, driver }, window: w },
      ]) {
        if (!found.has(account.key))
          found.set(account.key, { account, windows: [] });
        found.get(account.key).windows.push(window);
      }
    return [...found.values()]
      .sort((a, b) => order.get(a.account.key) - order.get(b.account.key))
      .map((entry) => {
        const lines = new Map();
        for (const w of entry.windows) {
          const paired = w.kind === "session" || w.kind === "weekly";
          const scope = paired ? sidebarScope(w.label) : w.label;
          if (!lines.has(scope)) lines.set(scope, { scope, cells: {} });
          lines.get(scope).cells[paired ? w.kind : "wide"] = w;
        }
        // An untouched model-specific limit stays in the tooltip until it is used.
        const shown = [...lines.values()].filter(
          (line, i) =>
            i === 0 || Object.values(line.cells).some((w) => w.usedPercent > 0),
        );
        return { ...entry, lines: shown };
      });
  });
}
function SidebarBar({ window, used, now, wide }) {
  if (!window) return Q.jsx("span", { style: { gridColumn: "span 2" } });
  const left = eu(window);
  const fill = As(left, used);
  const pace = Ir(window, now);
  const tone = left <= 10 ? "error" : left <= 20 ? "warning" : null;
  return Q.jsxs(Q.Fragment, {
    children: [
      Q.jsxs("span", {
        className:
          "relative h-[3px] rounded-full bg-muted-foreground/30 dark:bg-muted-foreground/20 forced-colors:outline",
        style: wide ? { gridColumn: "span 3" } : undefined,
        children: [
          fill > 0 &&
            Q.jsx("span", {
              className:
                "absolute inset-y-0 left-0 rounded-full forced-colors:bg-[Highlight] " +
                (tone ? "bg-" + tone : "bg-foreground/80"),
              style: { width: `max(${fill}%, 6px)` },
            }),
          pace !== null &&
            Q.jsx("span", {
              "aria-hidden": true,
              className:
                "absolute -top-[3px] h-[9px] w-px -translate-x-1/2 bg-foreground/75",
              style: {
                left: `clamp(0.5px, ${As(pace, used)}%, calc(100% - 0.5px))`,
              },
            }),
        ],
      }),
      Q.jsx("span", {
        className:
          "text-end font-medium whitespace-nowrap tabular-nums " +
          (tone ? `text-${tone}-foreground` : "text-foreground/80"),
        children: fill + "%",
      }),
    ],
  });
}
function sidebarDetails(window, used, now) {
  const left = eu(window);
  const pace = Ir(window, now);
  const reset = Date.parse(window.resetsAt);
  const minutes = Math.ceil((reset - now) / 60000);
  const parts = [];
  if (pace !== null)
    parts.push(
      left < pace - 5 ? "Over pace" : left > pace + 5 ? "Under pace" : "On pace",
    );
  if (minutes > 0) {
    const [d, h, m] = [minutes / 1440, (minutes / 60) % 24, minutes % 60].map(
      Math.floor,
    );
    parts.push("Resets in " + (d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`));
    parts.push(
      new Date(reset).toLocaleString([], {
        ...(d || h > 12 ? { weekday: "short" } : {}),
        hour: "numeric",
        minute: "2-digit",
      }),
    );
  }
  return {
    title: `${window.label}: ${As(left, used)}% ${used ? "used" : "left"}`,
    detail: parts.join(" · "),
  };
}
function CompactSidebarUsage() {
  const { groups, pools, accounts, used, now, Icon } = useSidebarData();
  const rows = sidebarAccountRows(pools, accounts);
  if (!rows.length) return null;
  const heading = (text) =>
    Q.jsx("span", {
      className: "text-end",
      style: { gridColumn: "span 2" },
      children: text,
    });
  return Q.jsxs("div", {
    className: "grid gap-x-1.5 text-xs",
    style: {
      gridTemplateColumns:
        "minmax(0,auto) minmax(1rem,1fr) 2.125rem minmax(1rem,1fr) 2.375rem",
      maxHeight: "min(40vh, 340px)",
      overflowY: "auto",
      scrollbarWidth: "thin",
    },
    children: [
      Q.jsxs(
        "div",
        {
          "aria-hidden": true,
          className:
            "grid h-6 grid-cols-subgrid items-center text-muted-foreground",
          style: sidebarRow,
          children: [
            Q.jsx("span", { children: used ? "Used" : "Left" }),
            heading("Session"),
            heading("Weekly"),
          ],
        },
        "heading",
      ),
      ...rows.flatMap(({ account, windows, lines }) => {
        const provider =
          groups.find((g) => g.driver === account.driver)?.name ??
          account.driver;
        const name = account.displayName ?? provider;
        const details = windows.map((w) => sidebarDetails(w, used, now));
        const label = [
          name,
          ...details.map((d) => d.title + (d.detail ? ", " + d.detail : "")),
        ].join(". ");
        return lines.map(({ scope, cells }, i) =>
          Q.jsxs(
            Tip,
            {
              children: [
                Q.jsxs(TipTrigger, {
                  render: Q.jsx(Link, {
                    to: "/usage",
                    "aria-label": label,
                    className:
                      "group grid h-6 grid-cols-subgrid items-center rounded-lg outline-none cursor-pointer hover:bg-black/[0.035] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-popup-open:bg-black/[0.035] dark:hover:bg-white/[0.08] dark:data-popup-open:bg-white/[0.08] active:bg-black/[0.06] dark:active:bg-white/[0.12]",
                    style: sidebarRow,
                  }),
                  children: [
                    Q.jsxs("span", {
                      className:
                        "flex min-w-0 items-center gap-1.5 text-muted-foreground group-hover:text-foreground",
                      children: [
                        Q.jsx("span", {
                          className: "flex size-4 shrink-0 items-center",
                          children:
                            i === 0 && Icon
                              ? Q.jsx(Icon, {
                                  driverKind: account.driver,
                                  displayName: name,
                                  accentColor: account.accentColor,
                                  showBadge: Boolean(account.accentColor),
                                  className: "size-4",
                                  iconClassName: "size-3.5",
                                  badgeContent: "none",
                                  badgeClassName: "h-2 min-w-2 px-0",
                                })
                              : null,
                        }),
                        Q.jsx("span", {
                          className: "max-w-28 truncate",
                          children: i === 0 ? name : scope,
                        }),
                      ],
                    }),
                    cells.wide
                      ? Q.jsx(SidebarBar, {
                          window: cells.wide,
                          used,
                          now,
                          wide: true,
                        })
                      : ["session", "weekly"].map((kind) =>
                          Q.jsx(
                            SidebarBar,
                            { window: cells[kind], used, now },
                            kind,
                          ),
                        ),
                  ],
                }),
                Q.jsx(TipPopup, {
                  side: "right",
                  sideOffset: 16,
                  children: Q.jsxs("div", {
                    className: "flex flex-col gap-0.5",
                    children: [
                      Q.jsx(
                        "span",
                        {
                          className: "font-medium text-foreground",
                          children:
                            name === provider ? name : `${provider} · ${name}`,
                        },
                        "name",
                      ),
                      ...details.flatMap((d) => [
                        Q.jsx(
                          "span",
                          { className: "text-foreground", children: d.title },
                          d.title,
                        ),
                        d.detail &&
                          Q.jsx(
                            "span",
                            {
                              className: "text-muted-foreground",
                              children: d.detail,
                            },
                            d.title + "detail",
                          ),
                      ]),
                    ],
                  }),
                }),
              ],
            },
            account.key + scope,
          ),
        );
      }),
    ],
  });
}
