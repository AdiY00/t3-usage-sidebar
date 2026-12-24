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
  const mode = used ? "used" : "left";
  const muted = { opacity: 0.72, fontSize: 10, fontWeight: 500 };
  const truncate = {
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };
  return h(
    "div",
    {
      margin: "0 4px",
      maxHeight: "min(34vh,340px)",
      overflowY: "auto",
      scrollbarWidth: "thin",
      fontVariantNumeric: "tabular-nums",
      lineHeight: "1.2",
    },
    groups.map(({ name, driver, rows }) => {
      const color = /gemini|antigravity/i.test(driver)
        ? "#8778c3"
        : /claude/i.test(driver)
          ? "#e58050"
          : /opencode/i.test(driver)
            ? "#54accd"
            : "currentColor";
      const mix = (n) =>
        "color-mix(in srgb," + color + " " + n + "%,transparent)";
      return h("section", { padding: "4px 3px" }, [
        h(
          "div",
          {
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            marginBottom: 5,
          },
          [
            Icon &&
              Q.jsx(Icon, {
                driverKind: driver,
                displayName: name,
                iconClassName: "size-3.5",
              }),
            h("span", truncate, name),
            h("span", { flex: 1, height: 1, background: mix(16) }),
            h("span", muted, mode),
          ],
        ),
        ...rows.map(({ label, value, parts }, i) => {
          const title =
            name +
            " · " +
            label +
            " · " +
            pct(value) +
            " " +
            mode +
            "\n" +
            parts
              .map(
                (p) =>
                  pct(p.value) +
                  " " +
                  mode +
                  (timer(p.reset) ? " · resets in " + timer(p.reset) : ""),
              )
              .join("\n");
          const next = Math.min(
            ...parts.map((p) => p.reset).filter((t) => t > now),
          );
          const time = Number.isFinite(next) ? timer(next) : "";
          return h(
            "div",
            {
              display: "grid",
              alignItems: "center",
              gridTemplateColumns: "minmax(42px, 26%) 32px minmax(0,1fr)",
              gap: 6,
              marginBottom: 3,
            },
            [
              h("span", { ...truncate, fontSize: 11, opacity: 0.86 }, label),
              h(
                "strong",
                { fontSize: 12, textAlign: "right", letterSpacing: "-.03em" },
                pct(value),
              ),
              h(
                "div",
                {
                  position: "relative",
                  display: "flex",
                  gap: 2,
                  height: 16,
                  marginRight: time ? 54 : 0,
                },
                [
                  ...parts.map((p) =>
                    h(
                      "div",
                      {
                        flex: 1,
                        position: "relative",
                        overflow: "hidden",
                        borderRadius: 4,
                        background:
                          "repeating-linear-gradient(-45deg," +
                          mix(15) +
                          " 0 1px, transparent 1px 4px)",
                        boxShadow: "inset 0 0 0 1px " + mix(12),
                      },
                      [
                        h(
                          "div",
                          {
                            height: "100%",
                            width: pct(p.value),
                            background: "var(--sidebar, var(--background))",
                          },
                          h("div", {
                            height: "100%",
                            background: mix(color === "currentColor" ? 30 : 40),
                          }),
                        ),
                        Number.isFinite(p.marker)
                          ? h("div", {
                              position: "absolute",
                              insetBlock: 1,
                              left:
                                "clamp(1px," +
                                pct(used ? 100 - p.marker : p.marker) +
                                ",100% - 2px)",
                              width: 1.5,
                              background: "currentColor",
                              boxShadow:
                                "0 0 0 1px var(--sidebar, var(--background))",
                              borderRadius: 1,
                            })
                          : null,
                      ],
                    ),
                  ),
                  time
                    ? h(
                        "span",
                        {
                          position: "absolute",
                          right: -54,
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
                        "↻ " + time,
                      )
                    : null,
                ],
              ),
            ],
            { title, "aria-label": title },
          );
        }),
      ]);
    }),
  );
}
