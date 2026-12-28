import {
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { heightIn, largest, savedHeight, shouldCollapse } from "./height.ts";

const storageKey = "t3-usage-sidebar:height";
const collapsedKey = "t3-usage-sidebar:collapsed";
const steps: Record<string, number> = { ArrowUp: 16, ArrowDown: -16 };

const subscribe = (listener: () => void) => {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
};

/**
 * A list that scrolls, with a line above it to resize or collapse it.
 * Double-clicking collapses or expands (remembering your height), dragging all the way down collapses,
 * and Alt+double-click (or Home) brings back the usual height.
 */
export function Resizable({ children }: { children: ReactNode }) {
  const viewport = useSyncExternalStore(subscribe, () => window.innerHeight);
  const [chosen, setChosen] = useState(() => savedHeight(localStorage.getItem(storageKey)));
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(collapsedKey) === "1");
  const list = useRef<HTMLDivElement>(null);
  const start = useRef({ y: 0, height: 0 });
  const height = heightIn(viewport, chosen);

  const persistCollapsed = (next: boolean) => {
    setCollapsed(next);
    if (next) localStorage.setItem(collapsedKey, "1");
    else localStorage.removeItem(collapsedKey);
  };
  const choose = (next: number) => {
    const allowed = heightIn(viewport, next);
    persistCollapsed(false);
    setChosen(allowed);
    localStorage.setItem(storageKey, `${allowed}`);
  };
  const reset = () => {
    persistCollapsed(false);
    setChosen(null);
    localStorage.removeItem(storageKey);
  };
  // A short list is lower than it may be, so a change starts from what you see.
  const visible = () => (collapsed ? 0 : (list.current?.offsetHeight ?? height));

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { y: event.clientY, height: visible() };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dragged = start.current.height + start.current.y - event.clientY;
    if (shouldCollapse(dragged)) persistCollapsed(true);
    else choose(dragged);
  };
  const onDoubleClick = (event: MouseEvent<HTMLElement>) => {
    if (event.altKey) reset();
    else persistCollapsed(!collapsed);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      persistCollapsed(!collapsed);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      reset();
      return;
    }
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    if (collapsed) {
      if (step > 0) persistCollapsed(false);
      return;
    }
    const next = visible() + step;
    if (shouldCollapse(next)) persistCollapsed(true);
    else choose(next);
  };

  return (
    <>
      <div
        // T3's own class, so that a drag doesn't select text.
        className="resize select-none"
        role="separator"
        aria-orientation="horizontal"
        aria-label={collapsed ? "Expand usage" : "Resize usage"}
        aria-valuemin={0}
        aria-valuemax={largest(viewport)}
        aria-valuenow={collapsed ? 0 : height}
        data-collapsed={collapsed || undefined}
        title={
          collapsed
            ? "Double-click or drag up to expand · Alt+double-click to reset"
            : "Drag to resize · double-click to collapse · Alt+double-click to reset"
        }
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
        onDoubleClick={onDoubleClick}
      />
      {!collapsed && (
        <div ref={list} className="providers" style={{ maxHeight: height }}>
          {children}
        </div>
      )}
    </>
  );
}
