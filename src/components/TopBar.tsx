import type { Language, ThemeMode } from "../types";
import type { Strings } from "../i18n";
import { Logo } from "./Logo";

interface TopBarProps {
  t: Strings;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  showBack: boolean;
  onBack: () => void;
}

const THEME_ORDER: ThemeMode[] = ["auto", "light", "dark"];

export function TopBar({
  t,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
  showBack,
  onBack,
}: TopBarProps) {
  const nextTheme = () => {
    const idx = THEME_ORDER.indexOf(theme);
    onThemeChange(THEME_ORDER[(idx + 1) % THEME_ORDER.length]);
  };

  const themeLabel =
    theme === "auto"
      ? t.themeAuto
      : theme === "light"
        ? t.themeLight
        : t.themeDark;

  return (
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="top-bar-left">
          {showBack ? (
            <button
              type="button"
              class="icon-text-btn"
              onClick={onBack}
              aria-label={t.back}
            >
              <svg
                width="20"
                height="20"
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
              <Logo size={30} />
              <h1 class="brand-title">{t.appName}</h1>
            </div>
          )}
        </div>

        <div class="top-bar-actions">
          <button
            type="button"
            class="pill-toggle"
            onClick={nextTheme}
            aria-label={`${t.themeLabel}: ${themeLabel}`}
            title={`${t.themeLabel}: ${themeLabel}`}
          >
            <span class="pill-toggle-icon" aria-hidden="true">
              {theme === "light" ? "☀" : theme === "dark" ? "☾" : "◐"}
            </span>
            <span>{themeLabel}</span>
          </button>

          <button
            type="button"
            class="pill-toggle"
            onClick={() => onLanguageChange(language === "en" ? "am" : "en")}
            aria-label={`${t.languageLabel}: ${language === "en" ? "English" : "አማርኛ"}`}
            title={t.languageLabel}
          >
            {language === "en" ? "አማ" : "EN"}
          </button>
        </div>
      </div>
    </header>
  );
}
