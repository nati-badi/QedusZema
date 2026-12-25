import { useEffect, useRef, useState } from "preact/hooks";
import { haptic } from "../utils/haptics";

const DEADZONE_PX = 10;
const TRIGGER_PULL_PX = 56;
const MAX_PULL_PX = 84;

function shouldIgnorePullTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      '.mini-player, .alpha-rail, input, textarea, select, [role="slider"], [role="dialog"], .action-sheet, .modal-backdrop'
    )
  ) {
    return true;
  }
  let el: Element | null = target;
  while (el && el !== document.body) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

export function usePullToRefresh(
  enabled: boolean,
  onRefresh: () => Promise<void>
) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const refreshingRef = useRef(refreshing);
  refreshingRef.current = refreshing;

  useEffect(() => {
    if (!enabled) {
      setPullDistance(0);
      return;
    }

    let active = false;
    let locked = false;
    let startX = 0;
    let startY = 0;
    let currentPull = 0;
    let crossedThreshold = false;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 0) return;
      if (shouldIgnorePullTarget(e.target)) return;

      active = true;
      locked = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      currentPull = 0;
      crossedThreshold = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;

      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!locked) {
        if (Math.hypot(dx, dy) < DEADZONE_PX) return;
        if (dy > 0 && dy > Math.abs(dx) * 1.4 && window.scrollY <= 0) {
          locked = true;
        } else {
          active = false;
          return;
        }
      }

      if (e.cancelable) e.preventDefault();
      currentPull = Math.min(MAX_PULL_PX, Math.max(0, dy * 0.45));
      if (!crossedThreshold && currentPull >= TRIGGER_PULL_PX) {
        crossedThreshold = true;
        haptic("medium");
      } else if (crossedThreshold && currentPull < TRIGGER_PULL_PX) {
        crossedThreshold = false;
      }
      setPullDistance(currentPull);
    };

    const onTouchEnd = () => {
      if (!active) return;
      active = false;
      if (!locked) return;
      locked = false;

      if (currentPull >= TRIGGER_PULL_PX) {
        setRefreshing(true);
        setPullDistance(TRIGGER_PULL_PX);
        const started = performance.now();
        void Promise.resolve(onRefreshRef.current())
          .catch(() => {})
          .finally(() => {
            const elapsed = performance.now() - started;
            const remaining = Math.max(0, 420 - elapsed);
            window.setTimeout(() => {
              haptic("success");
              setRefreshing(false);
              setPullDistance(0);
            }, remaining);
          });
      } else {
        setPullDistance(0);
      }
    };

    const onTouchCancel = () => {
      active = false;
      locked = false;
      if (!refreshingRef.current) setPullDistance(0);
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchCancel, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [enabled]);

  return {
    pullDistance,
    refreshing,
    ready: pullDistance >= TRIGGER_PULL_PX,
  };
}
