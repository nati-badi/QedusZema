import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import { useBackButton } from "../hooks/useBackButton";

export interface ConfirmOptions {
  message: string;
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

type Listener = (req: PendingConfirm | null) => void;

let activeListener: Listener | null = null;
let currentPending: PendingConfirm | null = null;

/**
 * Opens the in-app styled confirmation sheet and resolves with true (confirmed)
 * or false (cancelled). Falls back to window.confirm only if no host is mounted.
 */
export function confirmAction(
  options: string | ConfirmOptions
): Promise<boolean> {
  const opts: ConfirmOptions =
    typeof options === "string" ? { message: options, danger: true } : options;

  if (!activeListener) {
    return Promise.resolve(window.confirm(opts.message));
  }

  // Cancel any previous pending dialog if one was somehow open
  if (currentPending) {
    currentPending.resolve(false);
    currentPending = null;
  }

  return new Promise<boolean>((resolve) => {
    currentPending = { ...opts, resolve };
    activeListener?.(currentPending);
  });
}

interface ConfirmDialogHostProps {
  t: Strings;
}

export function ConfirmDialogHost({ t }: ConfirmDialogHostProps) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const listener: Listener = (req) => setPending(req);
    activeListener = listener;
    if (currentPending) setPending(currentPending);
    return () => {
      if (activeListener === listener) activeListener = null;
    };
  }, []);

  const finish = (accepted: boolean) => {
    const req = currentPending;
    currentPending = null;
    setPending(null);
    if (req) req.resolve(accepted);
    const prev = prevFocusRef.current;
    prevFocusRef.current = null;
    if (prev && typeof prev.focus === "function") {
      requestAnimationFrame(() => prev.focus());
    }
  };

  useBackButton(Boolean(pending), () => finish(false), "confirm-dialog");

  useEffect(() => {
    if (!pending) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    requestAnimationFrame(() => cancelBtnRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pending]);

  if (!pending) return null;

  const isDanger = pending.danger !== false;
  const confirmLabel = pending.confirmLabel ?? (isDanger ? t.delete : t.save);
  const cancelLabel = pending.cancelLabel ?? t.cancel;

  return (
    <div
      class="confirm-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={pending.title ? "confirm-dialog-title" : undefined}
      aria-describedby="confirm-dialog-message"
      onClick={(e) => {
        if (e.target === e.currentTarget) finish(false);
      }}
    >
      <div class="confirm-card">
        {pending.title && (
          <h3 id="confirm-dialog-title" class="confirm-title">
            {pending.title}
          </h3>
        )}
        <p id="confirm-dialog-message" class="confirm-message">
          {pending.message}
        </p>
        <div class="confirm-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            class="secondary-btn"
            onClick={() => finish(false)}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            class={isDanger ? "danger-btn" : "primary-btn"}
            onClick={() => finish(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
