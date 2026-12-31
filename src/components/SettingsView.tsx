import { useRef, useState } from "preact/hooks";
import type { AmharicFont, Language, ThemeMode } from "../types";
import type { Strings } from "../i18n";
import { TextSizeControl } from "./TextSizeControl";
import type { AdminState } from "../hooks/useAdmin";
import type { DownloadsState } from "../hooks/useDownloads";
import type { ImportBackupResult, UserBackupPayload } from "../hooks/useUserData";
import { DEFAULT_GITHUB_REPO } from "../utils/githubPublish";
import { formatBytes } from "../utils/db";
import { TopBar } from "./TopBar";
import { confirmAction } from "./ConfirmDialog";

export type SettingsSectionId =
  | "appearance"
  | "downloads"
  | "help"
  | "admin";

interface SettingsViewProps {
  t: Strings;
  activeSection: SettingsSectionId | null;
  onSelectSection: (section: SettingsSectionId | null) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  amharicFont: AmharicFont;
  onAmharicFontChange: (font: AmharicFont) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  downloads: DownloadsState;
  isOnline: boolean;
  admin: AdminState;
  onExportBackup: () => UserBackupPayload;
  onImportBackup: (raw: unknown) => Promise<ImportBackupResult>;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
}


export function SettingsView({
  t,
  activeSection,
  onSelectSection,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
  amharicFont,
  onAmharicFontChange,
  fontSize,
  onFontSizeChange,
  downloads,
  isOnline,
  admin,
  onExportBackup,
  onImportBackup,
  canInstallApp,
  onInstallApp,
}: SettingsViewProps) {
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const handleExportBackup = () => {
    const payload = onExportBackup();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qedus-zema-backup-${date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBackupNotice({
      kind: "ok",
      text:
        language === "am"
          ? `${payload.favorites.length} ተወዳጆች እና ${payload.playlists.length} ዝርዝሮች ተቀምጠዋል።`
          : `Exported ${payload.favorites.length} favorites and ${payload.playlists.length} playlists.`,
    });
  };

  const handleImportBackupFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await onImportBackup(parsed);
      if (res.ok) {
        setBackupNotice({
          kind: "ok",
          text:
            language === "am"
              ? `${res.favoritesAdded} ተወዳጆች እና ${res.playlistsAdded} ዝርዝሮች ተጨምረዋል።`
              : `Imported ${res.favoritesAdded} new favorites and ${res.playlistsAdded} playlists.`,
        });
      } else {
        setBackupNotice({ kind: "error", text: res.error });
      }
    } catch {
      setBackupNotice({
        kind: "error",
        text:
          language === "am"
            ? "የፋይሉ ቅርጸት ትክክል አይደለም።"
            : "Could not read backup file. Please choose a valid JSON backup.",
      });
    }
  };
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
    if (!(await confirmAction({ message: t.confirmRemoveAdminKey, confirmLabel: t.delete, danger: true }))) return;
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
    if (!(await confirmAction({ message: t.confirmRemoveAudioStash(repoSlug), confirmLabel: t.delete, danger: true }))) return;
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
    if (!(await confirmAction({ message: t.confirmDeleteAllDownloads, confirmLabel: t.delete, danger: true }))) return;
    await downloads.deleteAllDownloads();
  };

  // ===== SUB-PAGES =====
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

            <div class="appearance-typo-card">
              <div class="appearance-typo-section">
                <div class="text-size-picker-head">
                  <span class="text-size-picker-label">{t.themeLabel}</span>
                  <span class="text-size-picker-value">
                    {theme === "auto"
                      ? t.themeAuto
                      : theme === "light"
                      ? t.themeLight
                      : theme === "dark"
                      ? t.themeDark
                      : theme === "rose"
                      ? t.themeRose
                      : t.themeMidnight}
                  </span>
                </div>
                <div class="theme-card-grid" role="group" aria-label={t.themeLabel}>
                  {(
                    [
                      {
                        mode: "auto",
                        label: t.themeAuto,
                        bg: "linear-gradient(135deg, #F7F4EE 50%, #121110 50%)",
                        surface: "linear-gradient(135deg, #FFFFFF 50%, #1B1917 50%)",
                        accent: "#D4A44C",
                      },
                      {
                        mode: "light",
                        label: t.themeLight,
                        bg: "#F7F4EE",
                        surface: "#FFFFFF",
                        accent: "#9A6B1A",
                      },
                      {
                        mode: "dark",
                        label: t.themeDark,
                        bg: "#121110",
                        surface: "#262320",
                        accent: "#D4A44C",
                      },
                      {
                        mode: "rose",
                        label: t.themeRose,
                        bg: "#FDF5F7",
                        surface: "#FFFFFF",
                        accent: "#C24B74",
                      },
                      {
                        mode: "midnight",
                        label: t.themeMidnight,
                        bg: "#0D131D",
                        surface: "#1D293B",
                        accent: "#4F8EF7",
                      },
                    ] as const
                  ).map(({ mode, label, bg, surface, accent }) => (
                    <button
                      key={mode}
                      type="button"
                      class={`theme-card-btn ${theme === mode ? "active" : ""}`}
                      onClick={() => onThemeChange(mode)}
                      aria-pressed={theme === mode}
                    >
                      <span
                        class="theme-card-preview"
                        style={{ background: bg }}
                        aria-hidden="true"
                      >
                        <span
                          class="theme-card-bar"
                          style={{ background: surface }}
                        >
                          <span
                            class="theme-card-accent"
                            style={{ background: accent }}
                          />
                        </span>
                      </span>
                      <span class="theme-card-label">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div class="appearance-typo-card">
              <div class="appearance-typo-section">
                <div class="text-size-picker-head">
                  <span class="text-size-picker-label">{t.amharicFontLabel}</span>
                  <span class="text-size-picker-value">
                    {amharicFont === "default"
                      ? t.fontDefault
                      : amharicFont === "balderasu"
                      ? "Balderasu"
                      : amharicFont === "nokia"
                      ? "Nokia"
                      : "Chiret"}
                  </span>
                </div>
                <div class="appearance-font-pills" role="group" aria-label={t.amharicFontLabel}>
                  {(
                    [
                      { id: "default", label: t.fontDefault },
                      { id: "balderasu", label: "Balderasu" },
                      { id: "nokia", label: "Nokia" },
                      { id: "chiret", label: "Chiret" },
                    ] as { id: AmharicFont; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      class={`appearance-font-pill ${amharicFont === f.id ? "active" : ""}`}
                      aria-pressed={amharicFont === f.id}
                      onClick={() => onAmharicFontChange(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <TextSizeControl
                label={t.textSize}
                fontSize={fontSize}
                fontLabel={
                  amharicFont === "default"
                    ? t.fontDefault
                    : amharicFont === "balderasu"
                    ? "Balderasu"
                    : amharicFont === "nokia"
                    ? "Nokia"
                    : "Chiret"
                }
                showPreview
                onChange={onFontSizeChange}
              />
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

          </section>

          <section class="settings-card">
            <h3 class="settings-card-title">{t.aboutSection}</h3>
            <p class="about-text">{t.aboutDescription}</p>
            <p class="about-privacy">{t.aboutPrivacy}</p>
            <p class="about-credit">{t.aboutCredit}</p>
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
            {admin.isAdmin && admin.config ? (
              <div class="admin-unlocked-body">
                <div class="admin-card-header">
                  <p class="about-text">{t.adminConnectedRepo(admin.config.repo)}</p>
                  <span class="admin-status-badge unlocked">
                    {t.adminUnlockedBadge}
                  </span>
                </div>
                {admin.audioRepoWarning && admin.audioRepoSizeMB !== null && (
                  <div class="warning-banner" role="alert">
                    {t.audioRepoWarning(admin.audioRepoSizeMB)}
                  </div>
                )}

                <hr class="action-menu-divider" />

                <div class="audio-stash-section">
                  <h4 class="audio-stash-title">{t.audioStashTitle}</h4>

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

                  <details class="help-item audio-stash-add-details">
                    <summary>{t.audioStashAddTitle}</summary>
                    <form
                      class="audio-stash-add-form"
                      onSubmit={(e) => void handleAddStashRepo(e)}
                    >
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
                  </details>
                </div>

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

      {canInstallApp && onInstallApp && (
        <section class="settings-card install-app-card" aria-label="Install app">
          <div class="backup-card-head">
            <h3 class="backup-card-title">
              {language === "am" ? "መተግበሪያውን ይጫኑ" : "Install Qedus Zema"}
            </h3>
            <p class="backup-card-sub">
              {language === "am"
                ? "ያለ ኢንተርኔት በፍጥነት ለመክፈት ወደ ስልክዎ መነሻ ገጽ ያክሉ።"
                : "Add to your home screen for instant offline access."}
            </p>
          </div>
          <button
            type="button"
            class="primary-btn compact"
            onClick={onInstallApp}
          >
            {language === "am" ? "አሁን ጫን" : "Install App"}
          </button>
        </section>
      )}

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

      <section class="settings-card backup-card" aria-label="Backup and restore">
        <div class="backup-card-head">
          <h3 class="backup-card-title">
            {language === "am" ? "ምትኬ እና መመለሻ" : "Backup & Restore"}
          </h3>
          <p class="backup-card-sub">
            {language === "am"
              ? "ተወዳጆችዎን እና ዝርዝሮችዎን በፋይል ያስቀምጡ ወይም ወደ ሌላ ስልክ ይመልሱ።"
              : "Save your favorites and custom playlists to a file, or restore them on another phone."}
          </p>
        </div>
        <div class="backup-card-actions">
          <button
            type="button"
            class="secondary-btn compact"
            onClick={handleExportBackup}
          >
            {language === "am" ? "ምትኬ አውርድ" : "Export JSON"}
          </button>
          <button
            type="button"
            class="secondary-btn compact"
            onClick={() => backupFileInputRef.current?.click()}
          >
            {language === "am" ? "ምትኬ መልስ" : "Import JSON"}
          </button>
          <input
            ref={backupFileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: "none" }}
            onChange={(e) => void handleImportBackupFile(e)}
          />
        </div>
        {backupNotice && (
          <p
            class={`backup-notice ${backupNotice.kind === "error" ? "error" : "ok"}`}
            role="status"
            aria-live="polite"
          >
            {backupNotice.text}
          </p>
        )}
      </section>
    </main>
  );
}
