import { useEffect, useState } from "preact/hooks";
import type { Language, ThemeMode } from "../types";
import type { Strings } from "../i18n";
import type { AdminState } from "../hooks/useAdmin";
import { DEFAULT_GITHUB_REPO } from "../utils/githubPublish";

interface SettingsViewProps {
  t: Strings;
  profileName: string;
  onSaveProfileName: (name: string) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  reduceTransparency: boolean;
  onReduceTransparencyChange: (value: boolean) => void;
  onReplayTour: () => void;
  admin: AdminState;
}

const MIN_FONT = 15;
const MAX_FONT = 28;

export function SettingsView({
  t,
  profileName,
  onSaveProfileName,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  reduceTransparency,
  onReduceTransparencyChange,
  onReplayTour,
  admin,
}: SettingsViewProps) {
  const [nameInput, setNameInput] = useState(profileName);
  const [savedNotice, setSavedNotice] = useState(false);

  // Admin unlock form state
  const [tokenInput, setTokenInput] = useState("");
  const [repoInput, setRepoInput] = useState(DEFAULT_GITHUB_REPO);
  const [audioRepoInput, setAudioRepoInput] = useState("");
  const [audioBaseUrlInput, setAudioBaseUrlInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(profileName);
  }, [profileName]);

  const handleSaveName = (e: Event) => {
    e.preventDefault();
    onSaveProfileName(nameInput);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleUnlockAdmin = async (e: Event) => {
    e.preventDefault();
    setAdminError(null);
    setVerifying(true);
    try {
      const result = await admin.verifyAndUnlock({
        token: tokenInput,
        repo: repoInput.trim() || DEFAULT_GITHUB_REPO,
        audioRepo: audioRepoInput.trim() || undefined,
        audioBaseUrl: audioBaseUrlInput.trim() || undefined,
      });
      if (result.ok) {
        setTokenInput("");
      } else {
        setAdminError(result.error);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleRemoveAdmin = async () => {
    if (!window.confirm(t.confirmRemoveAdminKey)) return;
    await admin.removeAdminKey();
    setAdminError(null);
  };

  return (
    <main class="page-container settings-page">
      <div class="section-header">
        <h2 class="section-title">{t.settingsTitle}</h2>
      </div>

      {/* Profile */}
      <section class="settings-card">
        <h3 class="settings-card-title">{t.profileSection}</h3>
        <form class="form-field" onSubmit={handleSaveName}>
          <label class="field-label" for="settings-name-input">
            {t.profileNameLabel}
          </label>
          <div class="inline-form">
            <input
              id="settings-name-input"
              type="text"
              class="text-input"
              value={nameInput}
              onInput={(e) => setNameInput(e.currentTarget.value)}
              placeholder={t.profileNamePlaceholder}
              autocomplete="given-name"
              enterkeyhint="done"
            />
            <button type="submit" class="primary-btn compact" aria-live="polite">
              {savedNotice ? t.profileSaved : t.save}
            </button>
          </div>
          <span class="field-hint">{t.profileNameOptional}</span>
        </form>
      </section>

      {/* Appearance: Language, Theme, Text size */}
      <section class="settings-card">
        <h3 class="settings-card-title">{t.appearanceSection}</h3>

        <div class="settings-row">
          <span class="settings-label">{t.languageLabel}</span>
          <div class="segmented-control" role="group" aria-label={t.languageLabel}>
            <button
              type="button"
              class={`seg-btn ${language === "en" ? "active" : ""}`}
              onClick={() => onLanguageChange("en")}
            >
              English
            </button>
            <button
              type="button"
              class={`seg-btn ${language === "am" ? "active" : ""}`}
              onClick={() => onLanguageChange("am")}
            >
              አማርኛ
            </button>
          </div>
        </div>

        <div class="settings-row">
          <span class="settings-label">{t.themeLabel}</span>
          <div class="segmented-control" role="group" aria-label={t.themeLabel}>
            {(["auto", "light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                class={`seg-btn ${theme === mode ? "active" : ""}`}
                onClick={() => onThemeChange(mode)}
              >
                {mode === "auto"
                  ? t.themeAuto
                  : mode === "light"
                    ? t.themeLight
                    : t.themeDark}
              </button>
            ))}
          </div>
        </div>

        <div class="settings-row">
          <span class="settings-label">
            {t.textSize} ({fontSize}px)
          </span>
          <div class="text-size-controls">
            <button
              type="button"
              class="size-btn"
              disabled={fontSize <= MIN_FONT}
              onClick={() => onFontSizeChange(Math.max(MIN_FONT, fontSize - 2))}
              aria-label={t.decreaseTextSize}
            >
              A−
            </button>
            <button
              type="button"
              class="size-btn"
              disabled={fontSize >= MAX_FONT}
              onClick={() => onFontSizeChange(Math.min(MAX_FONT, fontSize + 2))}
              aria-label={t.increaseTextSize}
            >
              A+
            </button>
          </div>
        </div>

        <div class="settings-row">
          <label class="settings-label" for="reduce-transparency-toggle">
            {t.reduceTransparency}
          </label>
          <button
            id="reduce-transparency-toggle"
            type="button"
            role="switch"
            aria-checked={reduceTransparency}
            class={`switch-btn ${reduceTransparency ? "on" : ""}`}
            onClick={() => onReduceTransparencyChange(!reduceTransparency)}
          >
            <span class="switch-thumb" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Help & Tour */}
      <section class="settings-card">
        <h3 class="settings-card-title">{t.helpSection}</h3>
        <div class="help-items">
          <details class="help-item">
            <summary>{t.helpOfflineTitle}</summary>
            <p>{t.helpOfflineBody}</p>
          </details>
          <details class="help-item">
            <summary>{t.helpSeekTitle}</summary>
            <p>{t.helpSeekBody}</p>
          </details>
          <details class="help-item">
            <summary>{t.helpHomeScreenTitle}</summary>
            <p>{t.helpHomeScreenBody}</p>
          </details>
        </div>

        <button
          type="button"
          class="secondary-btn"
          onClick={onReplayTour}
        >
          {t.replayTour}
        </button>
      </section>

      {/* Admin (owner only) */}
      <section class="settings-card">
        <div class="admin-card-header">
          <h3 class="settings-card-title">{t.adminSection}</h3>
          <span class={`admin-status-badge ${admin.isAdmin ? "unlocked" : "locked"}`}>
            {admin.isAdmin ? t.adminUnlockedBadge : t.adminLockedBadge}
          </span>
        </div>

        {admin.isAdmin && admin.config ? (
          <div class="admin-unlocked-body">
            <p class="about-text">{t.adminConnectedRepo(admin.config.repo)}</p>
            {admin.audioRepoSizeMB !== null && (
              <p class="field-hint">
                {t.adminStorageUsage(admin.audioRepoSizeMB)}
              </p>
            )}
            {admin.audioRepoWarning && admin.audioRepoSizeMB !== null && (
              <div class="warning-banner" role="alert">
                {t.audioRepoWarning(admin.audioRepoSizeMB)}
              </div>
            )}
            <button
              type="button"
              class="danger-btn compact"
              onClick={() => void handleRemoveAdmin()}
            >
              {t.adminRemoveKey}
            </button>
          </div>
        ) : (
          <div class="admin-locked-body">
            <p class="about-text">{t.adminIntro}</p>

            <details class="help-item">
              <summary>{t.adminSetupTitle}</summary>
              <ol class="admin-steps-list">
                <li>{t.adminStep1}</li>
                <li>{t.adminStep2}</li>
                <li>{t.adminStep3}</li>
                <li>{t.adminStep4}</li>
                <li>{t.adminStep5}</li>
              </ol>
            </details>

            <form class="admin-unlock-form" onSubmit={(e) => void handleUnlockAdmin(e)}>
              <div class="form-field">
                <label class="field-label" for="admin-token-input">
                  {t.adminTokenLabel}
                </label>
                <input
                  id="admin-token-input"
                  type="password"
                  class="text-input"
                  value={tokenInput}
                  onInput={(e) => setTokenInput(e.currentTarget.value)}
                  placeholder={t.adminTokenPlaceholder}
                  autocomplete="off"
                  spellcheck={false}
                  disabled={verifying}
                />
              </div>

              <div class="form-field">
                <label class="field-label" for="admin-repo-input">
                  {t.adminRepoLabel}
                </label>
                <input
                  id="admin-repo-input"
                  type="text"
                  class="text-input"
                  value={repoInput}
                  onInput={(e) => setRepoInput(e.currentTarget.value)}
                  autocomplete="off"
                  spellcheck={false}
                  disabled={verifying}
                />
              </div>

              <details class="help-item">
                <summary>{t.adminAdvancedOptions}</summary>
                <div class="admin-advanced-fields">
                  <div class="form-field">
                    <label class="field-label" for="admin-audio-repo-input">
                      {t.adminAudioRepoLabel}
                    </label>
                    <input
                      id="admin-audio-repo-input"
                      type="text"
                      class="text-input"
                      value={audioRepoInput}
                      onInput={(e) => setAudioRepoInput(e.currentTarget.value)}
                      placeholder={t.adminAudioRepoPlaceholder}
                      autocomplete="off"
                      spellcheck={false}
                      disabled={verifying}
                    />
                  </div>
                  <div class="form-field">
                    <label class="field-label" for="admin-audio-url-input">
                      {t.adminAudioBaseUrlLabel}
                    </label>
                    <input
                      id="admin-audio-url-input"
                      type="url"
                      class="text-input"
                      value={audioBaseUrlInput}
                      onInput={(e) => setAudioBaseUrlInput(e.currentTarget.value)}
                      placeholder={t.adminAudioBaseUrlPlaceholder}
                      autocomplete="off"
                      spellcheck={false}
                      disabled={verifying}
                    />
                  </div>
                </div>
              </details>

              {adminError && (
                <p class="field-error" role="alert">
                  {adminError}
                </p>
              )}

              <button
                type="submit"
                class="primary-btn"
                disabled={verifying || !tokenInput.trim()}
              >
                {verifying ? t.adminVerifying : t.adminVerifyUnlock}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* About */}
      <section class="settings-card">
        <h3 class="settings-card-title">{t.aboutSection}</h3>
        <p class="about-text">{t.aboutDescription}</p>
        <p class="about-privacy">{t.aboutPrivacy}</p>
      </section>
    </main>
  );
}
