import type {
  AdminConfig,
  AudioRepoEntry,
  AudioReposManifest,
  AudioRepoWithStatus,
  Muzmur,
  MuzmurDraft,
  PublishProgress,
} from "../types";
import { getVersions } from "./muzmur";
import {
  buildMuzmurBaseSnapshot,
  normalizeTxtForConflictCheck,
  serializeDraftVersionToTxt,
} from "./serializeMuzmur";

export const DEFAULT_GITHUB_REPO = "nati-badi/QedusZema";
export const DEFAULT_GITHUB_BRANCH = "main";
export const AUDIO_REPO_WARN_MB = 850;
export const AUDIO_REPO_WARN_BYTES = AUDIO_REPO_WARN_MB * 1024 * 1024;
export const AUDIO_REPOS_MANIFEST_PATH = "content/audio-repos.json";

export function defaultAudioBaseUrl(owner: string, repo: string): string {
  return `https://${owner}.github.io/${repo}/audio/`;
}

function normalizeBaseUrl(url: string, owner: string, repo: string): string {
  const trimmed = url.trim();
  if (!trimmed) return defaultAudioBaseUrl(owner, repo);
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function parseAudioReposManifest(raw: string): AudioReposManifest {
  try {
    const parsed = JSON.parse(raw) as Partial<AudioReposManifest>;
    const repos: AudioRepoEntry[] = [];
    const seen = new Set<string>();
    if (Array.isArray(parsed.repos)) {
      for (const item of parsed.repos) {
        if (!item || typeof item.repo !== "string" || !item.repo.trim()) continue;
        try {
          const { owner, repo } = parseRepoSlug(item.repo);
          const slug = `${owner}/${repo}`;
          const key = slug.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          repos.push({
            repo: slug,
            baseUrl: normalizeBaseUrl(
              typeof item.baseUrl === "string" ? item.baseUrl : "",
              owner,
              repo
            ),
            ...(typeof item.branch === "string" && item.branch.trim()
              ? { branch: item.branch.trim() }
              : {}),
          });
        } catch {
          // Skip invalid entry
        }
      }
    }
    const activeRepo =
      typeof parsed.activeRepo === "string" &&
      repos.some((r) => r.repo.toLowerCase() === parsed.activeRepo!.toLowerCase())
        ? repos.find((r) => r.repo.toLowerCase() === parsed.activeRepo!.toLowerCase())!.repo
        : null;
    return { activeRepo, repos };
  } catch {
    return { activeRepo: null, repos: [] };
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

function parseRepoSlug(slug: string): { owner: string; repo: string } {
  const cleaned = slug
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  const parts = cleaned.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error('Repository must be in "owner/repo" format (e.g. nati-badi/QedusZema).');
  }
  return { owner: parts[0], repo: parts[1] };
}

function buildHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function ghFetch(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const url = path.startsWith("https://")
    ? path
    : `https://api.github.com${path}`;
  return fetch(url, {
    ...init,
    headers: {
      ...buildHeaders(token),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function utf8ToBase64(text: string): string {
  return uint8ToBase64(new TextEncoder().encode(text));
}

function base64ToUtf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

interface RepoResponse {
  full_name: string;
  default_branch: string;
  size: number; // GitHub reports size in KB
  permissions?: {
    admin?: boolean;
    maintain?: boolean;
    push?: boolean;
    triage?: boolean;
    pull?: boolean;
  };
}

export interface VerifyTokenResult {
  repo: string;
  branch: string;
  audioRepo?: string;
  audioRepoSizeMB: number;
  audioRepoWarning: boolean;
}

/**
 * Verifies a GitHub fine-grained PAT against the target repo (and optional audio repo)
 * ensuring it has Contents: Read and write (`permissions.push === true`).
 */
export async function verifyGitHubToken(params: {
  token: string;
  repo: string;
  branch?: string;
  audioRepo?: string;
}): Promise<VerifyTokenResult> {
  const token = params.token.trim();
  if (!token) {
    throw new Error("Please paste your GitHub fine-grained token.");
  }

  const { owner, repo } = parseRepoSlug(params.repo || DEFAULT_GITHUB_REPO);
  const res = await ghFetch(token, `/repos/${owner}/${repo}`);

  if (res.status === 401) {
    throw new Error("Token was rejected by GitHub. Check that you copied it completely and it has not expired.");
  }
  if (res.status === 404) {
    throw new Error(`Repository "${owner}/${repo}" was not found or this token does not have access to it.`);
  }
  if (!res.ok) {
    throw new Error(`GitHub returned HTTP ${res.status} while verifying the token.`);
  }

  const data = (await res.json()) as RepoResponse;
  if (!data.permissions?.push) {
    throw new Error(
      `This token only has read access to ${data.full_name}. Set Repository permissions → Contents to "Read and write".`
    );
  }

  const targetBranch = params.branch?.trim() || data.default_branch || DEFAULT_GITHUB_BRANCH;
  let audioSizeKB = data.size || 0;
  let normalizedAudioRepo: string | undefined;

  if (params.audioRepo && params.audioRepo.trim() && params.audioRepo.trim() !== data.full_name) {
    const audioParsed = parseRepoSlug(params.audioRepo);
    const audioRes = await ghFetch(token, `/repos/${audioParsed.owner}/${audioParsed.repo}`);
    if (!audioRes.ok) {
      throw new Error(
        `Could not access audio repository "${audioParsed.owner}/${audioParsed.repo}" (HTTP ${audioRes.status}).`
      );
    }
    const audioData = (await audioRes.json()) as RepoResponse;
    if (!audioData.permissions?.push) {
      throw new Error(
        `This token does not have write permission on audio repository "${audioData.full_name}".`
      );
    }
    normalizedAudioRepo = audioData.full_name;
    audioSizeKB = audioData.size || 0;
  }

  const audioRepoSizeMB = Math.round((audioSizeKB / 1024) * 10) / 10;

  return {
    repo: data.full_name,
    branch: targetBranch,
    audioRepo: normalizedAudioRepo,
    audioRepoSizeMB,
    audioRepoWarning: audioRepoSizeMB >= AUDIO_REPO_WARN_MB,
  };
}

export interface AudioRepoSizeStatus {
  sizeMB: number;
  warn: boolean;
  repoName: string;
}

/**
 * Checks the current size of the audio repository (warns at >= 850 MB).
 */
export async function checkAudioRepoSize(
  config: AdminConfig,
  repoOverride?: string | null
): Promise<AudioRepoSizeStatus> {
  const targetSlug =
    repoOverride === undefined
      ? config.audioRepo?.trim() || config.repo
      : repoOverride?.trim() || config.repo;
  const { owner, repo } = parseRepoSlug(targetSlug);
  const res = await ghFetch(config.token, `/repos/${owner}/${repo}`);
  if (!res.ok) {
    throw new Error(`Could not check repository size (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as RepoResponse;
  const sizeMB = Math.round(((data.size || 0) / 1024) * 10) / 10;
  return {
    sizeMB,
    warn: sizeMB >= AUDIO_REPO_WARN_MB,
    repoName: data.full_name,
  };
}

/**
 * Verifies that the admin token has write (push) permission on an audio stash repo.
 */
export async function verifyAudioRepo(
  token: string,
  repoSlug: string,
  customBaseUrl?: string
): Promise<{ entry: AudioRepoEntry; sizeMB: number }> {
  const { owner, repo } = parseRepoSlug(repoSlug);
  const res = await ghFetch(token, `/repos/${owner}/${repo}`);
  if (res.status === 404) {
    throw new Error(
      `Audio repository "${owner}/${repo}" was not found or this token does not have access to it.`
    );
  }
  if (!res.ok) {
    throw new Error(
      `Could not access audio repository "${owner}/${repo}" (HTTP ${res.status}).`
    );
  }
  const data = (await res.json()) as RepoResponse;
  if (!data.permissions?.push) {
    throw new Error(
      `This token does not have write permission on "${data.full_name}". Grant Contents: Read and write to it.`
    );
  }
  const [normOwner, normRepo] = data.full_name.split("/");
  const sizeMB = Math.round(((data.size || 0) / 1024) * 10) / 10;
  return {
    entry: {
      repo: data.full_name,
      baseUrl: normalizeBaseUrl(customBaseUrl || "", normOwner, normRepo),
      branch: data.default_branch || DEFAULT_GITHUB_BRANCH,
    },
    sizeMB,
  };
}

export interface AudioReposStatusResult {
  manifest: AudioReposManifest;
  repos: AudioRepoWithStatus[];
  mainRepoSizeMB: number | null;
  activeSizeMB: number | null;
}

/**
 * Reads content/audio-repos.json from the main repo and checks the size of each audio stash repo
 * (plus the main repo).
 */
export async function fetchAudioReposStatus(
  config: AdminConfig
): Promise<AudioReposStatusResult> {
  const { owner, repo } = parseRepoSlug(config.repo);

  // Fetch main repo size and content/audio-repos.json in parallel
  const [mainRes, manifestRes] = await Promise.all([
    ghFetch(config.token, `/repos/${owner}/${repo}`),
    ghFetch(
      config.token,
      `/repos/${owner}/${repo}/contents/${AUDIO_REPOS_MANIFEST_PATH}?ref=${encodeURIComponent(config.branch)}`
    ),
  ]);

  let mainRepoSizeMB: number | null = null;
  if (mainRes.ok) {
    const mainData = (await mainRes.json()) as RepoResponse;
    mainRepoSizeMB = Math.round(((mainData.size || 0) / 1024) * 10) / 10;
  }

  let manifest: AudioReposManifest = { activeRepo: null, repos: [] };
  if (manifestRes.ok) {
    const fileData = (await manifestRes.json()) as {
      content?: string;
      encoding?: string;
    };
    if (fileData.content) {
      const cleaned = fileData.content.replace(/\s+/g, "");
      const binary = atob(cleaned);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const raw = new TextDecoder("utf-8").decode(bytes);
      manifest = parseAudioReposManifest(raw);
    }
  } else if (config.audioRepo?.trim() && config.audioRepo.trim() !== config.repo) {
    // Legacy single-repo fallback when no manifest exists yet
    try {
      const parsed = parseRepoSlug(config.audioRepo);
      const slug = `${parsed.owner}/${parsed.repo}`;
      manifest = {
        activeRepo: slug,
        repos: [
          {
            repo: slug,
            baseUrl: normalizeBaseUrl(config.audioBaseUrl || "", parsed.owner, parsed.repo),
          },
        ],
      };
    } catch {
      // ignore invalid legacy slug
    }
  }

  const repos: AudioRepoWithStatus[] = await Promise.all(
    manifest.repos.map(async (entry) => {
      try {
        const parsed = parseRepoSlug(entry.repo);
        const r = await ghFetch(config.token, `/repos/${parsed.owner}/${parsed.repo}`);
        if (!r.ok) {
          return { ...entry, sizeMB: null, warn: false, accessible: false };
        }
        const d = (await r.json()) as RepoResponse;
        const sizeMB = Math.round(((d.size || 0) / 1024) * 10) / 10;
        return {
          ...entry,
          sizeMB,
          warn: sizeMB >= AUDIO_REPO_WARN_MB,
          accessible: Boolean(d.permissions?.push),
        };
      } catch {
        return { ...entry, sizeMB: null, warn: false, accessible: false };
      }
    })
  );

  let activeSizeMB: number | null = mainRepoSizeMB;
  if (manifest.activeRepo) {
    const active = repos.find(
      (r) => r.repo.toLowerCase() === manifest.activeRepo!.toLowerCase()
    );
    if (active && active.sizeMB !== null) {
      activeSizeMB = active.sizeMB;
    }
  }

  return { manifest, repos, mainRepoSizeMB, activeSizeMB };
}

/**
 * Commits content/audio-repos.json to the main repository so all admins share the same audio stash list.
 */
export async function saveAudioReposManifest(
  config: AdminConfig,
  manifest: AudioReposManifest,
  commitMessage: string
): Promise<void> {
  const { owner, repo } = parseRepoSlug(config.repo);
  const snapshot = await fetchBranchSnapshot(config.token, owner, repo, config.branch);
  const content = JSON.stringify(manifest, null, 2) + "\n";
  const blobSha = await createGitBlob(config.token, owner, repo, utf8ToBase64(content));
  await commitTreeAtomically({
    token: config.token,
    owner,
    repo,
    branch: config.branch,
    headCommitSha: snapshot.headCommitSha,
    baseTreeSha: snapshot.baseTreeSha,
    changes: [{ path: AUDIO_REPOS_MANIFEST_PATH, sha: blobSha }],
    message: commitMessage,
  });
}

interface GitTreeEntry {
  path: string;
  mode: string;
  type: "blob" | "tree";
  sha: string;
  size?: number;
}

interface BranchSnapshot {
  headCommitSha: string;
  baseTreeSha: string;
  tree: GitTreeEntry[];
}

async function fetchBranchSnapshot(
  token: string,
  owner: string,
  repo: string,
  branch: string
): Promise<BranchSnapshot> {
  const refRes = await ghFetch(
    token,
    `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`
  );
  if (!refRes.ok) {
    throw new Error(`Could not read branch "${branch}" from GitHub (HTTP ${refRes.status}).`);
  }
  const refData = (await refRes.json()) as { object: { sha: string } };
  const headCommitSha = refData.object.sha;

  const commitRes = await ghFetch(
    token,
    `/repos/${owner}/${repo}/git/commits/${headCommitSha}`
  );
  if (!commitRes.ok) {
    throw new Error(`Could not read latest commit (HTTP ${commitRes.status}).`);
  }
  const commitData = (await commitRes.json()) as { tree: { sha: string } };
  const baseTreeSha = commitData.tree.sha;

  const treeRes = await ghFetch(
    token,
    `/repos/${owner}/${repo}/git/trees/${baseTreeSha}?recursive=1`
  );
  if (!treeRes.ok) {
    throw new Error(`Could not read repository file list (HTTP ${treeRes.status}).`);
  }
  const treeData = (await treeRes.json()) as { tree: GitTreeEntry[] };

  return {
    headCommitSha,
    baseTreeSha,
    tree: treeData.tree ?? [],
  };
}

async function fetchBlobUtf8(
  token: string,
  owner: string,
  repo: string,
  blobSha: string
): Promise<string> {
  const res = await ghFetch(token, `/repos/${owner}/${repo}/git/blobs/${blobSha}`);
  if (!res.ok) {
    throw new Error(`Could not read file from GitHub (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { content: string; encoding: string };
  return data.encoding === "base64" ? base64ToUtf8(data.content) : data.content;
}

async function createGitBlob(
  token: string,
  owner: string,
  repo: string,
  base64Content: string
): Promise<string> {
  const res = await ghFetch(token, `/repos/${owner}/${repo}/git/blobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: base64Content,
      encoding: "base64",
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to upload file to GitHub (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { sha: string };
  return data.sha;
}

interface TreeChange {
  path: string;
  /** null means delete this file */
  sha: string | null;
}

async function commitTreeAtomically(params: {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  headCommitSha: string;
  baseTreeSha: string;
  changes: TreeChange[];
  message: string;
}): Promise<string> {
  const { token, owner, repo, branch, headCommitSha, baseTreeSha, changes, message } =
    params;

  const treeRes = await ghFetch(token, `/repos/${owner}/${repo}/git/trees`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: changes.map((c) => ({
        path: c.path,
        mode: "100644",
        type: "blob",
        sha: c.sha,
      })),
    }),
  });
  if (!treeRes.ok) {
    throw new Error(`Failed to build GitHub tree (HTTP ${treeRes.status}).`);
  }
  const treeData = (await treeRes.json()) as { sha: string };

  const commitRes = await ghFetch(token, `/repos/${owner}/${repo}/git/commits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      tree: treeData.sha,
      parents: [headCommitSha],
    }),
  });
  if (!commitRes.ok) {
    throw new Error(`Failed to create GitHub commit (HTTP ${commitRes.status}).`);
  }
  const commitData = (await commitRes.json()) as { sha: string };

  // force: false guarantees we NEVER overwrite newer commits pushed concurrently
  const updateRefRes = await ghFetch(
    token,
    `/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sha: commitData.sha,
        force: false,
      }),
    }
  );

  if (updateRefRes.status === 422 || updateRefRes.status === 409) {
    throw new ConflictError(
      "Newer changes were published to GitHub while you were uploading. Your draft was kept safely — please refresh and try again."
    );
  }
  if (!updateRefRes.ok) {
    throw new Error(`Failed to update GitHub branch (HTTP ${updateRefRes.status}).`);
  }

  return commitData.sha;
}

/**
 * Computes the next unused numeric muzmur ID by reading `content/.next-id`
 * and scanning all numeric filenames in `content/` and `public/audio/`.
 * Never reuses a number.
 */
async function computeNextNumericId(
  token: string,
  owner: string,
  repo: string,
  tree: GitTreeEntry[]
): Promise<number> {
  let maxSeen = 0;
  let nextIdEntry: GitTreeEntry | undefined;

  for (const entry of tree) {
    if (entry.type !== "blob") continue;
    if (entry.path === "content/.next-id") {
      nextIdEntry = entry;
      continue;
    }
    const contentMatch = /^content\/(\d+)\.txt$/i.exec(entry.path);
    if (contentMatch) {
      const n = Number.parseInt(contentMatch[1], 10);
      if (n > maxSeen) maxSeen = n;
      continue;
    }
    const audioMatch = /^(?:public\/)?audio\/(\d+)\.m4a$/i.exec(entry.path);
    if (audioMatch) {
      const n = Number.parseInt(audioMatch[1], 10);
      if (n > maxSeen) maxSeen = n;
    }
  }

  let fileNext = 1;
  if (nextIdEntry) {
    try {
      const raw = await fetchBlobUtf8(token, owner, repo, nextIdEntry.sha);
      const parsed = Number.parseInt(raw.trim(), 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        fileNext = parsed;
      }
    } catch {
      // Fall back to maxSeen + 1
    }
  }

  return Math.max(fileNext, maxSeen + 1);
}

function formatMuzmurId(num: number): string {
  return String(num).padStart(3, "0");
}

function isExistingRepoId(id: string): boolean {
  return /^\d+$/.test(id);
}

export interface PublishDraftResult {
  commitSha: string;
  assignedIds: string[];
  audioRepoSizeMB: number;
  audioRepoWarning: boolean;
}

export interface PublishBatchResult {
  commitSha: string;
  publishedCount: number;
  assignedIds: string[];
  audioRepoSizeMB: number;
  audioRepoWarning: boolean;
}

/**
 * Publishes one or more drafts (new, edit, merged, or delete) in a single atomic GitHub commit.
 * - Compresses local audio on the phone via ffmpeg.wasm (M4A, AAC, mono, 48 kbps). Never uploads original.
 * - Checks for conflicts so newer changes on GitHub are never overwritten.
 * - Allocates new monotonic IDs via `content/.next-id` so numbers are never reused.
 * - Warns if audio repository reaches 850 MB.
 */
export async function publishDraftsBatchToGitHub(params: {
  config: AdminConfig;
  drafts: MuzmurDraft[];
  loadAudioBlob: (draftId: string, versionId: string) => Promise<Blob | null>;
  onProgress?: (progress: PublishProgress) => void;
}): Promise<PublishBatchResult> {
  const { config, drafts, loadAudioBlob, onProgress } = params;

  if (drafts.length === 0) {
    throw new Error("Please select at least one draft to publish.");
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("You are offline. Connect to the internet and tap Try again — your drafts are saved.");
  }

  // Validate all non-delete drafts have a title and at least one version with lyrics
  for (const draft of drafts) {
    if (draft.kind === "delete") continue;
    const mainTitle = draft.title.trim();
    if (!mainTitle) {
      throw new Error("Please enter a title before publishing.");
    }
    const hasLyrics = draft.versions.some(
      (v) =>
        v.refrainText.trim().length > 0 ||
        v.verses.some((stanza) => stanza.trim().length > 0)
    );
    if (!hasLyrics) {
      throw new Error(`Please add lyrics (refrain or verse) to “${mainTitle}” before publishing.`);
    }
  }

  onProgress?.({ stage: "checking", percent: 5 });

  const { owner, repo } = parseRepoSlug(config.repo);
  const branch = config.branch || DEFAULT_GITHUB_BRANCH;

  const [snapshot, sizeStatus] = await Promise.all([
    fetchBranchSnapshot(config.token, owner, repo, branch),
    checkAudioRepoSize(config),
  ]);

  const treeByPath = new Map(snapshot.tree.map((e) => [e.path, e]));

  // Conflict check for all edit and delete drafts
  for (const draft of drafts) {
    if ((draft.kind === "edit" || draft.kind === "delete") && draft.baseSnapshot) {
      for (const [verId, baseFingerprint] of Object.entries(draft.baseSnapshot)) {
        const txtPath = `content/${verId}.txt`;
        const remoteEntry = treeByPath.get(txtPath);
        if (!remoteEntry) {
          if (draft.kind === "delete") continue;
          throw new ConflictError(
            `Song ${verId} was deleted on GitHub after you opened it. Your draft is kept safely — review the latest list before publishing.`
          );
        }
        const remoteRaw = await fetchBlobUtf8(
          config.token,
          owner,
          repo,
          remoteEntry.sha
        );
        const remoteFingerprint = normalizeTxtForConflictCheck(remoteRaw);
        if (remoteFingerprint !== baseFingerprint) {
          throw new ConflictError(
            `Song ${verId} was edited on GitHub after you started this draft. Your draft is kept safely so newer changes are not overwritten.`
          );
        }
      }
    }
  }

  // Allocate permanent monotonic IDs for any new drafts or newly added versions
  let nextNum = await computeNextNumericId(
    config.token,
    owner,
    repo,
    snapshot.tree
  );
  const initialNextNum = nextNum;

  const assignedByDraft = new Map<string, string[]>();
  const allAssignedIds: string[] = [];

  for (const draft of drafts) {
    if (draft.kind === "delete") {
      assignedByDraft.set(draft.id, []);
      continue;
    }
    const ids = draft.versions.map((v) => {
      if (draft.kind === "edit" && isExistingRepoId(v.id)) {
        return v.id;
      }
      const allocated = formatMuzmurId(nextNum);
      nextNum += 1;
      return allocated;
    });
    assignedByDraft.set(draft.id, ids);
    allAssignedIds.push(...ids);
  }

  // Collect all local audio blobs across all drafts in the batch
  const localAudioItems: {
    draftId: string;
    draftTitle: string;
    version: MuzmurDraft["versions"][number];
    assignedId: string;
  }[] = [];

  for (const draft of drafts) {
    if (draft.kind === "delete") continue;
    const ids = assignedByDraft.get(draft.id) ?? [];
    draft.versions.forEach((v, idx) => {
      if (v.audio?.source === "local") {
        localAudioItems.push({
          draftId: draft.id,
          draftTitle: draft.title.trim(),
          version: v,
          assignedId: ids[idx],
        });
      }
    });
  }

  const compressedAudioMap = new Map<
    string,
    { bytes: Uint8Array; size: number; sha256Short: string }
  >();

  if (localAudioItems.length > 0) {
    const { compressAudioToM4A } = await import("./audioCompress");

    for (let i = 0; i < localAudioItems.length; i++) {
      const item = localAudioItems[i];
      const blob = await loadAudioBlob(item.draftId, item.version.id);
      if (!blob) {
        const versionName = item.version.label || item.assignedId;
        const targetDesc = item.draftTitle
          ? `"${item.draftTitle}" (${versionName})`
          : `"${versionName}"`;
        throw new Error(
          `Could not find the recorded audio for ${targetDesc} on this phone. Re-attach the recording and try again.`
        );
      }

      const compressed = await compressAudioToM4A(
        blob,
        item.version.audio?.name || `${item.assignedId}.m4a`,
        (stage, pct) => {
          const base = Math.round((i / localAudioItems.length) * 100);
          const span = Math.round(100 / localAudioItems.length);
          const combined =
            stage === "loading-ffmpeg"
              ? Math.round(pct * 0.25)
              : Math.min(99, Math.round(25 + (base + (pct * span) / 100) * 0.5));
          onProgress?.({
            stage,
            percent: combined,
            detail:
              localAudioItems.length > 1
                ? `${i + 1}/${localAudioItems.length}`
                : undefined,
          });
        }
      );

      compressedAudioMap.set(item.assignedId, compressed);
    }
  }

  onProgress?.({ stage: "uploading", percent: 78 });

  const treeChangeMap = new Map<string, string | null>();

  // Resolve active audio stash repo from shared content/audio-repos.json (or legacy config.audioRepo)
  let activeAudioEntry: AudioRepoEntry | null = null;
  const audioReposBlob = treeByPath.get(AUDIO_REPOS_MANIFEST_PATH);
  if (audioReposBlob) {
    try {
      const rawManifest = await fetchBlobUtf8(
        config.token,
        owner,
        repo,
        audioReposBlob.sha
      );
      const manifest = parseAudioReposManifest(rawManifest);
      if (manifest.activeRepo) {
        activeAudioEntry =
          manifest.repos.find(
            (r) => r.repo.toLowerCase() === manifest.activeRepo!.toLowerCase()
          ) ?? null;
      }
    } catch {
      activeAudioEntry = null;
    }
  } else if (
    config.audioRepo &&
    config.audioRepo.trim() &&
    config.audioRepo.trim() !== config.repo
  ) {
    const parsed = parseRepoSlug(config.audioRepo);
    activeAudioEntry = {
      repo: `${parsed.owner}/${parsed.repo}`,
      baseUrl: normalizeBaseUrl(
        config.audioBaseUrl || "",
        parsed.owner,
        parsed.repo
      ),
      branch: DEFAULT_GITHUB_BRANCH,
    };
  }

  const useSeparateAudioRepo = Boolean(
    activeAudioEntry && activeAudioEntry.repo.toLowerCase() !== config.repo.toLowerCase()
  );

  let externalAudioIndex: Record<string, { url: string; size: number; hash: string }> | null =
    null;
  let externalAudioIndexDirty = false;

  const indexEntry = treeByPath.get("content/audio-index.json");
  if (useSeparateAudioRepo || indexEntry) {
    if (indexEntry) {
      try {
        const raw = await fetchBlobUtf8(config.token, owner, repo, indexEntry.sha);
        externalAudioIndex = JSON.parse(raw);
      } catch {
        externalAudioIndex = {};
      }
    } else if (useSeparateAudioRepo) {
      externalAudioIndex = {};
    }
  }

  if (useSeparateAudioRepo && activeAudioEntry && compressedAudioMap.size > 0) {
    const audioParsed = parseRepoSlug(activeAudioEntry.repo);
    const audioBranch = activeAudioEntry.branch?.trim() || DEFAULT_GITHUB_BRANCH;
    const audioBaseUrl = normalizeBaseUrl(
      activeAudioEntry.baseUrl,
      audioParsed.owner,
      audioParsed.repo
    );

    const audioSnap = await fetchBranchSnapshot(
      config.token,
      audioParsed.owner,
      audioParsed.repo,
      audioBranch
    );
    const audioTreeChanges: TreeChange[] = [];
    for (const [verId, audioData] of compressedAudioMap.entries()) {
      const blobSha = await createGitBlob(
        config.token,
        audioParsed.owner,
        audioParsed.repo,
        uint8ToBase64(audioData.bytes)
      );
      audioTreeChanges.push({ path: `audio/${verId}.m4a`, sha: blobSha });
      if (!externalAudioIndex) externalAudioIndex = {};
      externalAudioIndex[verId] = {
        url: `${audioBaseUrl}${verId}.m4a`,
        size: audioData.size,
        hash: audioData.sha256Short,
      };
      externalAudioIndexDirty = true;
    }
    await commitTreeAtomically({
      token: config.token,
      owner: audioParsed.owner,
      repo: audioParsed.repo,
      branch: audioBranch,
      headCommitSha: audioSnap.headCommitSha,
      baseTreeSha: audioSnap.baseTreeSha,
      changes: audioTreeChanges,
      message:
        drafts.length === 1
          ? `Upload compressed audio for ${drafts[0].title.trim()}`
          : `Upload compressed audio for ${drafts.length} drafts`,
    });
  } else {
    for (const [verId, audioData] of compressedAudioMap.entries()) {
      const blobSha = await createGitBlob(
        config.token,
        owner,
        repo,
        uint8ToBase64(audioData.bytes)
      );
      treeChangeMap.set(`public/audio/${verId}.m4a`, blobSha);
    }
  }

  onProgress?.({ stage: "uploading", percent: 86 });

  let addedCount = 0;
  let updatedCount = 0;
  let deletedCount = 0;

  for (const draft of drafts) {
    if (draft.kind === "delete") {
      deletedCount += 1;
      const versionIds = draft.originalVersionIds ?? (draft.sourceMuzmurId ? [draft.sourceMuzmurId] : []);
      for (const verId of versionIds) {
        const txtPath = `content/${verId}.txt`;
        if (treeByPath.has(txtPath)) {
          treeChangeMap.set(txtPath, null);
        }
        const audioPath = `public/audio/${verId}.m4a`;
        if (treeByPath.has(audioPath)) {
          treeChangeMap.set(audioPath, null);
        }
        if (externalAudioIndex && externalAudioIndex[verId]) {
          delete externalAudioIndex[verId];
          externalAudioIndexDirty = true;
        }
      }
      continue;
    }

    if (draft.kind === "edit") updatedCount += 1;
    else addedCount += 1;

    const mainTitle = draft.title.trim();
    const assignedVersionIds = assignedByDraft.get(draft.id) ?? [];
    const isGrouped = draft.versions.length > 1;
    const groupId = isGrouped
      ? draft.sourceMuzmurId || assignedVersionIds[0]
      : undefined;

    for (let i = 0; i < draft.versions.length; i++) {
      const v = draft.versions[i];
      const verId = assignedVersionIds[i];
      const txt = serializeDraftVersionToTxt(v, {
        mainTitle,
        isGrouped,
        groupId,
        versionIndex: i,
      });
      const txtSha = await createGitBlob(
        config.token,
        owner,
        repo,
        utf8ToBase64(txt)
      );
      treeChangeMap.set(`content/${verId}.txt`, txtSha);

      if (draft.kind === "edit" && v.audio === null) {
        const existingAudioPath = `public/audio/${verId}.m4a`;
        if (treeByPath.has(existingAudioPath)) {
          treeChangeMap.set(existingAudioPath, null);
        }
        if (externalAudioIndex && externalAudioIndex[verId]) {
          delete externalAudioIndex[verId];
          externalAudioIndexDirty = true;
        }
      }
    }

    if (draft.kind === "edit" && draft.originalVersionIds) {
      const keptIds = new Set(assignedVersionIds);
      for (const oldId of draft.originalVersionIds) {
        if (!keptIds.has(oldId)) {
          const oldTxt = `content/${oldId}.txt`;
          if (treeByPath.has(oldTxt)) {
            treeChangeMap.set(oldTxt, null);
          }
          const oldAudio = `public/audio/${oldId}.m4a`;
          if (treeByPath.has(oldAudio)) {
            treeChangeMap.set(oldAudio, null);
          }
          if (externalAudioIndex && externalAudioIndex[oldId]) {
            delete externalAudioIndex[oldId];
            externalAudioIndexDirty = true;
          }
        }
      }
    }
  }

  if (externalAudioIndex && externalAudioIndexDirty) {
    const indexSha = await createGitBlob(
      config.token,
      owner,
      repo,
      utf8ToBase64(JSON.stringify(externalAudioIndex, null, 2) + "\n")
    );
    treeChangeMap.set("content/audio-index.json", indexSha);
  }

  // Always update content/.next-id if new IDs were allocated, any song was deleted, or file doesn't exist yet
  if (nextNum !== initialNextNum || deletedCount > 0 || !treeByPath.has("content/.next-id")) {
    const nextIdSha = await createGitBlob(
      config.token,
      owner,
      repo,
      utf8ToBase64(`${nextNum}\n`)
    );
    treeChangeMap.set("content/.next-id", nextIdSha);
  }

  const treeChanges: TreeChange[] = Array.from(treeChangeMap.entries()).map(
    ([path, sha]) => ({ path, sha })
  );

  if (treeChanges.length === 0) {
    throw new Error("Selected changes are already up to date on GitHub.");
  }

  onProgress?.({ stage: "uploading", percent: 94 });

  let commitMessage: string;
  if (drafts.length === 1) {
    const d = drafts[0];
    if (d.kind === "delete") {
      commitMessage = `Delete muzmur: ${d.title.trim()} (${(d.originalVersionIds ?? []).join(", ")})`;
    } else {
      const actionWord = d.kind === "edit" ? "Update" : "Add";
      commitMessage = `${actionWord} muzmur: ${d.title.trim()} (${(assignedByDraft.get(d.id) ?? []).join(", ")})`;
    }
  } else {
    const parts: string[] = [];
    if (addedCount > 0) parts.push(`${addedCount} added`);
    if (updatedCount > 0) parts.push(`${updatedCount} updated`);
    if (deletedCount > 0) parts.push(`${deletedCount} deleted`);
    commitMessage = `Publish ${drafts.length} changes (${parts.join(", ")})`;
  }

  const commitSha = await commitTreeAtomically({
    token: config.token,
    owner,
    repo,
    branch,
    headCommitSha: snapshot.headCommitSha,
    baseTreeSha: snapshot.baseTreeSha,
    changes: treeChanges,
    message: commitMessage,
  });

  const addedAudioBytes = Array.from(compressedAudioMap.values()).reduce(
    (sum, a) => sum + a.size,
    0
  );
  const updatedSizeMB =
    Math.round((sizeStatus.sizeMB + addedAudioBytes / (1024 * 1024)) * 10) / 10;

  onProgress?.({ stage: "done", percent: 100 });

  return {
    commitSha,
    publishedCount: drafts.length,
    assignedIds: allAssignedIds,
    audioRepoSizeMB: updatedSizeMB,
    audioRepoWarning: updatedSizeMB >= AUDIO_REPO_WARN_MB,
  };
}

/**
 * Publishes an add, edit, or merged multi-version draft from the phone to GitHub.
 */
export async function publishDraftToGitHub(params: {
  config: AdminConfig;
  draft: MuzmurDraft;
  loadAudioBlob: (draftId: string, versionId: string) => Promise<Blob | null>;
  onProgress?: (progress: PublishProgress) => void;
}): Promise<PublishDraftResult> {
  const res = await publishDraftsBatchToGitHub({
    config: params.config,
    drafts: [params.draft],
    loadAudioBlob: params.loadAudioBlob,
    onProgress: params.onProgress,
  });
  return {
    commitSha: res.commitSha,
    assignedIds: res.assignedIds,
    audioRepoSizeMB: res.audioRepoSizeMB,
    audioRepoWarning: res.audioRepoWarning,
  };
}

/**
 * Deletes a muzmur (and all of its versions & audio files) from GitHub.
 * - Checks for conflicts so newer changes on GitHub are not silently deleted.
 * - Preserves / advances `content/.next-id` so deleted numbers are NEVER reused.
 */
export async function deleteMuzmurFromGitHub(params: {
  config: AdminConfig;
  muzmur: Muzmur;
  onProgress?: (progress: PublishProgress) => void;
}): Promise<{ commitSha: string }> {
  const { config, muzmur, onProgress } = params;

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("You are offline. Connect to the internet to delete this song.");
  }

  onProgress?.({ stage: "checking", percent: 15 });

  const { owner, repo } = parseRepoSlug(config.repo);
  const branch = config.branch || DEFAULT_GITHUB_BRANCH;
  const snapshot = await fetchBranchSnapshot(config.token, owner, repo, branch);
  const treeByPath = new Map(snapshot.tree.map((e) => [e.path, e]));

  const versions = getVersions(muzmur);
  const expectedSnapshot = buildMuzmurBaseSnapshot(muzmur);

  // Conflict check: ensure none of the files were edited more recently on GitHub
  for (const v of versions) {
    const txtPath = `content/${v.id}.txt`;
    const remoteEntry = treeByPath.get(txtPath);
    if (!remoteEntry) continue;
    const remoteRaw = await fetchBlobUtf8(
      config.token,
      owner,
      repo,
      remoteEntry.sha
    );
    const remoteFingerprint = normalizeTxtForConflictCheck(remoteRaw);
    if (remoteFingerprint !== expectedSnapshot[v.id]) {
      throw new ConflictError(
        `Song ${v.id} was updated on GitHub after your app loaded it. Refresh the list before deleting so newer changes are not lost.`
      );
    }
  }

  // Ensure content/.next-id is at least maxExistingNumericId + 1 BEFORE deleting,
  // so deleting the highest-numbered muzmur NEVER causes its number to be reused!
  const safeNextNum = await computeNextNumericId(
    config.token,
    owner,
    repo,
    snapshot.tree
  );

  onProgress?.({ stage: "uploading", percent: 60 });

  const treeChanges: TreeChange[] = [];
  for (const v of versions) {
    const txtPath = `content/${v.id}.txt`;
    if (treeByPath.has(txtPath)) {
      treeChanges.push({ path: txtPath, sha: null });
    }
    const audioPath = `public/audio/${v.id}.m4a`;
    if (treeByPath.has(audioPath)) {
      treeChanges.push({ path: audioPath, sha: null });
    }
  }

  if (treeChanges.length === 0) {
    throw new Error("This song is already removed from GitHub.");
  }

  // Persist monotonic next-id counter
  const nextIdSha = await createGitBlob(
    config.token,
    owner,
    repo,
    utf8ToBase64(`${safeNextNum}\n`)
  );
  treeChanges.push({ path: "content/.next-id", sha: nextIdSha });

  onProgress?.({ stage: "uploading", percent: 85 });

  const commitSha = await commitTreeAtomically({
    token: config.token,
    owner,
    repo,
    branch,
    headCommitSha: snapshot.headCommitSha,
    baseTreeSha: snapshot.baseTreeSha,
    changes: treeChanges,
    message: `Delete muzmur: ${muzmur.title} (${versions.map((v) => v.id).join(", ")})`,
  });

  onProgress?.({ stage: "done", percent: 100 });
  return { commitSha };
}
