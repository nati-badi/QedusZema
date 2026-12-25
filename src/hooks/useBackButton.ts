import { useEffect, useRef } from "preact/hooks";

let backTokenSeq = 0;

/**
 * Integrates a modal, sheet, or sub-view with the browser/Android Back button
 * and iOS edge-swipe back gesture without interfering with hash routes.
 */
export function useBackButton(
  isOpen: boolean,
  onClose: () => void,
  id: string
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const pushedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const token = `${id}-${++backTokenSeq}`;
    pushedTokenRef.current = token;

    try {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      window.history.pushState(
        { ...currentState, __qzOverlay: token },
        "",
        window.location.href
      );
    } catch {
      pushedTokenRef.current = null;
      return;
    }

    const onPopState = () => {
      const activeToken =
        window.history.state && typeof window.history.state === "object"
          ? (window.history.state as { __qzOverlay?: string }).__qzOverlay
          : undefined;
      if (pushedTokenRef.current === token && activeToken !== token) {
        pushedTokenRef.current = null;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
      if (pushedTokenRef.current === token) {
        pushedTokenRef.current = null;
        const currentToken =
          window.history.state && typeof window.history.state === "object"
            ? (window.history.state as { __qzOverlay?: string }).__qzOverlay
            : undefined;
        if (currentToken === token) {
          try {
            window.history.back();
          } catch {
            // Ignore
          }
        }
      }
    };
  }, [isOpen, id]);
}
