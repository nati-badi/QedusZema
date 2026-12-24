import { useCallback, useEffect, useState } from "preact/hooks";
import type {
  AdminConfig,
  AudioReposManifest,
  AudioRepoWithStatus,
} from "../types";
import { getMeta, setMeta } from "../utils/db";
import {
  AUDIO_REPO_WARN_MB,
  fetchAudioReposStatus,
  saveAudioReposManifest,
  verifyAudioRepo,
  verifyGitHubToken,
} from "../utils/githubPublish";

const META_ADMIN_CONFIG = "adminConfig";

export interface AdminState {
  ready: boolean;
  isAdmin: boolean;
  config: AdminConfig | null;
  audioRepoSizeMB: number | null;
  audioRepoWarning: boolean;
  mainRepoSizeMB: number | null;
  audioRepos: AudioRepoWithStatus[];
  activeAudioRepo: string | null;
  audioReposLoading: boolean;
  verifyAndUnlock: (params: {
    token: string;
    repo: string;
    branch?: string;
    audioRepo?: string;
    audioBaseUrl?: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  removeAdminKey: () => Promise<void>;
  refreshAudioRepoSize: () => Promise<void>;
  setAudioRepoSize: (sizeMB: number) => void;
  addAudioRepo: (params: {
    repo: string;
    baseUrl?: string;
    makeActive?: boolean;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  setActiveAudioRepo: (
    repoSlug: string | null
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  removeAudioRepo: (
    repoSlug: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export function useAdmin(isOnline: boolean): AdminState {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AdminConfig | null>(null);
  const [audioRepoSizeMB, setAudioRepoSizeMB] = useState<number | null>(null);
  const [mainRepoSizeMB, setMainRepoSizeMB] = useState<number | null>(null);
  const [audioRepos, setAudioRepos] = useState<AudioRepoWithStatus[]>([]);
  const [activeAudioRepo, setActiveAudioRepoState] = useState<string | null>(null);
  const [audioReposLoading, setAudioReposLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await getMeta<AdminConfig | null>(META_ADMIN_CONFIG);
      if (cancelled) return;
      if (saved && typeof saved.token === "string" && saved.token.trim().length > 0) {
        setConfig(saved);
      } else {
        setConfig(null);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAudioRepoSize = useCallback(async () => {
    if (!config || !isOnline) return;
    setAudioReposLoading(true);
    try {
      const status = await fetchAudioReposStatus(config);
      setAudioRepos(status.repos);
      setActiveAudioRepoState(status.manifest.activeRepo);
      setMainRepoSizeMB(status.mainRepoSizeMB);
      setAudioRepoSizeMB(status.activeSizeMB);
    } catch {
      // Non-fatal
    } finally {
      setAudioReposLoading(false);
    }
  }, [config, isOnline]);

  useEffect(() => {
    if (config && isOnline) {
      void refreshAudioRepoSize();
    }
  }, [config, isOnline, refreshAudioRepoSize]);

  const verifyAndUnlock = useCallback(
    async (params: {
      token: string;
      repo: string;
      branch?: string;
      audioRepo?: string;
      audioBaseUrl?: string;
    }): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        const verified = await verifyGitHubToken({
          token: params.token,
          repo: params.repo,
          branch: params.branch,
          audioRepo: params.audioRepo,
        });

        const nextConfig: AdminConfig = {
          token: params.token.trim(),
          repo: verified.repo,
          branch: verified.branch,
          ...(verified.audioRepo ? { audioRepo: verified.audioRepo } : {}),
          ...(params.audioBaseUrl?.trim()
            ? { audioBaseUrl: params.audioBaseUrl.trim() }
            : {}),
          verifiedAt: Date.now(),
        };

        await setMeta(META_ADMIN_CONFIG, nextConfig);
        setConfig(nextConfig);
        setAudioRepoSizeMB(verified.audioRepoSizeMB);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : "Could not verify GitHub token.",
        };
      }
    },
    []
  );

  const addAudioRepo = useCallback(
    async (params: {
      repo: string;
      baseUrl?: string;
      makeActive?: boolean;
    }): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!config) return { ok: false, error: "Admin is not unlocked." };
      try {
        const { entry, sizeMB } = await verifyAudioRepo(
          config.token,
          params.repo,
          params.baseUrl
        );
        if (entry.repo.toLowerCase() === config.repo.toLowerCase()) {
          return {
            ok: false,
            error: "That is already your main repository. Select it directly above.",
          };
        }

        const existing = audioRepos.map((r) => ({
          repo: r.repo,
          baseUrl: r.baseUrl,
          ...(r.branch ? { branch: r.branch } : {}),
        }));
        const filtered = existing.filter(
          (r) => r.repo.toLowerCase() !== entry.repo.toLowerCase()
        );
        const nextRepos = [...filtered, entry];
        const nextActive =
          params.makeActive !== false ? entry.repo : activeAudioRepo;
        const manifest: AudioReposManifest = {
          activeRepo: nextActive,
          repos: nextRepos,
        };

        await saveAudioReposManifest(
          config,
          manifest,
          `Add audio stash repository: ${entry.repo}`
        );

        const nextWithStatus: AudioRepoWithStatus[] = [
          ...audioRepos.filter(
            (r) => r.repo.toLowerCase() !== entry.repo.toLowerCase()
          ),
          {
            ...entry,
            sizeMB,
            warn: sizeMB >= AUDIO_REPO_WARN_MB,
            accessible: true,
          },
        ];
        setAudioRepos(nextWithStatus);
        setActiveAudioRepoState(nextActive);
        if (nextActive === entry.repo) {
          setAudioRepoSizeMB(sizeMB);
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Could not add audio repository.",
        };
      }
    },
    [config, audioRepos, activeAudioRepo]
  );

  const setActiveAudioRepo = useCallback(
    async (
      repoSlug: string | null
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!config) return { ok: false, error: "Admin is not unlocked." };
      try {
        const manifest: AudioReposManifest = {
          activeRepo: repoSlug,
          repos: audioRepos.map((r) => ({
            repo: r.repo,
            baseUrl: r.baseUrl,
            ...(r.branch ? { branch: r.branch } : {}),
          })),
        };
        await saveAudioReposManifest(
          config,
          manifest,
          repoSlug
            ? `Switch active audio repository to ${repoSlug}`
            : `Switch active audio repository to main repo`
        );
        setActiveAudioRepoState(repoSlug);
        if (repoSlug) {
          const found = audioRepos.find(
            (r) => r.repo.toLowerCase() === repoSlug.toLowerCase()
          );
          if (found && found.sizeMB !== null) {
            setAudioRepoSizeMB(found.sizeMB);
          }
        } else if (mainRepoSizeMB !== null) {
          setAudioRepoSizeMB(mainRepoSizeMB);
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Could not switch active audio repository.",
        };
      }
    },
    [config, audioRepos, mainRepoSizeMB]
  );

  const removeAudioRepo = useCallback(
    async (
      repoSlug: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!config) return { ok: false, error: "Admin is not unlocked." };
      try {
        const remaining = audioRepos.filter(
          (r) => r.repo.toLowerCase() !== repoSlug.toLowerCase()
        );
        const nextActive =
          activeAudioRepo &&
          activeAudioRepo.toLowerCase() === repoSlug.toLowerCase()
            ? null
            : activeAudioRepo;
        const manifest: AudioReposManifest = {
          activeRepo: nextActive,
          repos: remaining.map((r) => ({
            repo: r.repo,
            baseUrl: r.baseUrl,
            ...(r.branch ? { branch: r.branch } : {}),
          })),
        };
        await saveAudioReposManifest(
          config,
          manifest,
          `Remove audio stash repository: ${repoSlug}`
        );
        setAudioRepos(remaining);
        setActiveAudioRepoState(nextActive);
        if (nextActive === null && mainRepoSizeMB !== null) {
          setAudioRepoSizeMB(mainRepoSizeMB);
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Could not remove audio repository.",
        };
      }
    },
    [config, audioRepos, activeAudioRepo, mainRepoSizeMB]
  );

  const removeAdminKey = useCallback(async () => {
    await setMeta(META_ADMIN_CONFIG, null);
    setConfig(null);
    setAudioRepoSizeMB(null);
    setMainRepoSizeMB(null);
    setAudioRepos([]);
    setActiveAudioRepoState(null);
  }, []);

  const setAudioRepoSize = useCallback((sizeMB: number) => {
    setAudioRepoSizeMB(sizeMB);
  }, []);

  return {
    ready,
    isAdmin: Boolean(config?.token),
    config,
    audioRepoSizeMB,
    audioRepoWarning:
      audioRepoSizeMB !== null && audioRepoSizeMB >= AUDIO_REPO_WARN_MB,
    mainRepoSizeMB,
    audioRepos,
    activeAudioRepo,
    audioReposLoading,
    verifyAndUnlock,
    removeAdminKey,
    refreshAudioRepoSize,
    setAudioRepoSize,
    addAudioRepo,
    setActiveAudioRepo,
    removeAudioRepo,
  };
}
