import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

interface HoldSkipButtonProps {
  onTap: () => void;
  onHoldStep: () => void;
  onHoldStateChange?: (holding: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
  children: ComponentChildren;
}

const HOLD_DELAY_MS = 350;
const HOLD_REPEAT_MS = 350;

/**
 * Button that triggers `onTap` on a quick press, and repeatedly triggers
 * `onHoldStep` while held down (e.g. ±5s audio seek).
 */
export function HoldSkipButton({
  onTap,
  onHoldStep,
  onHoldStateChange,
  disabled = false,
  ariaLabel,
  className = "",
  children,
}: HoldSkipButtonProps) {
  const delayRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);
  const pointerActiveRef = useRef(false);

  const clearTimers = () => {
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (didHoldRef.current) {
      onHoldStateChange?.(false);
    }
  };

  useEffect(() => clearTimers, []);

  const handlePointerDown = (e: PointerEvent) => {
    if (disabled || e.button !== 0) return;
    pointerActiveRef.current = true;
    didHoldRef.current = false;

    delayRef.current = window.setTimeout(() => {
      didHoldRef.current = true;
      onHoldStateChange?.(true);
      onHoldStep();
      intervalRef.current = window.setInterval(() => {
        onHoldStep();
      }, HOLD_REPEAT_MS);
    }, HOLD_DELAY_MS);
  };

  const handlePointerUp = () => {
    if (!pointerActiveRef.current) return;
    const wasHold = didHoldRef.current;
    pointerActiveRef.current = false;
    clearTimers();
    didHoldRef.current = false;
    if (!wasHold && !disabled) {
      onTap();
    }
  };

  const handlePointerCancel = () => {
    if (!pointerActiveRef.current) return;
    pointerActiveRef.current = false;
    clearTimers();
    didHoldRef.current = false;
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onTap();
    }
  };

  return (
    <button
      type="button"
      class={`hold-skip-btn ${className}`}
      disabled={disabled}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}
