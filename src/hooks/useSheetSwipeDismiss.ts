import { useEffect, useRef, useState } from "preact/hooks";
import { haptic } from "../utils/haptics";

const DRAG_DEADZONE_PX = 6;
const DISMISS_DISTANCE_PX = 88;
const FLICK_VELOCITY = 0.42; // px/ms
const DISMISS_DURATION_MS = 280;
const MAX_RUBBER_UP_PX = 24;

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      '[role="slider"], input, textarea, select, [contenteditable="true"], .queue-drag-handle'
    )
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

function rubberBandUp(dy: number): number {
  if (dy >= 0) return dy;
  const pull = Math.abs(dy);
  return -Math.min(MAX_RUBBER_UP_PX, Math.pow(pull, 0.62));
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
  // and pulling down/up from scrollTop === 0 feels fluid with rubber-band physics.
  useEffect(() => {
    const el = sheetRef.current;
    if (!isOpen || !el) return;

    let active = false;
    let locked = false;
    let startX = 0;
    let startY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocity = 0;
    let currentY = 0;
    let startedOnHeader = false;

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

    const isHeaderHandle = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          ".sheet-grabber, .modal-sheet-header, .full-player-header, .full-player-track, .queue-now-bar, .queue-sheet-grabber-btn, .queue-sheet-header"
        )
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (isInteractiveTarget(e.target)) return;
      startedOnHeader = isHeaderHandle(e.target);
      if (!startedOnHeader && hasScrolledAncestor(e.target, el)) return;

      active = true;
      locked = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lastY = startY;
      lastTime = performance.now();
      velocity = 0;
      currentY = 0;
      suppressClickRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;

      const clientX = e.touches[0].clientX;
      const clientY = e.touches[0].clientY;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (!locked) {
        if (Math.hypot(dx, dy) < DRAG_DEADZONE_PX) return;
        const isVertical = Math.abs(dy) > Math.abs(dx) * 1.15;
        if (isVertical && (dy > 0 || startedOnHeader) && (startedOnHeader || el.scrollTop <= 0)) {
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
      const now = performance.now();
      const dt = now - lastTime;
      if (dt > 0) {
        const instantV = (clientY - lastY) / dt;
        velocity = velocity * 0.45 + instantV * 0.55;
      }
      lastY = clientY;
      lastTime = now;

      currentY = rubberBandUp(dy);
      setOffsetY(currentY);
    };

    const onTouchEnd = () => {
      if (!active) return;
      active = false;
      if (!locked) return;
      locked = false;

      if (
        currentY >= DISMISS_DISTANCE_PX ||
        (currentY >= 28 && velocity >= FLICK_VELOCITY)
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

    // Mouse drag support on grabber/header areas
    let mouseActive = false;
    let mouseLocked = false;
    let mouseStartX = 0;
    let mouseStartY = 0;
    let mouseLastY = 0;
    let mouseLastTime = 0;
    let mouseVelocity = 0;
    let mouseCurrentY = 0;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (isInteractiveTarget(e.target)) return;
      if (!isHeaderHandle(e.target)) return;

      mouseActive = true;
      mouseLocked = false;
      mouseStartX = e.clientX;
      mouseStartY = e.clientY;
      mouseLastY = e.clientY;
      mouseLastTime = performance.now();
      mouseVelocity = 0;
      mouseCurrentY = 0;
      suppressClickRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mouseActive) return;
      const dx = e.clientX - mouseStartX;
      const dy = e.clientY - mouseStartY;

      if (!mouseLocked) {
        if (Math.hypot(dx, dy) < DRAG_DEADZONE_PX) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          mouseLocked = true;
          suppressClickRef.current = true;
          setDragging(true);
        } else {
          mouseActive = false;
          return;
        }
      }

      const now = performance.now();
      const dt = now - mouseLastTime;
      if (dt > 0) {
        const instantV = (e.clientY - mouseLastY) / dt;
        mouseVelocity = mouseVelocity * 0.45 + instantV * 0.55;
      }
      mouseLastY = e.clientY;
      mouseLastTime = now;

      mouseCurrentY = rubberBandUp(dy);
      setOffsetY(mouseCurrentY);
    };

    const onMouseUp = () => {
      if (!mouseActive) return;
      mouseActive = false;
      if (!mouseLocked) return;
      mouseLocked = false;

      if (
        mouseCurrentY >= DISMISS_DISTANCE_PX ||
        (mouseCurrentY >= 28 && mouseVelocity >= FLICK_VELOCITY)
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

  const dragProgress = Math.min(1, Math.max(0, offsetY / 360));

  const sheetStyle = dismissing
    ? { transform: "translate3d(0, 102%, 0) scale(0.96)", opacity: 0 }
    : offsetY !== 0
    ? {
        transform: `translate3d(0, ${offsetY.toFixed(1)}px, 0) scale(${(
          1 -
          dragProgress * 0.04
        ).toFixed(4)})`,
      }
    : undefined;

  const backdropStyle = dismissing
    ? { opacity: 0 }
    : offsetY > 0
    ? { opacity: Math.max(0.12, 1 - dragProgress * 0.88) }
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
