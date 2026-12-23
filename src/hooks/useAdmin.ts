import { useCallback, useEffect, useState } from "preact/hooks";
import type { AdminConfig } from "../types";
import { getMeta, setMeta } from "../utils/db";
import {
  AUDIO_REPO_WARN_MB,
  checkAudioRepoSize,
  verifyGitHubToken,
} from "../utils/githubPublish";

const META_ADMIN_CONFIG = "adminConfig";

export interface AdminState {
  ready: boolean;
  isAdmin: boolean;
  config: AdminConfig | null;
  audioRepoSizeMB: number | null;
  audioRepoWarning: boolean;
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
}

export function useAdmin(isOnline: boolean): AdminState {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AdminConfig | null>(null);
  const [audioRepoSizeMB, setAudioRepoSizeMB] = useState<number | null>(null);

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
    try {
      const status = await checkAudioRepoSize(config);
      setAudioRepoSizeMB(status.sizeMB);
    } catch {
      // Non-fatal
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

  const removeAdminKey = useCallback(async () => {
    await setMeta(META_ADMIN_CONFIG, null);
    setConfig(null);
    setAudioRepoSizeMB(null);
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
    verifyAndUnlock,
    removeAdminKey,
    refreshAudioRepoSize,
    setAudioRepoSize,
  };
}
