"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from "react";

// Keep only UI choices for the lifetime of this document. Never write on the
// server or persist search terms to storage, the URL, or a user profile.
const choices = new Map<string, unknown>();
const observers = new Map<string, Set<() => void>>();

export function useTabState<T>(
  key: string,
  initial: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [fallback] = useState(() => initial);
  const read = useCallback(
    () => (choices.has(key) ? (choices.get(key) as T) : fallback),
    [key, fallback],
  );
  const subscribe = useCallback((notify: () => void) => {
    const listeners = observers.get(key) ?? new Set<() => void>();
    observers.set(key, listeners);
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
      if (!listeners.size) observers.delete(key);
    };
  }, [key]);
  const value = useSyncExternalStore(subscribe, read, () => fallback);
  const update = useCallback((next: SetStateAction<T>) => {
    const previous = read();
    const result = typeof next === "function"
      ? (next as (state: T) => T)(previous)
      : next;
    if (Object.is(previous, result)) return;
    choices.set(key, result);
    observers.get(key)?.forEach((notify) => notify());
  }, [key, read]);
  return [value, update];
}

type Origin = { link: HTMLAnchorElement; scrollTop: number; url: string };
let origin: Origin | undefined;

export function projectOrigin(pathname: string) {
  return origin?.link.isConnected && origin.link.pathname === pathname
    ? origin
    : undefined;
}

export function ProjectNavigation() {
  useEffect(() => {
    // Capture before the router changes the address. Safari doesn't
    // necessarily move focus to a link clicked with a pointer.
    function remember(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey ||
          event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[data-project-origin]");
      if (link && !link.target) {
        origin = { link, scrollTop: window.scrollY, url: location.href };
      }
    }
    document.addEventListener("click", remember, true);
    return () => {
      document.removeEventListener("click", remember, true);
      origin = undefined;
    };
  }, []);
  return null;
}
