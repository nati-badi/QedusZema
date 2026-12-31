import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import type { ComponentChildren } from "preact";
import { useSheetSwipeDismiss } from "../hooks/useSheetSwipeDismiss";
import { useBackButton } from "../hooks/useBackButton";

export interface ActionSheetItem {
  id: string;
  label: string;
  detail?: string;
  icon: ComponentChildren;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
}

interface ActionSheetProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  closeLabel: string;
  hideCloseButton?: boolean;
  onClose: () => void;
  items?: ActionSheetItem[];
  dangerItems?: ActionSheetItem[];
  children?: ComponentChildren;
}

export function ActionSheet({
  isOpen,
  title,
  subtitle,
  closeLabel,
  hideCloseButton = true,
  onClose,
  items = [],
  dangerItems = [],
  children,
}: ActionSheetProps) {
  const sheetSwipe = useSheetSwipeDismiss(isOpen, onClose);
  useBackButton(isOpen, onClose, "action-sheet");

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") sheetSwipe.dismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, sheetSwipe.dismiss]);

  if (!isOpen) return null;

  return createPortal(
    <div
      class="player-backdrop action-sheet-backdrop"
      style={sheetSwipe.backdropStyle}
      role="dialog"
      aria-modal="true"
      aria-label={title || subtitle || closeLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) sheetSwipe.dismiss();
      }}
    >
      <div
        ref={sheetSwipe.sheetRef}
        class={`modal-sheet action-sheet ${sheetSwipe.sheetClassName}`}
        style={sheetSwipe.sheetStyle}
        onClickCapture={sheetSwipe.onClickCapture}
      >
        <div class="sheet-grabber" aria-hidden="true" />
        {(title || subtitle || !hideCloseButton) && (
          <div class="modal-sheet-header">
            <div class="action-sheet-heading">
              {title && <h3 class="modal-sheet-title">{title}</h3>}
              {subtitle && <p class="action-sheet-subtitle">{subtitle}</p>}
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                class="sheet-icon-btn"
                onClick={sheetSwipe.dismiss}
                aria-label={closeLabel}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        )}

        {children}

        {items.length > 0 && (
          <ul class="action-menu-list" role="menu">
            {items.map((item) => (
              <li key={item.id} role="none">
                <button
                  type="button"
                  role="menuitem"
                  class={`action-menu-row ${item.active ? "active" : ""}`}
                  disabled={item.disabled}
                  onClick={() => {
                    item.onClick();
                  }}
                >
                  <span class="action-menu-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span class="action-menu-label">{item.label}</span>
                  {item.detail && (
                    <span class="action-menu-detail">{item.detail}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {dangerItems.length > 0 && (
          <>
            <hr class="action-menu-divider" />
            <ul class="action-menu-list" role="menu">
              {dangerItems.map((item) => (
                <li key={item.id} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    class="action-menu-row danger"
                    disabled={item.disabled}
                    onClick={() => {
                      item.onClick();
                    }}
                  >
                    <span class="action-menu-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span class="action-menu-label">{item.label}</span>
                    {item.detail && (
                      <span class="action-menu-detail">{item.detail}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
