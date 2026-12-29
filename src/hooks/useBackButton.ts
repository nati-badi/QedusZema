import { useEffect, useRef } from "preact/hooks";

interface StackEntry {
  token: string;
  onClose: () => void;
}

let backTokenSeq = 0;
const overlayStack: StackEntry[] = [];
let pendingBacks = 0;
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
    top.onClose();
  }
}

function ensureGlobalListener() {
  if (listenerAttached || typeof window === "undefined") return;
  window.addEventListener("popstate", handleGlobalPopState);
  listenerAttached = true;
}

function schedulePendingBack() {
  pendingBacks++;
  queueMicrotask(() => {
    if (pendingBacks <= 0) return;
    pendingBacks--;
    ignoringPopCount++;
    try {
      window.history.back();
    } catch {
      ignoringPopCount = Math.max(0, ignoringPopCount - 1);
    }
  });
}

/**
 * Integrates a modal, sheet, or sub-view with the browser/Android Back button
 * and iOS edge-swipe back gesture using a single LIFO stack.
 *
 * When one overlay closes and another opens in the same render (e.g. ActionSheet
 * opening AddToPlaylistSheet or MuzmurEditor), the new overlay reuses the
 * history slot via replaceState instead of racing with an async history.back().
 */
export function useBackButton(
  isOpen: boolean,
  onClose: () => void,
  id: string
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    ensureGlobalListener();

    const token = `${id}-${++backTokenSeq}`;
    const entry: StackEntry = {
      token,
      onClose: () => onCloseRef.current(),
    };
    overlayStack.push(entry);

    try {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      if (pendingBacks > 0) {
        pendingBacks--;
        window.history.replaceState(
          { ...currentState, __qzOverlay: token },
          "",
          window.location.href
        );
      } else {
        window.history.pushState(
          { ...currentState, __qzOverlay: token },
          "",
          window.location.href
        );
      }
    } catch {
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) overlayStack.splice(idx, 1);
      return;
    }

    return () => {
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
        const currentToken =
          window.history.state && typeof window.history.state === "object"
            ? (window.history.state as { __qzOverlay?: string }).__qzOverlay
            : undefined;
        if (currentToken === token) {
          schedulePendingBack();
        }
      }
    };
  }, [isOpen, id]);
}
