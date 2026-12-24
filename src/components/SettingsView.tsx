import { useEffect, useState } from "preact/hooks";
import type { Language, ThemeMode } from "../types";
import type { Strings } from "../i18n";
import type { AdminState } from "../hooks/useAdmin";
import type { DownloadsState } from "../hooks/useDownloads";
import { DEFAULT_GITHUB_REPO } from "../utils/githubPublish";
import { formatBytes } from "../utils/db";
import { TopBar } from "./TopBar";

export type SettingsSectionId =
  | "profile"
  | "appearance"
  | "downloads"
  | "help"
  | "admin";

interface SettingsViewProps {
  t: Strings;
  activeSection: SettingsSectionId | null;
  onSelectSection: (section: SettingsSectionId | null) => void;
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
  downloads: DownloadsState;
  isOnline: boolean;
  onReplayTour: () => void;
  admin: AdminState;
}

const MIN_FONT = 15;
const MAX_FONT = 28;

export function SettingsView({
  t,
  activeSection,
  onSelectSection,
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
  downloads,
  isOnline,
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

  // Audio stash management state (when admin is unlocked)
  const [newStashRepo, setNewStashRepo] = useState("");
  const [newStashBaseUrl, setNewStashBaseUrl] = useState("");
  const [stashBusy, setStashBusy] = useState(false);
  const [stashError, setStashError] = useState<string | null>(null);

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

  const handleAddStashRepo = async (e: Event) => {
    e.preventDefault();
    if (!newStashRepo.trim()) return;
    setStashError(null);
    setStashBusy(true);
    try {
      const res = await admin.addAudioRepo({
        repo: newStashRepo.trim(),
        baseUrl: newStashBaseUrl.trim() || undefined,
        makeActive: true,
      });
      if (res.ok) {
        setNewStashRepo("");
        setNewStashBaseUrl("");
      } else {
        setStashError(res.error);
      }
    } finally {
      setStashBusy(false);
    }
  };

  const handleSetActiveStash = async (repoSlug: string | null) => {
    setStashError(null);
    setStashBusy(true);
    try {
      const res = await admin.setActiveAudioRepo(repoSlug);
      if (!res.ok) setStashError(res.error);
    } finally {
      setStashBusy(false);
    }
  };

  const handleRemoveStash = async (repoSlug: string) => {
    if (!window.confirm(t.confirmRemoveAudioStash(repoSlug))) return;
    setStashError(null);
    setStashBusy(true);
    try {
      const res = await admin.removeAudioRepo(repoSlug);
      if (!res.ok) setStashError(res.error);
    } finally {
      setStashBusy(false);
    }
  };

  const handleDeleteAllDownloads = async () => {
    if (!window.confirm(t.confirmDeleteAllDownloads)) return;
    await downloads.deleteAllDownloads();
  };

  // ===== SUB-PAGES =====
  if (activeSection === "profile") {
    return (
      <>
        <TopBar
          t={t}
          showBack={true}
          title={t.profileSection}
          onBack={() => onSelectSection(null)}
        />
        <main class="page-container settings-page">
          <section class="settings-card">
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
        </main>
      </>
    );
  }

  if (activeSection === "appearance") {
    return (
      <>
        <TopBar
          t={t}
          showBack={true}
          title={t.appearanceSection}
          onBack={() => onSelectSection(null)}
        />
        <main class="page-container settings-page">
          <section class="settings-card">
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
        </main>
      </>
    );
  }

  if (activeSection === "downloads") {
    const allDone =
      downloads.totalAudioCount > 0 &&
      downloads.downloadedCount >= downloads.totalAudioCount;

    return (
      <>
        <TopBar
          t={t}
          showBack={true}
          title={t.downloadsSection}
          onBack={() => onSelectSection(null)}
        />
        <main class="page-container settings-page">
          <section class="settings-card">
            <p class="about-text">
              {t.downloadedSummary(
                downloads.downloadedCount,
                downloads.totalAudioCount,
                formatBytes(downloads.downloadedBytes)
              )}
            </p>

            {downloads.batch.active ? (
              <div class="settings-stack">
                <p class="field-hint">
                  {t.downloadingAll(
                    downloads.batch.completed,
                    downloads.batch.total
                  )}
                </p>
                <button
                  type="button"
                  class="secondary-btn"
                  onClick={downloads.cancelDownloadAll}
                >
                  {t.cancel}
                </button>
              </div>
            ) : allDone ? (
              <p class="field-hint">{t.allDownloaded}</p>
            ) : (
              <button
                type="button"
                class="primary-btn"
                disabled={!isOnline || downloads.totalAudioCount === 0}
                onClick={() => void downloads.downloadAll()}
              >
                {t.downloadAll(formatBytes(downloads.remainingBytes))}
              </button>
            )}

            {downloads.downloadedCount > 0 && (
              <>
                <hr class="action-menu-divider" />
                <button
                  type="button"
                  class="danger-btn compact"
                  onClick={() => void handleDeleteAllDownloads()}
                >
                  {t.deleteAllDownloads}
                </button>
              </>
            )}
          </section>
        </main>
      </>
    );
  }

  if (activeSection === "help") {
    return (
      <>
        <TopBar
          t={t}
          showBack={true}
          title={t.helpSection}
          onBack={() => onSelectSection(null)}
        />
        <main class="page-container settings-page">
          <section class="settings-card">
            <div class="help-items">
              <details class="help-item">
                <summary>{t.helpOfflineTitle}</summary>
                <p>{t.helpOfflineBody}</p>
              </details>
              <details class="help-item">
                <summary>{t.helpDownloadingTitle}</summary>
                <p>{t.helpDownloadingBody}</p>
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

          <section class="settings-card">
            <h3 class="settings-card-title">{t.aboutSection}</h3>
            <p class="about-text">{t.aboutDescription}</p>
            <p class="about-privacy">{t.aboutPrivacy}</p>
          </section>
        </main>
      </>
    );
  }

  if (activeSection === "admin") {
    return (
      <>
        <TopBar
          t={t}
          showBack={true}
          title={t.adminSection}
          onBack={() => onSelectSection(null)}
        />
        <main class="page-container settings-page">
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

                <hr class="action-menu-divider" />

                <div class="audio-stash-section">
                  <h4 class="audio-stash-title">{t.audioStashTitle}</h4>
                  <p class="field-hint">{t.audioStashHint}</p>

                  <div class="audio-stash-list">
                    <div
                      class={`audio-stash-item ${admin.activeAudioRepo === null ? "is-active" : ""}`}
                    >
                      <div class="audio-stash-item-main">
                        <div class="audio-stash-repo-row">
                          <span class="audio-stash-repo-name">
                            {t.audioStashMainRepo}
                          </span>
                          {admin.activeAudioRepo === null && (
                            <span class="audio-stash-active-badge">
                              {t.audioStashActiveBadge}
                            </span>
                          )}
                        </div>
                        {admin.mainRepoSizeMB !== null && (
                          <span class="audio-stash-meta">
                            {t.audioStashSizeLabel(admin.mainRepoSizeMB)}
                          </span>
                        )}
                      </div>
                      {admin.activeAudioRepo !== null && (
                        <button
                          type="button"
                          class="secondary-btn compact"
                          disabled={stashBusy || !isOnline}
                          onClick={() => void handleSetActiveStash(null)}
                        >
                          {t.audioStashSetActive}
                        </button>
                      )}
                    </div>

                    {admin.audioRepos.map((item) => {
                      const isActive =
                        admin.activeAudioRepo !== null &&
                        admin.activeAudioRepo.toLowerCase() ===
                          item.repo.toLowerCase();
                      return (
                        <div
                          key={item.repo}
                          class={`audio-stash-item ${isActive ? "is-active" : ""} ${item.warn ? "is-warn" : ""}`}
                        >
                          <div class="audio-stash-item-main">
                            <div class="audio-stash-repo-row">
                              <span class="audio-stash-repo-name">{item.repo}</span>
                              {isActive && (
                                <span class="audio-stash-active-badge">
                                  {t.audioStashActiveBadge}
                                </span>
                              )}
                            </div>
                            <span class="audio-stash-meta">
                              {!item.accessible
                                ? t.audioStashNoAccess
                                : item.sizeMB !== null
                                  ? t.audioStashSizeLabel(item.sizeMB)
                                  : "…"}
                            </span>
                          </div>
                          <div class="audio-stash-actions">
                            {!isActive && item.accessible && (
                              <button
                                type="button"
                                class="secondary-btn compact"
                                disabled={stashBusy || !isOnline}
                                onClick={() => void handleSetActiveStash(item.repo)}
                              >
                                {t.audioStashSetActive}
                              </button>
                            )}
                            <button
                              type="button"
                              class="ghost-btn compact"
                              disabled={stashBusy || !isOnline}
                              onClick={() => void handleRemoveStash(item.repo)}
                            >
                              {t.audioStashRemove}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    class="audio-stash-add-form"
                    onSubmit={(e) => void handleAddStashRepo(e)}
                  >
                    <p class="field-label">{t.audioStashAddTitle}</p>
                    <input
                      type="text"
                      class="text-input"
                      value={newStashRepo}
                      onInput={(e) => setNewStashRepo(e.currentTarget.value)}
                      placeholder="owner/audio-repo-2"
                      autocomplete="off"
                      spellcheck={false}
                      disabled={stashBusy || !isOnline}
                    />
                    <input
                      type="url"
                      class="text-input"
                      value={newStashBaseUrl}
                      onInput={(e) => setNewStashBaseUrl(e.currentTarget.value)}
                      placeholder={t.adminAudioBaseUrlPlaceholder}
                      autocomplete="off"
                      spellcheck={false}
                      disabled={stashBusy || !isOnline}
                    />
                    {stashError && (
                      <p class="field-error" role="alert">
                        {stashError}
                      </p>
                    )}
                    <button
                      type="submit"
                      class="primary-btn compact"
                      disabled={stashBusy || !isOnline || !newStashRepo.trim()}
                    >
                      {stashBusy ? t.audioStashAdding : t.audioStashAddBtn}
                    </button>
                  </form>
                </div>

                <hr class="action-menu-divider" />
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
        </main>
      </>
    );
  }

  // ===== MAIN SETTINGS GROUPED INDEX =====
  const sections: {
    id: SettingsSectionId;
    title: string;
    subtitle: string;
    badge?: string;
    icon: preact.JSX.Element;
  }[] = [
    {
      id: "profile",
      title: t.profileSection,
      subtitle: profileName || t.settingsProfileSub,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    {
      id: "appearance",
      title: t.appearanceSection,
      subtitle: t.settingsAppearanceSub,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      ),
    },
    {
      id: "downloads",
      title: t.downloadsSection,
      subtitle:
        downloads.downloadedCount > 0
          ? `${downloads.downloadedCount} / ${downloads.totalAudioCount} · ${formatBytes(downloads.downloadedBytes)}`
          : t.settingsDownloadsSub,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      ),
    },
    {
      id: "help",
      title: t.helpSection,
      subtitle: t.settingsHelpSub,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
    },
    {
      id: "admin",
      title: t.adminSection,
      subtitle: t.settingsAdminSub,
      badge: admin.isAdmin ? t.adminUnlockedBadge : undefined,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      ),
    },
  ];

  return (
    <main class="page-container settings-page">
      <div class="section-header">
        <h2 class="section-title">{t.settingsTitle}</h2>
      </div>

      <ul class="settings-group-list" role="list">
        {sections.map((sec) => (
          <li key={sec.id}>
            <button
              type="button"
              class="settings-nav-row"
              onClick={() => onSelectSection(sec.id)}
            >
              <span class="settings-nav-icon" aria-hidden="true">
                {sec.icon}
              </span>
              <span class="settings-nav-text">
                <span class="settings-nav-title">{sec.title}</span>
                <span class="settings-nav-sub">{sec.subtitle}</span>
              </span>
              {sec.badge && (
                <span class="admin-status-badge unlocked">{sec.badge}</span>
              )}
              <svg
                class="row-chevron"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
