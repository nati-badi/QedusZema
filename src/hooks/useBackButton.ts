import { useEffect, useRef } from "preact/hooks";

interface StackEntry {
  token: string;
  onClose: () => void;
  poppedBySystem: boolean;
}

let backTokenSeq = 0;
const overlayStack: StackEntry[] = [];
let historyDepth = 0;
let pendingHistoryPops = 0;
let flushScheduled = false;
let ignoringPopCount = 0;
let listenerAttached = false;

function handleGlobalPopState() {
  if (ignoringPopCount > 0) {
    ignoringPopCount--;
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

function schedulePendingBack() {
  pendingHistoryPops++;
  if (flushScheduled) return;
  flushScheduled = true;
  queueMicrotask(() => {
    flushScheduled = false;
    const count = pendingHistoryPops;
    pendingHistoryPops = 0;
    if (count <= 0) return;
    const actual = Math.min(count, historyDepth);
    if (actual <= 0) return;
    historyDepth -= actual;
    ignoringPopCount++;
    try {
      window.history.go(-actual);
    } catch {
      ignoringPopCount = Math.max(0, ignoringPopCount - 1);
    }
  });
}

/**
 * Integrates a modal, sheet, or sub-view with the browser/Android Back button
 * and iOS edge-swipe back gesture using a single LIFO stack.
 *
 * - When one overlay closes and another opens in the same render (e.g. ActionSheet
 *   opening AddToPlaylistSheet, MuzmurEditor, or LyricsView), the new overlay
 *   reuses the history slot via replaceState instead of racing with history.back().
 * - When multiple overlays close in the same render (e.g. switching tabs or
 *   publishing), their history entries are popped in a single history.go(-N) call.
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

  useEffect(() => {
    if (!isOpen) return;

    ensureGlobalListener();

    const token = `${id}-${++backTokenSeq}`;
    const entry: StackEntry = {
      token,
      onClose: () => onCloseRef.current(),
      poppedBySystem: false,
    };
    overlayStack.push(entry);

    const targetUrl = urlRef.current ?? window.location.href;

    try {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      if (pendingHistoryPops === 1) {
        pendingHistoryPops = 0;
        window.history.replaceState(
          { ...currentState, __qzOverlay: token },
          "",
          targetUrl
        );
      } else {
        window.history.pushState(
          { ...currentState, __qzOverlay: token },
          "",
          targetUrl
        );
        historyDepth++;
      }
    } catch {
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) overlayStack.splice(idx, 1);
      return;
    }

    return () => {
      if (entry.poppedBySystem) return;
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
        schedulePendingBack();
      }
    };
  }, [isOpen, id]);
}
