import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { loadOrder, mergeOrder, moveProvider, orderProviders, saveOrder, stepProvider } from "./order.ts";

/** How far the pointer moves before a click becomes a drag. */
const threshold = 5;
/** Near the top or bottom of the list, a drag scrolls it. */
const edge = 24;
const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };

/** The title that an event is on. The provider's menu is inside the title, but isn't part of it. */
function titleOf({ target }: { target: EventTarget }) {
  return target instanceof Element && !target.closest("[popover]") ? target.closest(".title") : null;
}

/** The section whose place the dragged one takes when you drop it at `y`. */
function sectionAt(list: Element, dragged: Element, y: number) {
  const sections = [...list.children];
  const above = sections.filter((section) => {
    const { top, height } = section.getBoundingClientRect();
    return section !== dragged && top + height / 2 < y;
  });
  return sections[above.length]?.getAttribute("data-driver") ?? null;
}

/** The browser sends a click after a drag too, and that one must not open the menu. */
function ignoreNextClick() {
  const ignore = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", ignore, { capture: true }));
}

/** Lets you drag a provider by its title, or move it with Alt and the up and down arrows. */
export function useReorder<T extends { driver: string }>(providers: T[]) {
  const [saved, setSaved] = useState(loadOrder);
  const [drag, setDrag] = useState<{ from: string; to: string | null } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const ordered = orderProviders(providers, saved);
  const shown = ordered.map(({ driver }) => driver);

  const change = (next: string[]) => {
    const order = mergeOrder(saved, next);
    setSaved(order);
    saveOrder(order);
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, from: string) => {
    const section = event.currentTarget;
    const list = section.parentElement;
    const title = titleOf(event);
    if (event.button !== 0 || !event.isPrimary || !title || !list) return;
    stop.current?.();
    const { pointerId, clientX, clientY } = event;
    const listeners = new AbortController();
    let y = clientY;
    let frame = 0;

    const end = () => {
      listeners.abort();
      cancelAnimationFrame(frame);
      stop.current = null;
      setDrag(null);
    };
    // Every frame, because the list can also scroll under a pointer that stands still.
    const follow = () => {
      const { top, bottom } = list.getBoundingClientRect();
      if (y < top + edge) list.scrollTop -= 4;
      else if (y > bottom - edge) list.scrollTop += 4;
      const to = sectionAt(list, section, y);
      setDrag((last) => (last?.to === to ? last : { from, to }));
      frame = requestAnimationFrame(follow);
    };
    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      // A system menu can take the pointerup.
      if (move.buttons === 0) {
        end();
        return;
      }
      y = move.clientY;
      if (frame !== 0 || Math.hypot(move.clientX - clientX, y - clientY) < threshold) return;
      // Not before the drag starts: the title would get the click instead of its button.
      title.setPointerCapture(pointerId);
      follow();
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== pointerId) return;
      if (frame !== 0) {
        ignoreNextClick();
        const to = sectionAt(list, section, up.clientY);
        if (to !== null && to !== from) change(moveProvider(shown, from, to));
      }
      end();
    };
    const onCancel = (cancel: globalThis.PointerEvent) => {
      if (cancel.pointerId === pointerId) end();
    };
    const { signal } = listeners;
    window.addEventListener("pointermove", onMove, { signal });
    window.addEventListener("pointerup", onUp, { signal });
    window.addEventListener("pointercancel", onCancel, { signal });
    stop.current = end;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, driver: string) => {
    const delta = steps[event.key];
    if (delta === undefined || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const button = titleOf(event)?.querySelector<HTMLElement>("[popovertarget]");
    if (!button) return;
    event.preventDefault();
    change(stepProvider(shown, driver, delta));
    // The browser drops the focus of an element that moves.
    requestAnimationFrame(() => {
      button.focus();
      button.scrollIntoView({ block: "nearest" });
    });
  };

  const dropSide = (driver: string) => {
    if (drag?.to !== driver || drag.from === driver) return undefined;
    return shown.indexOf(drag.from) < shown.indexOf(driver) ? "after" : "before";
  };
  const sectionProps = (driver: string) => ({
    "data-driver": driver,
    "data-dragging": drag?.from === driver || undefined,
    "data-drop": dropSide(driver),
    onPointerDown: (event: PointerEvent<HTMLElement>) => onPointerDown(event, driver),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, driver),
  });
  return { ordered, sectionProps };
}
