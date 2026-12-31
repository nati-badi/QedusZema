import { useEffect, useRef } from "preact/hooks";

interface StackEntry {
  token: string;
  onClose: () => void;
  poppedBySystem: boolean;
  url?: string;
}

let backTokenSeq = 0;
const overlayStack: StackEntry[] = [];
let historyDepth = 0;
let pendingHistoryPops = 0;
const pendingPushes: StackEntry[] = [];
const pendingAfterPopPushes: StackEntry[] = [];
let flushScheduled = false;
let ignoringPopCount = 0;
let listenerAttached = false;

function getCurrentHistoryState(): Record<string, unknown> {
  return window.history.state && typeof window.history.state === "object"
    ? (window.history.state as Record<string, unknown>)
    : {};
}

function applyPushes(entries: StackEntry[], replaceFirst: boolean) {
  let usedReplace = false;
  for (const entry of entries) {
    if (!overlayStack.includes(entry)) continue;
    const targetUrl = entry.url ?? window.location.href;
    const state = { ...getCurrentHistoryState(), __qzOverlay: entry.token };
    try {
      if (replaceFirst && !usedReplace) {
        usedReplace = true;
        window.history.replaceState(state, "", targetUrl);
      } else {
        window.history.pushState(state, "", targetUrl);
        historyDepth++;
      }
    } catch {
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) overlayStack.splice(idx, 1);
    }
  }
}

function handleGlobalPopState() {
  if (ignoringPopCount > 0) {
    ignoringPopCount--;
    if (ignoringPopCount === 0) {
      if (pendingAfterPopPushes.length > 0) {
        const pushes = pendingAfterPopPushes.splice(0);
        applyPushes(pushes, historyDepth >= 1);
      } else if (overlayStack.length > 0) {
        const top = overlayStack[overlayStack.length - 1];
        if (top.url) {
          try {
            window.history.replaceState(
              { ...getCurrentHistoryState(), __qzOverlay: top.token },
              "",
              top.url
            );
          } catch {
            // Ignore
          }
        }
      }
    }
    return;
  }

  if (overlayStack.length === 0) return;

  const activeToken =
    window.history.state && typeof window.history.state === "object"
      ? (window.history.state as { __qzOverlay?: string }).__qzOverlay
      : undefined;

  const top = overlayStack[overlayStack.length - 1];
  if (activeToken !== top.token) {
    overlayStack.pop();
    top.poppedBySystem = true;
    historyDepth = Math.max(0, historyDepth - 1);
    top.onClose();
  }
}

function ensureGlobalListener() {
  if (listenerAttached || typeof window === "undefined") return;
  window.addEventListener("popstate", handleGlobalPopState);
  listenerAttached = true;
}

function scheduleFlush() {
  if (flushScheduled) return;
  flushScheduled = true;
  queueMicrotask(() => {
    flushScheduled = false;
    const pops = pendingHistoryPops;
    pendingHistoryPops = 0;
    const pushes = pendingPushes.splice(0);

    if (pushes.length === 0 && pops === 0) return;

    if (pushes.length === 0) {
      const actual = Math.min(pops, historyDepth);
      if (actual <= 0) return;
      historyDepth -= actual;
      ignoringPopCount++;
      try {
        window.history.go(-actual);
      } catch {
        ignoringPopCount = Math.max(0, ignoringPopCount - 1);
      }
      return;
    }

    if (pops === 0) {
      applyPushes(pushes, false);
      return;
    }

    // Both closes and opens happened in the same commit (regardless of effect order).
    // Reuse one closed history slot via replaceState, and only go back for any extra closes.
    if (pops === 1 && historyDepth >= 1) {
      applyPushes(pushes, true);
      return;
    }

    const extraPops = Math.min(pops - 1, Math.max(0, historyDepth - 1));
    if (extraPops > 0) {
      historyDepth -= extraPops;
      ignoringPopCount++;
      pendingAfterPopPushes.push(...pushes);
      try {
        window.history.go(-extraPops);
      } catch {
        ignoringPopCount = Math.max(0, ignoringPopCount - 1);
        const fallback = pendingAfterPopPushes.splice(0);
        applyPushes(fallback, historyDepth >= 1);
      }
    } else {
      applyPushes(pushes, historyDepth >= 1);
    }
  });
}

/**
 * Integrates a modal, sheet, or sub-view with the browser/Android Back button
 * and iOS edge-swipe back gesture using a single LIFO stack.
 *
 * - Both opens and closes are batched into a single microtask flush so effect
 *   execution order between parent and child components never causes a closing
 *   overlay's history.go(-1) to pop a newly opened overlay (e.g. FullPlayer -> LyricsView).
 * - When one overlay closes and another opens in the same render, the new overlay
 *   reuses the history slot via replaceState instead of racing with history.back().
 * - When multiple overlays close in the same render, their history entries are
 *   popped in a single history.go(-N) call.
 */
export function useBackButton(
  isOpen: boolean,
  onClose: () => void,
  id: string,
  url?: string
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const urlRef = useRef(url);
  urlRef.current = url;
  const entryRef = useRef<StackEntry | null>(null);

  useEffect(() => {
    if (entryRef.current) {
      entryRef.current.url = url;
    }
  }, [url]);

  useEffect(() => {
    if (!isOpen) return;

    ensureGlobalListener();

    const token = `${id}-${++backTokenSeq}`;
    const entry: StackEntry = {
      token,
      onClose: () => onCloseRef.current(),
      poppedBySystem: false,
      url: urlRef.current,
    };
    entryRef.current = entry;
    overlayStack.push(entry);
    pendingPushes.push(entry);
    scheduleFlush();

    return () => {
      entryRef.current = null;
      if (entry.poppedBySystem) return;
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
        const pendingIdx = pendingPushes.indexOf(entry);
        if (pendingIdx !== -1) {
          pendingPushes.splice(pendingIdx, 1);
          return;
        }
        const afterPopIdx = pendingAfterPopPushes.indexOf(entry);
        if (afterPopIdx !== -1) {
          pendingAfterPopPushes.splice(afterPopIdx, 1);
          return;
        }
        pendingHistoryPops++;
        scheduleFlush();
      }
    };
  }, [isOpen, id]);
}
