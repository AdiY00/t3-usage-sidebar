import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { heightIn, largest, savedHeight, smallest } from "./height.ts";

const storageKey = "t3-usage-sidebar:height";
const steps: Record<string, number> = { ArrowUp: 16, ArrowDown: -16 };

const subscribe = (listener: () => void) => {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
};

/** A list that scrolls, with a line above it that changes its height. A double click brings back the usual height. */
export function Resizable({ children }: { children: ReactNode }) {
  const viewport = useSyncExternalStore(subscribe, () => window.innerHeight);
  const [chosen, setChosen] = useState(() => savedHeight(localStorage.getItem(storageKey)));
  const list = useRef<HTMLDivElement>(null);
  const start = useRef({ y: 0, height: 0 });
  const height = heightIn(viewport, chosen);

  const choose = (next: number) => {
    const allowed = heightIn(viewport, next);
    setChosen(allowed);
    localStorage.setItem(storageKey, `${allowed}`);
  };
  const reset = () => {
    setChosen(null);
    localStorage.removeItem(storageKey);
  };
  // A short list is lower than it may be, so a change starts from what you see.
  const visible = () => list.current?.offsetHeight ?? height;

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { y: event.clientY, height: visible() };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    choose(start.current.height + start.current.y - event.clientY);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    choose(visible() + step);
  };

  return (
    <>
      <div
        // T3's own class, so that a drag doesn't select text.
        className="resize select-none"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize usage"
        aria-valuemin={smallest}
        aria-valuemax={largest(viewport)}
        aria-valuenow={height}
        title="Drag to resize · double-click to reset"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
        onDoubleClick={reset}
      />
      <div ref={list} className="providers" style={{ maxHeight: height }}>
        {children}
      </div>
    </>
  );
}
