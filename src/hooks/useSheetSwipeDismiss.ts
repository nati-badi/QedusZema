import { useEffect, useRef, useState } from "preact/hooks";
import { haptic } from "../utils/haptics";

const DRAG_DEADZONE_PX = 8;
const DISMISS_DISTANCE_PX = 84;
const FLICK_VELOCITY = 0.45; // px/ms
const DISMISS_DURATION_MS = 240;

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest('[role="slider"], input, textarea, select, [contenteditable="true"]')
  );
}

function hasScrolledAncestor(target: EventTarget | null, boundary: HTMLElement): boolean {
  let el: Element | null = target instanceof Element ? target : null;
  while (el && el !== boundary) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return boundary.scrollTop > 0;
}

export function useSheetSwipeDismiss(isOpen: boolean, onClose: () => void) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [offsetY, setOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dismissing, setDismissing] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const dismissTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  // Reset visual state whenever sheet opens/closes
  useEffect(() => {
    setOffsetY(0);
    setDragging(false);
    setDismissing(false);
    suppressClickRef.current = false;
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  // Attach native non-passive touch listeners so inner scroll works naturally
  // and pulling down from scrollTop === 0 cleanly prevents overscroll/pull-to-refresh.
  useEffect(() => {
    const el = sheetRef.current;
    if (!isOpen || !el) return;

    let active = false;
    let locked = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let currentY = 0;

    const triggerDismiss = () => {
      haptic("light");
      setDragging(false);
      setDismissing(true);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
      dismissTimerRef.current = window.setTimeout(() => {
        dismissTimerRef.current = null;
        onCloseRef.current();
      }, DISMISS_DURATION_MS);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (isInteractiveTarget(e.target)) return;
      if (hasScrolledAncestor(e.target, el)) return;

      active = true;
      locked = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = performance.now();
      currentY = 0;
      suppressClickRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;

      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!locked) {
        if (Math.hypot(dx, dy) < DRAG_DEADZONE_PX) return;
        if (dy > 0 && dy > Math.abs(dx) * 1.15 && el.scrollTop <= 0) {
          locked = true;
          suppressClickRef.current = true;
          setDragging(true);
        } else {
          // User is scrolling content or swiping horizontally; let native scroll handle it
          active = false;
          return;
        }
      }

      if (e.cancelable) e.preventDefault();
      currentY = Math.max(0, dy);
      setOffsetY(currentY);
    };

    const onTouchEnd = () => {
      if (!active) return;
      active = false;
      if (!locked) return;
      locked = false;

      const dt = Math.max(1, performance.now() - startTime);
      const velocity = currentY / dt;

      if (
        currentY >= DISMISS_DISTANCE_PX ||
        (currentY >= 32 && velocity >= FLICK_VELOCITY)
      ) {
        triggerDismiss();
      } else {
        setDragging(false);
        setOffsetY(0);
      }
    };

    const onTouchCancel = () => {
      active = false;
      if (!locked) return;
      locked = false;
      setDragging(false);
      setOffsetY(0);
    };

    // Mouse drag support (e.g. desktop testing on grabber/header or non-interactive areas)
    let mouseActive = false;
    let mouseLocked = false;
    let mouseStartX = 0;
    let mouseStartY = 0;
    let mouseStartTime = 0;
    let mouseCurrentY = 0;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (isInteractiveTarget(e.target)) return;
      if (hasScrolledAncestor(e.target, el)) return;
      // On desktop, avoid interfering with text selection inside inputs/lists unless on grabber/header
      const targetEl = e.target instanceof Element ? e.target : null;
      if (
        targetEl &&
        !targetEl.closest(
          ".sheet-grabber, .modal-sheet-header, .full-player-header, .full-player-track"
        )
      ) {
        return;
      }

      mouseActive = true;
      mouseLocked = false;
      mouseStartX = e.clientX;
      mouseStartY = e.clientY;
      mouseStartTime = performance.now();
      mouseCurrentY = 0;
      suppressClickRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mouseActive) return;
      const dx = e.clientX - mouseStartX;
      const dy = e.clientY - mouseStartY;

      if (!mouseLocked) {
        if (Math.hypot(dx, dy) < DRAG_DEADZONE_PX) return;
        if (dy > 0 && dy > Math.abs(dx) * 1.15) {
          mouseLocked = true;
          suppressClickRef.current = true;
          setDragging(true);
        } else {
          mouseActive = false;
          return;
        }
      }

      mouseCurrentY = Math.max(0, dy);
      setOffsetY(mouseCurrentY);
    };

    const onMouseUp = () => {
      if (!mouseActive) return;
      mouseActive = false;
      if (!mouseLocked) return;
      mouseLocked = false;

      const dt = Math.max(1, performance.now() - mouseStartTime);
      const velocity = mouseCurrentY / dt;
      if (
        mouseCurrentY >= DISMISS_DISTANCE_PX ||
        (mouseCurrentY >= 32 && velocity >= FLICK_VELOCITY)
      ) {
        triggerDismiss();
      } else {
        setDragging(false);
        setOffsetY(0);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchCancel, { passive: true });
    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchCancel);
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isOpen]);

  const sheetClassName = `${dragging ? "is-sheet-dragging" : ""} ${
    dismissing ? "is-sheet-dismissing" : ""
  }`.trim();

  const dragProgress = Math.min(1, Math.max(0, offsetY / 320));

  const sheetStyle = dismissing
    ? { transform: "translate3d(0, 100%, 0) scale(0.92)", opacity: 0 }
    : offsetY > 0
    ? {
        transform: `translate3d(0, ${offsetY}px, 0) scale(${(1 - dragProgress * 0.07).toFixed(4)})`,
      }
    : undefined;

  const backdropStyle = dismissing
    ? { opacity: 0 }
    : offsetY > 0
    ? { opacity: Math.max(0.15, 1 - dragProgress * 0.85) }
    : undefined;

  const onClickCapture = (e: MouseEvent) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const triggerDismissAnimated = () => {
    if (dismissing) return;
    haptic("light");
    setDragging(false);
    setDismissing(true);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      onCloseRef.current();
    }, DISMISS_DURATION_MS);
  };

  return {
    sheetRef,
    sheetClassName,
    sheetStyle,
    backdropStyle,
    onClickCapture,
    dismiss: triggerDismissAnimated,
  };
}
