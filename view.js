function CompactSidebarUsage() {
  const { groups, used, now, Icon } = useSidebarData();
  if (!groups?.length)
    return Q.jsx("div", {
      style: { fontSize: 11, opacity: 0.65, padding: "2px 8px" },
      children: now ? "Usage unavailable" : "Loading usage…",
    });
  const h = (type, style, children, props = {}) =>
    Q.jsx(type, { style, children, ...props });
  const pct = (v) => Math.round(Math.min(100, Math.max(0, v))) + "%";
  function timer(reset) {
    if (!reset || reset <= now) return "";
    const m = Math.ceil((reset - now) / 60000);
    return m >= 1440
      ? Math.floor(m / 1440) + "d " + (Math.floor(m / 60) % 24) + "h"
      : m >= 60
        ? Math.floor(m / 60) + "h " + (m % 60) + "m"
        : m + "m";
  }
  // When the limit ends at the average speed since its last reset, if that is before the next one.
  function runsOut({ left, marker, reset }) {
    if (!(left < marker - 5 && marker < 100 && reset > now)) return "";
    const elapsed = ((reset - now) * (100 - marker)) / marker;
    return timer(now + (elapsed * left) / (100 - left));
  }
  const mode = used ? "used" : "left";
  const describe = (limit) =>
    [
      limit.label,
      pct(limit.value) + " " + mode,
      timer(limit.reset) && "resets in " + timer(limit.reset),
      runsOut(limit) && "runs out in " + runsOut(limit),
    ]
      .filter(Boolean)
      .join(" · ");
  const hint = (name, limits) => {
    const title = [name, ...limits.map(describe)].join("\n");
    return { title, "aria-label": title };
  };
  const muted = { opacity: 0.72, fontSize: 10, fontWeight: 500 };
  const truncate = {
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };
  const grid = (bars) => ({
    display: "grid",
    alignItems: "center",
    gridTemplateColumns: "minmax(42px, 26%)" + " 32px minmax(0,1fr)".repeat(bars),
    gap: 6,
    marginBottom: 3,
  });
  const text = (label) =>
    h("span", { ...truncate, fontSize: 11, opacity: 0.86 }, label);
  const number = (limit) =>
    h(
      "strong",
      { fontSize: 12, textAlign: "right", letterSpacing: "-.03em" },
      pct(limit.value),
    );
  const mixer = (color) => (n) =>
    "color-mix(in srgb," + color + " " + n + "%,transparent)";
  const bar = (limit, style, mix, fill, stripes = mix(15), edge = mix(12)) =>
    h(
      "div",
      {
        height: 16,
        position: "relative",
        overflow: "hidden",
        borderRadius: 4,
        background:
          "repeating-linear-gradient(-45deg," +
          stripes +
          " 0 1px, transparent 1px 4px)",
        boxShadow: "inset 0 0 0 1px " + edge,
        ...style,
      },
      [
        h(
          "div",
          {
            height: "100%",
            width: pct(limit.value),
            background: "var(--sidebar, var(--background))",
          },
          h("div", { height: "100%", background: mix(fill) }),
        ),
        Number.isFinite(limit.marker)
          ? h("div", {
              position: "absolute",
              insetBlock: 1,
              left:
                "clamp(1px," +
                pct(used ? 100 - limit.marker : limit.marker) +
                ",100% - 2px)",
              width: 1.5,
              background: "currentColor",
              boxShadow: "0 0 0 1px var(--sidebar, var(--background))",
              borderRadius: 1,
            })
          : null,
      ],
    );
  // The browser's own popover: it closes on Escape or a click outside.
  const menu = (id, icon, name, color, { count, models, efforts }) => {
    const plain = color === "currentColor";
    const choices = (label, columns, options) =>
      options.length > 0 &&
      h("div", { marginTop: 12 }, [
        h("div", { ...muted, fontSize: 11, marginBottom: 6 }, label),
        h(
          "div",
          {
            display: "grid",
            gap: 5,
            gridTemplateColumns: `repeat(${columns},minmax(0,1fr))`,
          },
          options.map(({ label, on, pick }) =>
            h(
              "button",
              {
                ...truncate,
                padding: "6px 4px",
                borderRadius: 7,
                cursor: "pointer",
                fontWeight: on ? 650 : 500,
                background: on
                  ? plain
                    ? "var(--foreground)"
                    : color
                  : "color-mix(in srgb,currentColor 8%,transparent)",
                ...(on ? { color: plain ? "var(--background)" : "#111" } : {}),
              },
              label,
              { type: "button", onClick: pick, "aria-pressed": on, title: label },
            ),
          ),
        ),
      ]);
    return h(
      "div",
      {
        inset: "auto",
        margin: 0,
        left: "calc(anchor(right) + 20px)",
        top: "anchor(top)",
        positionAnchor: "--" + id,
        positionTryFallbacks: "flip-block",
        width: 280,
        maxHeight: "min(480px, 90vh)",
        overflowY: "auto",
        scrollbarWidth: "thin",
        padding: 14,
        borderRadius: 12,
        fontSize: 12,
        color: "var(--popover-foreground)",
        background: "var(--popover)",
        border: "1px solid var(--border)",
        boxShadow: "0 12px 32px rgb(0 0 0 / .28)",
      },
      [
        h("div", { display: "flex", alignItems: "center", gap: 7 }, [
          icon,
          h("strong", { flex: 1, fontSize: 13, fontWeight: 650 }, name),
          count > 1 && h("span", { ...muted, fontSize: 11 }, `all ${count} accounts`),
        ]),
        choices("Model", 2, models),
        choices("Effort", 3, efforts),
      ],
      { id, popover: "auto", "aria-label": name + " defaults" },
    );
  };
  return h(
    "div",
    {
      margin: "0 4px",
      maxHeight: "min(42vh,340px)",
      overflowY: "auto",
      scrollbarWidth: "thin",
      fontVariantNumeric: "tabular-nums",
      lineHeight: "1.2",
    },
    groups.map(({ name, driver, accounts, defaults }) => {
      const color = /gemini|antigravity/i.test(driver)
        ? "#8778c3"
        : /claude/i.test(driver)
          ? "#e58050"
          : /opencode/i.test(driver)
            ? "#54accd"
            : "currentColor";
      const mix = mixer(color);
      const fill = color === "currentColor" ? 30 : 40;
      const line = h("span", { flex: 1, height: 1, background: mix(16) });
      const heading = { display: "flex", alignItems: "center", gap: 6 };
      const icon =
        Icon &&
        Q.jsx(Icon, {
          driverKind: driver,
          displayName: name,
          iconClassName: "size-3.5",
        });
      const id = "sidebar-defaults-" + driver;
      const title = defaults
        ? [
            h(
              "button",
              { ...heading, minWidth: 0, margin: -3, padding: 3, cursor: "pointer" },
              [
                icon,
                h("span", truncate, name),
                h("span", { ...muted, fontSize: 9, marginLeft: -3 }, "▾"),
              ],
              {
                type: "button",
                popoverTarget: id,
                className:
                  "rounded-lg outline-none hover:bg-black/[0.035] dark:hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-ring",
              },
            ),
            line,
            menu(id, icon, name, color, defaults),
          ]
        : [icon, h("span", truncate, name), line];
      const titleStyle = { fontSize: 12, fontWeight: 600, marginBottom: 5 };
      if (accounts.length === 1) {
        const [{ limits, lines }] = accounts;
        return h("section", { padding: "4px 3px" }, [
          h(
            "div",
            { ...heading, ...titleStyle, anchorName: "--" + id },
            title,
            hint(name, limits),
          ),
          ...lines
            .flatMap(({ session, weekly, other }) => [session, weekly, other])
            .filter(Boolean)
            .map((limit) => {
              const time = timer(limit.reset);
              return h(
                "div",
                { ...grid(1), position: "relative" },
                [
                  text(limit.label),
                  number(limit),
                  bar(limit, { marginRight: time ? 50 : 0 }, mix, fill),
                  time
                    ? h(
                        "span",
                        {
                          position: "absolute",
                          right: 0,
                          top: 1,
                          borderRadius: 3,
                          padding: "0 3px",
                          background: mix(10),
                          color: "currentColor",
                          fontSize: 10,
                          fontWeight: 550,
                          lineHeight: "14px",
                          whiteSpace: "nowrap",
                        },
                        time,
                      )
                    : null,
                ],
                hint(name, [limit]),
              );
            }),
        ]);
      }
      const pair = { ...heading, gridColumn: "span 2", minWidth: 0 };
      return h("section", { padding: "4px 3px" }, [
        h("div", { ...grid(2), ...titleStyle, anchorName: "--" + id }, [
          h("span", pair, title),
          h("span", { ...muted, textAlign: "right" }, "session"),
          h("span", pair, [line, h("span", muted, "weekly")]),
        ]),
        ...accounts.flatMap((account) => {
          const own = account.accent ? mixer(account.accent) : mix;
          // What is left has the account's color, what is used the provider's.
          const [solid, rest] = used ? [mix, own] : [own, mix];
          const colors = account.accent
            ? [solid, 60, rest(70), rest(35)]
            : [mix, fill];
          const who = account.name ?? name;
          return account.lines.map(({ scope, session, weekly, other }, i) => {
            const limits = other ? [other] : [session, weekly];
            return h(
              "div",
              { ...grid(2), rowGap: 2, marginBottom: 5 },
              [
                text(i ? scope : who),
                ...limits.flatMap((limit) =>
                  limit
                    ? [
                        number(limit),
                        bar(limit, other && { gridColumn: "span 3" }, ...colors),
                      ]
                    : [h("span", { gridColumn: "span 2" })],
                ),
                h("span"),
                ...limits.map((limit) => {
                  const time = limit && timer(limit.reset);
                  return h(
                    "span",
                    {
                      ...muted,
                      gridColumn: other ? "span 4" : "span 2",
                      lineHeight: "11px",
                      textAlign: "right",
                    },
                    time,
                  );
                }),
              ],
              hint(who, account.limits),
            );
          });
        }),
      ]);
    }),
  );
}
