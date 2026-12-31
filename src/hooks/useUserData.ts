import { useCallback, useEffect, useState } from "preact/hooks";
import type { Playlist, SyncedLyricCue } from "../types";
import { normalizeSyncedLyrics } from "../utils/syncedLyrics";
import {
  deletePlaylistRecord,
  getAllFavorites,
  getAllPlaylists,
  getMeta,
  putFavorite,
  putPlaylist,
  removeFavorite,
  setMeta,
} from "../utils/db";

const META_PROFILE_NAME = "profileName";
const META_TOUR_COMPLETED = "tourCompleted";
const META_USER_SYNCED_LYRICS = "userSyncedLyrics";

function generatePlaylistId(): string {
  return `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export interface UserBackupPayload {
  version: 1;
  exportedAt: string;
  favorites: string[];
  playlists: Playlist[];
}

export type ImportBackupResult =
  | { ok: true; favoritesAdded: number; playlistsAdded: number }
  | { ok: false; error: string };

export interface UserDataState {
  ready: boolean;
  favoriteIds: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string, relatedIds?: string[]) => void;
  playlists: Playlist[];
  createPlaylist: (name: string, initialMuzmurId?: string) => Playlist | null;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  toggleMuzmurInPlaylist: (playlistId: string, muzmurId: string) => void;
  removeMuzmurFromPlaylist: (playlistId: string, muzmurId: string) => void;
  reorderMuzmurInPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => void;
  remapMuzmurReferences: (
    fromId: string,
    toFavoriteId: string,
    toPlaylistId: string
  ) => void;
  exportUserData: () => UserBackupPayload;
  importUserData: (raw: unknown) => Promise<ImportBackupResult>;
  profileName: string;
  setProfileName: (name: string) => void;
  tourCompleted: boolean;
  completeTour: () => void;
  resetTour: () => void;
  userSyncedLyrics: Record<string, SyncedLyricCue[]>;
  saveUserSyncedLyrics: (versionId: string, cues: SyncedLyricCue[] | null) => void;
}

export function useUserData(): UserDataState {
  const [ready, setReady] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [profileName, setProfileNameState] = useState("");
  const [tourCompleted, setTourCompleted] = useState(true);
  const [userSyncedLyrics, setUserSyncedLyrics] = useState<Record<string, SyncedLyricCue[]>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [favs, pls, savedName, savedTour, savedSyncs] = await Promise.all([
        getAllFavorites(),
        getAllPlaylists(),
        getMeta<string>(META_PROFILE_NAME),
        getMeta<boolean>(META_TOUR_COMPLETED),
        getMeta<Record<string, SyncedLyricCue[]>>(META_USER_SYNCED_LYRICS),
      ]);
      if (cancelled) return;

      favs.sort((a, b) => b.addedAt - a.addedAt);
      setFavoriteIds(favs.map((f) => f.id));

      pls.sort((a, b) => b.updatedAt - a.updatedAt);
      setPlaylists(pls);

      setProfileNameState(savedName ?? "");
      setTourCompleted(Boolean(savedTour));
      if (savedSyncs && typeof savedSyncs === "object") {
        setUserSyncedLyrics(savedSyncs);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isFavorite = useCallback(
    (id: string) => favoriteIds.includes(id),
    [favoriteIds]
  );

  const toggleFavorite = useCallback((id: string, relatedIds?: string[]) => {
    setFavoriteIds((prev) => {
      const idsToCheck = relatedIds && relatedIds.length > 0 ? [id, ...relatedIds] : [id];
      const existing = idsToCheck.filter((x) => prev.includes(x));
      if (existing.length > 0) {
        for (const oldId of existing) {
          void removeFavorite(oldId);
        }
        const removeSet = new Set(existing);
        return prev.filter((item) => !removeSet.has(item));
      } else {
        void putFavorite({ id, addedAt: Date.now() });
        return [id, ...prev];
      }
    });
  }, []);

  const createPlaylist = useCallback(
    (rawName: string, initialMuzmurId?: string): Playlist | null => {
      const name = rawName.trim();
      if (!name) return null;
      const now = Date.now();
      const playlist: Playlist = {
        id: generatePlaylistId(),
        name,
        muzmurIds: initialMuzmurId ? [initialMuzmurId] : [],
        createdAt: now,
        updatedAt: now,
      };
      void putPlaylist(playlist);
      setPlaylists((prev) => [playlist, ...prev]);
      return playlist;
    },
    []
  );

  const renamePlaylist = useCallback((id: string, rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== id) return pl;
        const updated: Playlist = { ...pl, name, updatedAt: Date.now() };
        void putPlaylist(updated);
        return updated;
      })
    );
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    void deletePlaylistRecord(id);
    setPlaylists((prev) => prev.filter((pl) => pl.id !== id));
  }, []);

  const toggleMuzmurInPlaylist = useCallback(
    (playlistId: string, muzmurId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const exists = pl.muzmurIds.includes(muzmurId);
          const muzmurIds = exists
            ? pl.muzmurIds.filter((x) => x !== muzmurId)
            : [...pl.muzmurIds, muzmurId];
          const updated: Playlist = { ...pl, muzmurIds, updatedAt: Date.now() };
          void putPlaylist(updated);
          return updated;
        })
      );
    },
    []
  );

  const removeMuzmurFromPlaylist = useCallback(
    (playlistId: string, muzmurId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const updated: Playlist = {
            ...pl,
            muzmurIds: pl.muzmurIds.filter((x) => x !== muzmurId),
            updatedAt: Date.now(),
          };
          void putPlaylist(updated);
          return updated;
        })
      );
    },
    []
  );

  const reorderMuzmurInPlaylist = useCallback(
    (playlistId: string, fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (
            fromIndex < 0 ||
            fromIndex >= pl.muzmurIds.length ||
            toIndex < 0 ||
            toIndex >= pl.muzmurIds.length
          ) {
            return pl;
          }
          const nextIds = [...pl.muzmurIds];
          const [moved] = nextIds.splice(fromIndex, 1);
          nextIds.splice(toIndex, 0, moved);
          const updated: Playlist = {
            ...pl,
            muzmurIds: nextIds,
            updatedAt: Date.now(),
          };
          void putPlaylist(updated);
          return updated;
        })
      );
    },
    []
  );

  const setProfileName = useCallback((rawName: string) => {
    const cleaned = rawName.trim();
    setProfileNameState(cleaned);
    void setMeta(META_PROFILE_NAME, cleaned);
  }, []);

  const completeTour = useCallback(() => {
    setTourCompleted(true);
    void setMeta(META_TOUR_COMPLETED, true);
  }, []);

  const resetTour = useCallback(() => {
    setTourCompleted(false);
    void setMeta(META_TOUR_COMPLETED, false);
  }, []);

  const remapMuzmurReferences = useCallback(
    (fromId: string, toFavoriteId: string, toPlaylistId: string) => {
      if (!fromId) return;

      if (fromId !== toFavoriteId) {
        setFavoriteIds((prev) => {
          if (!prev.includes(fromId)) return prev;
          void removeFavorite(fromId);
          const alreadyHasTarget = prev.includes(toFavoriteId);
          if (!alreadyHasTarget) {
            void putFavorite({ id: toFavoriteId, addedAt: Date.now() });
          }
          return prev
            .map((id) => (id === fromId ? toFavoriteId : id))
            .filter((id, idx, arr) => arr.indexOf(id) === idx);
        });
      }

      if (fromId !== toPlaylistId) {
        setPlaylists((prev) =>
          prev.map((pl) => {
            if (!pl.muzmurIds.includes(fromId)) return pl;
            const nextIds = pl.muzmurIds
              .map((id) => (id === fromId ? toPlaylistId : id))
              .filter((id, idx, arr) => arr.indexOf(id) === idx);
            const updated: Playlist = {
              ...pl,
              muzmurIds: nextIds,
              updatedAt: Date.now(),
            };
            void putPlaylist(updated);
            return updated;
          })
        );
      }
    },
    []
  );

  const exportUserData = useCallback((): UserBackupPayload => {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: [...favoriteIds],
      playlists: playlists.map((pl) => ({ ...pl, muzmurIds: [...pl.muzmurIds] })),
    };
  }, [favoriteIds, playlists]);

  const importUserData = useCallback(
    async (raw: unknown): Promise<ImportBackupResult> => {
      if (!raw || typeof raw !== "object") {
        return { ok: false, error: "Invalid backup file format." };
      }
      const data = raw as Partial<UserBackupPayload>;
      if (!Array.isArray(data.favorites) && !Array.isArray(data.playlists)) {
        return {
          ok: false,
          error: "Backup file does not contain favorites or playlists.",
        };
      }

      let favoritesAdded = 0;
      const incomingFavs = Array.isArray(data.favorites)
        ? data.favorites.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        : [];

      const existingFavSet = new Set(favoriteIds);
      const newFavs: string[] = [];
      const now = Date.now();
      for (const id of incomingFavs) {
        if (!existingFavSet.has(id)) {
          existingFavSet.add(id);
          newFavs.push(id);
          await putFavorite({ id, addedAt: now });
          favoritesAdded++;
        }
      }
      if (newFavs.length > 0) {
        setFavoriteIds((prev) => [...newFavs, ...prev]);
      }

      let playlistsAdded = 0;
      const incomingPlaylists = Array.isArray(data.playlists) ? data.playlists : [];
      const existingPlIds = new Set(playlists.map((p) => p.id));
      const newPlaylists: Playlist[] = [];

      for (const item of incomingPlaylists) {
        if (!item || typeof item !== "object") continue;
        const name = typeof item.name === "string" ? item.name.trim() : "";
        if (!name) continue;
        const muzmurIds = Array.isArray(item.muzmurIds)
          ? item.muzmurIds.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
          : [];
        const id =
          typeof item.id === "string" && item.id.trim() && !existingPlIds.has(item.id)
            ? item.id.trim()
            : generatePlaylistId();
        existingPlIds.add(id);
        const pl: Playlist = {
          id,
          name,
          muzmurIds: Array.from(new Set(muzmurIds)),
          createdAt: typeof item.createdAt === "number" ? item.createdAt : now,
          updatedAt: now,
        };
        await putPlaylist(pl);
        newPlaylists.push(pl);
        playlistsAdded++;
      }

      if (newPlaylists.length > 0) {
        setPlaylists((prev) => [...newPlaylists, ...prev]);
      }

      return { ok: true, favoritesAdded, playlistsAdded };
    },
    [favoriteIds, playlists]
  );

  const saveUserSyncedLyrics = useCallback(
    (versionId: string, cues: SyncedLyricCue[] | null) => {
      const normalized = normalizeSyncedLyrics(cues);
      setUserSyncedLyrics((prev) => {
        const next = { ...prev };
        if (normalized) {
          next[versionId] = normalized;
        } else {
          delete next[versionId];
        }
        void setMeta(META_USER_SYNCED_LYRICS, next);
        return next;
      });
    },
    []
  );

  return {
    ready,
    favoriteIds,
    isFavorite,
    toggleFavorite,
    playlists,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    toggleMuzmurInPlaylist,
    removeMuzmurFromPlaylist,
    reorderMuzmurInPlaylist,
    remapMuzmurReferences,
    exportUserData,
    importUserData,
    profileName,
    setProfileName,
    tourCompleted,
    completeTour,
    resetTour,
    userSyncedLyrics,
    saveUserSyncedLyrics,
  };
}
