import type { ComponentChildren } from "preact";
import type { Strings } from "../i18n";
import { Logo } from "./Logo";

interface TopBarProps {
  t: Strings;
  showBack: boolean;
  onBack: () => void;
  title?: string;
  rightActions?: ComponentChildren;
}

export function TopBar({
  t,
  showBack,
  onBack,
  title,
  rightActions,
}: TopBarProps) {
  return (
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="top-bar-left">
          {showBack ? (
            <button
              type="button"
              class="top-bar-back-btn"
              onClick={onBack}
              aria-label={t.back}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
              <span>{t.back}</span>
            </button>
          ) : (
            <div class="brand">
              <h1 class="brand-title">
                <Logo size="sm" label={title ?? t.appName} />
              </h1>
            </div>
          )}
        </div>

        {showBack && title && (
          <span class="top-bar-center-title">{title}</span>
        )}

        <div class="top-bar-actions">{rightActions}</div>
      </div>
    </header>
  );
}
