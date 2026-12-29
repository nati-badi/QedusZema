import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const AUDIO_EXTENSIONS = new Set([
  ".wav",
  ".mp3",
  ".m4a",
  ".ogg",
  ".opus",
  ".aac",
  ".flac",
  ".amr",
]);

const VERSE_MARKER = "አዝ፡-";
const TRANSLATION_MARKER = "--- ትርጉም ---";
const SYNC_MARKER = "--- sync ---";
const SYNC_LINE_REGEX = /^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(-?\d+)(?::(\d+))?(?:\s*\|.*)?$/;
const AUDIO_REPO_WARN_BYTES = 850 * 1024 * 1024; // 850 MB

function parseSyncCueLine(line) {
  const match = line.trim().match(SYNC_LINE_REGEX);
  if (!match) return null;
  const mins = Number.parseInt(match[1], 10);
  const secs = Number.parseInt(match[2], 10);
  const fracRaw = match[3] ?? "0";
  const frac = Number.parseInt(fracRaw.padEnd(3, "0").slice(0, 3), 10) / 1000;
  const lineIndex = Number.parseInt(match[4], 10);
  const wordIndex =
    match[5] !== undefined ? Number.parseInt(match[5], 10) : undefined;
  if (!Number.isFinite(mins) || !Number.isFinite(secs) || !Number.isFinite(lineIndex) || lineIndex < -1) {
    return null;
  }
  const time = Math.round((mins * 60 + secs + frac) * 100) / 100;
  return wordIndex !== undefined && Number.isFinite(wordIndex) && wordIndex >= 0
    ? { time, lineIndex, wordIndex }
    : { time, lineIndex };
}

function parseArgs(argv) {
  const args = {
    sourceDir: path.join(ROOT_DIR, "Samples"),
    outDir: path.join(ROOT_DIR, "dist"),
    audioBaseUrl: "audio/",
    catalogOnly: false,
    mergeIntoRepo: false,
    force: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === "--source" || arg === "-s") && argv[i + 1]) {
      args.sourceDir = path.resolve(ROOT_DIR, argv[++i]);
    } else if ((arg === "--out" || arg === "-o") && argv[i + 1]) {
      args.outDir = path.resolve(ROOT_DIR, argv[++i]);
    } else if (arg === "--audio-base-url" && argv[i + 1]) {
      args.audioBaseUrl = argv[++i];
    } else if (arg === "--catalog-only") {
      args.catalogOnly = true;
    } else if (arg === "--merge-into-repo") {
      args.mergeIntoRepo = true;
    } else if (arg === "--force") {
      args.force = true;
    }
  }

  return args;
}

async function resolveFfmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    // Fall through to bundled ffmpeg-static
  }

  try {
    const mod = await import("ffmpeg-static");
    const binPath = mod.default;
    if (binPath && fs.existsSync(binPath)) {
      return binPath;
    }
  } catch {
    // Not installed
  }

  return null;
}

function collapseSpaces(line) {
  return line.replace(/\s+/g, " ").trim();
}

function parseMuzmurText(rawContent, fileName) {
  const errors = [];

  const content = rawContent.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rawLines = content.split("\n");

  let idx = 0;
  while (idx < rawLines.length && rawLines[idx].trim() === "") {
    idx++;
  }

  if (idx >= rawLines.length) {
    errors.push(`${fileName}: File is empty.`);
    return { errors };
  }

  const firstLine = collapseSpaces(rawLines[idx]);
  if (!/^title\s*:/i.test(firstLine)) {
    errors.push(
      `${fileName}: First line must start with "title:" (found "${firstLine}").`
    );
    return { errors };
  }

  const title = collapseSpaces(firstLine.replace(/^title\s*:/i, ""));
  if (!title) {
    errors.push(`${fileName}: Title after "title:" is empty.`);
    return { errors };
  }
  idx++;

  let lengthOverride = null;
  let group = null;
  let groupTitle = null;
  let versionLabel = null;
  let melody = null;
  while (idx < rawLines.length) {
    const trimmed = collapseSpaces(rawLines[idx]);
    if (trimmed === "") {
      idx++;
      continue;
    }
    if (/^length\s*:/i.test(trimmed)) {
      const val = collapseSpaces(trimmed.replace(/^length\s*:/i, "")).toLowerCase();
      if (val !== "short" && val !== "long") {
        errors.push(
          `${fileName}: "length:" must be "short" or "long" (found "${val}").`
        );
        return { errors };
      }
      lengthOverride = val;
      idx++;
      continue;
    }
    if (/^group\s*:/i.test(trimmed)) {
      const val = collapseSpaces(trimmed.replace(/^group\s*:/i, ""));
      if (!val) {
        errors.push(`${fileName}: Value after "group:" is empty.`);
        return { errors };
      }
      group = val;
      idx++;
      continue;
    }
    if (/^group[-_]?title\s*:/i.test(trimmed)) {
      const val = collapseSpaces(trimmed.replace(/^group[-_]?title\s*:/i, ""));
      if (val) groupTitle = val;
      idx++;
      continue;
    }
    if (/^(version|tab)\s*:/i.test(trimmed)) {
      const val = collapseSpaces(trimmed.replace(/^(version|tab)\s*:/i, ""));
      if (val) versionLabel = val;
      idx++;
      continue;
    }
    if (/^melody\s*:/i.test(trimmed)) {
      const val = collapseSpaces(trimmed.replace(/^melody\s*:/i, ""));
      if (val) melody = val;
      idx++;
      continue;
    }
    break;
  }

  const refrain = [];
  const verses = [];
  const translation = [];
  const syncedLyrics = [];

  let mode = "refrain";
  let currentVerse = null;

  for (; idx < rawLines.length; idx++) {
    const line = collapseSpaces(rawLines[idx]);
    if (line === "") continue;

    if (line.toLowerCase() === SYNC_MARKER) {
      mode = "sync";
      continue;
    }

    if (mode === "sync") {
      const cue = parseSyncCueLine(line);
      if (cue) syncedLyrics.push(cue);
      continue;
    }

    if (line === TRANSLATION_MARKER) {
      mode = "translation";
      continue;
    }

    if (mode === "translation") {
      translation.push(line);
      continue;
    }

    if (line === VERSE_MARKER || line.startsWith(VERSE_MARKER)) {
      mode = "verse";
      currentVerse = [];
      verses.push(currentVerse);
      const rest = collapseSpaces(line.slice(VERSE_MARKER.length));
      if (rest) {
        currentVerse.push(rest);
      }
      continue;
    }

    if (mode === "refrain") {
      refrain.push(line);
    } else if (mode === "verse") {
      currentVerse.push(line);
    }
  }

  const nonEmptyVerses = verses.filter((v) => v.length > 0);

  if (refrain.length === 0 && nonEmptyVerses.length === 0) {
    errors.push(`${fileName}: No lyrics found after the title.`);
    return { errors };
  }

  const verseLineCount = nonEmptyVerses.reduce((sum, v) => sum + v.length, 0);
  const lineCount = refrain.length + verseLineCount;
  const length = lengthOverride ?? (lineCount <= 4 ? "short" : "long");

  syncedLyrics.sort((a, b) => a.time - b.time);

  return {
    errors,
    data: {
      title,
      length,
      lineCount,
      refrain,
      verses: nonEmptyVerses,
      translation: translation.length > 0 ? translation : null,
      melody,
      syncedLyrics: syncedLyrics.length > 0 ? syncedLyrics : null,
      group,
      groupTitle,
      versionLabel,
    },
  };
}

function sha256Short(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 12);
}

function convertAudio(ffmpegBin, inputPath, outputPath) {
  execFileSync(
    ffmpegBin,
    [
      "-y",
      "-i",
      inputPath,
      "-vn",
      "-ac",
      "1",
      "-c:a",
      "aac",
      "-b:a",
      "48k",
      "-movflags",
      "+faststart",
      outputPath,
    ],
    { stdio: "pipe" }
  );
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeTextForCompare(raw) {
  return raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
}

/**
 * Ensures content/.next-id is strictly greater than any numeric ID ever used.
 * Never decreases the counter, so deleted muzmur numbers are never reused.
 */
function syncNextIdFile(contentDir, ids) {
  const nextIdPath = path.join(contentDir, ".next-id");
  let existingNext = 1;
  if (fs.existsSync(nextIdPath)) {
    const parsed = Number.parseInt(fs.readFileSync(nextIdPath, "utf8").trim(), 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      existingNext = parsed;
    }
  }

  let maxSeen = 0;
  for (const id of ids) {
    if (/^\d+$/.test(id)) {
      const n = Number.parseInt(id, 10);
      if (n > maxSeen) maxSeen = n;
    }
  }

  const desiredNext = Math.max(existingNext, maxSeen + 1);
  if (!fs.existsSync(nextIdPath) || desiredNext !== existingNext) {
    fs.writeFileSync(nextIdPath, `${desiredNext}\n`, "utf8");
  }
  return desiredNext;
}

/**
 * Reads optional content/audio-index.json (used when audio is stored in a separate repo).
 * Format: { "001": { "url": "https://...", "size": 12345, "hash": "abcdef123456" } }
 */
function readExternalAudioIndex(contentDir) {
  const indexPath = path.join(contentDir, "audio-index.json");
  if (!fs.existsSync(indexPath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(indexPath, "utf8"));
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function buildCatalogFromEntries(parsedEntries, problems) {
  const standaloneIds = new Set(
    parsedEntries.filter((e) => !e.group).map((e) => e.id)
  );
  const groupedBuckets = new Map();
  const orderedKeys = [];

  for (const entry of parsedEntries) {
    if (!entry.group) {
      orderedKeys.push({ kind: "single", entry });
      continue;
    }

    if (standaloneIds.has(entry.group)) {
      problems.push(
        `${entry.fileName}: "group: ${entry.group}" matches standalone file ${entry.group}.txt. Add "group: ${entry.group}" to ${entry.group}.txt as well to group them. Keeping ${entry.fileName} separate.`
      );
      orderedKeys.push({ kind: "single", entry });
      continue;
    }

    if (!groupedBuckets.has(entry.group)) {
      groupedBuckets.set(entry.group, []);
      orderedKeys.push({ kind: "group", groupId: entry.group });
    }
    groupedBuckets.get(entry.group).push(entry);
  }

  const muzmurs = [];
  for (const item of orderedKeys) {
    if (item.kind === "single") {
      const e = item.entry;
      muzmurs.push({
        id: e.id,
        title: e.title,
        length: e.length,
        lineCount: e.lineCount,
        refrain: e.refrain,
        verses: e.verses,
        translation: e.translation,
        ...(e.melody ? { melody: e.melody } : {}),
        ...(e.syncedLyrics ? { syncedLyrics: e.syncedLyrics } : {}),
        audio: e.audio,
      });
    } else {
      const members = groupedBuckets.get(item.groupId);
      const versions = members.map((e, idx) => ({
        id: e.id,
        label: e.versionLabel || `ቁ ${idx + 1}`,
        title: e.title,
        length: e.length,
        lineCount: e.lineCount,
        refrain: e.refrain,
        verses: e.verses,
        translation: e.translation,
        ...(e.melody ? { melody: e.melody } : {}),
        ...(e.syncedLyrics ? { syncedLyrics: e.syncedLyrics } : {}),
        audio: e.audio,
      }));
      const first = versions[0];
      const sharedTitle =
        members.find((e) => e.groupTitle)?.groupTitle || first.title;

      muzmurs.push({
        id: item.groupId,
        title: sharedTitle,
        length: first.length,
        lineCount: first.lineCount,
        refrain: first.refrain,
        verses: first.verses,
        translation: first.translation,
        ...(first.melody ? { melody: first.melody } : {}),
        ...(first.syncedLyrics ? { syncedLyrics: first.syncedLyrics } : {}),
        audio: first.audio,
        versions,
      });
    }
  }

  return muzmurs;
}

function checkAudioRepoSizeWarning(audioDir, externalAudioIndex) {
  let totalBytes = 0;
  if (fs.existsSync(audioDir)) {
    for (const entry of fs.readdirSync(audioDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const stat = fs.statSync(path.join(audioDir, entry.name));
      totalBytes += stat.size;
    }
  }
  for (const info of Object.values(externalAudioIndex)) {
    if (info && typeof info.size === "number") {
      totalBytes += info.size;
    }
  }
  if (totalBytes >= AUDIO_REPO_WARN_BYTES) {
    console.warn(
      `\n[WARNING] Audio repository size is ${formatBytes(totalBytes)} (>= 850 MB). Consider starting a new audio repository before reaching GitHub Pages' 1 GB limit!`
    );
  }
  return totalBytes;
}

/**
 * Rebuilds catalog.json purely from content/*.txt and existing public/audio/*.m4a
 * (+ optional content/audio-index.json). Used by GitHub Actions and after PC merges.
 */
function runCatalogOnly(contentDir, outDir, audioBaseUrl) {
  if (!fs.existsSync(contentDir)) {
    console.error(`[ERROR] Content folder not found: ${contentDir}`);
    process.exit(1);
  }

  const audioDir = path.join(outDir, "audio");
  const baseUrl = audioBaseUrl.endsWith("/") ? audioBaseUrl : `${audioBaseUrl}/`;
  const externalAudioIndex = readExternalAudioIndex(contentDir);
  const problems = [];

  const entries = fs.readdirSync(contentDir, { withFileTypes: true });
  const txtFiles = new Map();
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (ext !== ".txt") continue;
    const id = path.basename(entry.name, path.extname(entry.name));
    txtFiles.set(id, {
      id,
      name: entry.name,
      path: path.join(contentDir, entry.name),
    });
  }

  const sortedIds = Array.from(txtFiles.keys()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const parsedEntries = [];
  let audioCount = 0;

  for (const id of sortedIds) {
    const txtFile = txtFiles.get(id);
    let rawText;
    try {
      rawText = fs.readFileSync(txtFile.path, "utf8");
    } catch (err) {
      problems.push(`${txtFile.name}: Could not read file (${err.message}).`);
      continue;
    }

    const parsed = parseMuzmurText(rawText, txtFile.name);
    if (parsed.errors.length > 0) {
      problems.push(...parsed.errors);
      continue;
    }

    let audioInfo = null;
    const localM4a = path.join(audioDir, `${id}.m4a`);
    if (fs.existsSync(localM4a)) {
      const stat = fs.statSync(localM4a);
      audioInfo = {
        url: `${baseUrl}${id}.m4a`,
        size: stat.size,
        hash: sha256Short(localM4a),
      };
      audioCount++;
    } else if (externalAudioIndex[id] && externalAudioIndex[id].url) {
      const extInfo = externalAudioIndex[id];
      audioInfo = {
        url: extInfo.url,
        size: Number(extInfo.size) || 0,
        hash: String(extInfo.hash || ""),
      };
      audioCount++;
    }

    parsedEntries.push({
      id,
      fileName: txtFile.name,
      ...parsed.data,
      audio: audioInfo,
    });
  }

  const muzmurs = buildCatalogFromEntries(parsedEntries, problems);
  const nextId = syncNextIdFile(contentDir, sortedIds);

  let builtInPlaylists = [];
  const playlistsFile = path.join(contentDir, "playlists.json");
  if (fs.existsSync(playlistsFile)) {
    try {
      const raw = JSON.parse(fs.readFileSync(playlistsFile, "utf8"));
      if (Array.isArray(raw)) {
        const now = Date.now();
        builtInPlaylists = raw.map((p) => ({
          id: String(p.id),
          name: String(p.name),
          muzmurIds: Array.isArray(p.muzmurIds) ? p.muzmurIds.map(String) : [],
          createdAt: Number(p.createdAt) || now,
          updatedAt: Number(p.updatedAt) || now,
          builtIn: true,
          ...(p.parentId ? { parentId: String(p.parentId) } : {}),
          ...(p.cover ? { cover: String(p.cover) } : {}),
        }));
      }
    } catch (err) {
      problems.push(`playlists.json: failed to parse (${err.message})`);
    }
  }

  fs.mkdirSync(outDir, { recursive: true });
  const catalogPath = path.join(outDir, "catalog.json");
  const catalog = {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: muzmurs.length,
    muzmurs,
    ...(builtInPlaylists.length > 0 ? { playlists: builtInPlaylists } : {}),
  };
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n", "utf8");

  const totalAudioBytes = checkAudioRepoSizeWarning(audioDir, externalAudioIndex);

  console.log("\n----------------------------------------");
  console.log(`Catalog muzmurs   : ${muzmurs.length}`);
  console.log(`Audio linked      : ${audioCount} (${formatBytes(totalAudioBytes)})`);
  console.log(`Next muzmur ID    : ${String(nextId).padStart(3, "0")}`);
  console.log(`Catalog file      : ${catalogPath}`);

  if (problems.length > 0) {
    console.log(`\nProblems found (${problems.length}):`);
    for (const p of problems) {
      console.log(`  - ${p}`);
    }
  } else {
    console.log("\nNo problems found!");
  }
  console.log("----------------------------------------");
}

/**
 * Safe PC merge mode (used by publish.bat):
 * - Pulls new .txt and audio files from sourceDir into content/ and public/audio/
 * - NEVER deletes existing repo files (protects phone additions)
 * - NEVER overwrites an existing content/{id}.txt with different content (protects phone edits)
 * - Converts audio to M4A (AAC, mono, 48 kbps) and never copies/uploads originals
 * - Rebuilds public/catalog.json from ALL repo content
 */
async function runMergeIntoRepo(args) {
  const contentDir = path.join(ROOT_DIR, "content");
  const publicDir = path.join(ROOT_DIR, "public");
  const audioOutDir = path.join(publicDir, "audio");

  fs.mkdirSync(contentDir, { recursive: true });
  fs.mkdirSync(audioOutDir, { recursive: true });

  const problems = [];
  let addedTxt = 0;
  let skippedTxt = 0;
  let convertedAudio = 0;
  let skippedAudio = 0;

  if (fs.existsSync(args.sourceDir)) {
    const entries = fs.readdirSync(args.sourceDir, { withFileTypes: true });
    const txtFiles = [];
    const audioFiles = new Map();

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      const id = path.basename(entry.name, path.extname(entry.name));
      const fullPath = path.join(args.sourceDir, entry.name);

      if (ext === ".txt") {
        txtFiles.push({ id, name: entry.name, path: fullPath });
      } else if (AUDIO_EXTENSIONS.has(ext)) {
        if (!audioFiles.has(id)) audioFiles.set(id, []);
        audioFiles.get(id).push({ id, name: entry.name, path: fullPath, ext });
      }
    }

    // 1. Safely copy new .txt files into content/ (NEVER overwrite existing different files)
    for (const tf of txtFiles) {
      let rawText;
      try {
        rawText = fs.readFileSync(tf.path, "utf8");
      } catch (err) {
        problems.push(`${tf.name}: Could not read file (${err.message}).`);
        continue;
      }

      const parsed = parseMuzmurText(rawText, tf.name);
      if (parsed.errors.length > 0) {
        problems.push(...parsed.errors);
        continue;
      }

      const destTxt = path.join(contentDir, `${tf.id}.txt`);
      if (fs.existsSync(destTxt)) {
        const existingRaw = fs.readFileSync(destTxt, "utf8");
        if (normalizeTextForCompare(existingRaw) !== normalizeTextForCompare(rawText)) {
          if (!args.force) {
            skippedTxt++;
            problems.push(
              `${tf.name}: Skipped because content/${tf.id}.txt already exists in the repository (may have been edited on the phone).`
            );
            continue;
          }
        } else {
          continue; // Identical, nothing to do
        }
      }

      fs.writeFileSync(destTxt, rawText, "utf8");
      addedTxt++;
      console.log(`Added/updated content/${tf.id}.txt`);
    }

    // 2. Convert any new audio files to public/audio/{id}.m4a (NEVER overwrite existing without --force)
    if (audioFiles.size > 0) {
      const ffmpegBin = await resolveFfmpeg();
      if (!ffmpegBin) {
        console.error(
          "[ERROR] FFmpeg was not found. Install FFmpeg or run 'npm install' first."
        );
        process.exit(1);
      }

      for (const [id, list] of audioFiles.entries()) {
        const matchingTxt = path.join(contentDir, `${id}.txt`);
        if (!fs.existsSync(matchingTxt)) {
          const names = list.map((f) => f.name).join(", ");
          problems.push(
            `Audio file without matching lyrics (${names}): skipped because content/${id}.txt does not exist.`
          );
          continue;
        }
        if (list.length > 1) {
          const names = list.map((f) => f.name).join(", ");
          problems.push(
            `${id}: Found multiple audio files (${names}). Keep only one recording per number.`
          );
          continue;
        }

        const outFilePath = path.join(audioOutDir, `${id}.m4a`);
        if (fs.existsSync(outFilePath) && !args.force) {
          skippedAudio++;
          continue;
        }

        const audioFile = list[0];
        try {
          process.stdout.write(`Converting ${audioFile.name} -> public/audio/${id}.m4a... `);
          convertAudio(ffmpegBin, audioFile.path, outFilePath);
          const stat = fs.statSync(outFilePath);
          convertedAudio++;
          console.log(`OK (${formatBytes(stat.size)})`);
        } catch {
          console.log("FAILED");
          problems.push(
            `${audioFile.name}: Could not convert audio to M4A. Original was NOT copied.`
          );
        }
      }
    }
  } else {
    console.log(
      `Note: Drop folder "${args.sourceDir}" not found; rebuilding catalog from existing content/ only.`
    );
  }

  console.log(
    `\nSafe merge summary: +${addedTxt} lyrics, ${skippedTxt} skipped (protected), +${convertedAudio} audio converted, ${skippedAudio} audio already present.`
  );

  if (problems.length > 0) {
    console.log(`\nMerge notices (${problems.length}):`);
    for (const p of problems) {
      console.log(`  - ${p}`);
    }
  }

  // 3. Rebuild public/catalog.json from ALL of content/ + public/audio/
  runCatalogOnly(contentDir, publicDir, args.audioBaseUrl);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  console.log("========================================");
  console.log("  Qedus Zema (ቅዱስ ዜማ) - Publish Script");
  console.log("========================================\n");

  if (args.catalogOnly) {
    runCatalogOnly(args.sourceDir, args.outDir, args.audioBaseUrl);
    return;
  }

  if (args.mergeIntoRepo) {
    await runMergeIntoRepo(args);
    return;
  }

  // Standalone mode (backwards compatible)
  if (!fs.existsSync(args.sourceDir)) {
    console.error(`[ERROR] Source folder not found: ${args.sourceDir}`);
    process.exit(1);
  }

  const ffmpegBin = await resolveFfmpeg();
  if (!ffmpegBin) {
    console.error(
      "[ERROR] FFmpeg was not found. Install FFmpeg or run 'npm install' first."
    );
    process.exit(1);
  }

  const entries = fs.readdirSync(args.sourceDir, { withFileTypes: true });
  const txtFiles = new Map();
  const audioFiles = new Map();
  const problems = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const id = path.basename(entry.name, path.extname(entry.name));
    const fullPath = path.join(args.sourceDir, entry.name);

    if (ext === ".txt") {
      txtFiles.set(id, { id, name: entry.name, path: fullPath });
    } else if (AUDIO_EXTENSIONS.has(ext)) {
      if (!audioFiles.has(id)) {
        audioFiles.set(id, []);
      }
      audioFiles.get(id).push({ id, name: entry.name, path: fullPath, ext });
    }
  }

  if (txtFiles.size === 0) {
    console.error(`[ERROR] No .txt muzmur files found in: ${args.sourceDir}`);
    process.exit(1);
  }

  for (const [id, list] of audioFiles.entries()) {
    if (!txtFiles.has(id)) {
      const names = list.map((f) => f.name).join(", ");
      problems.push(
        `Audio file without matching lyrics (${names}): skipped because ${id}.txt is missing.`
      );
    }
  }

  const audioOutDir = path.join(args.outDir, "audio");
  fs.mkdirSync(audioOutDir, { recursive: true });

  const sortedIds = Array.from(txtFiles.keys()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const parsedEntries = [];
  let audioConvertedCount = 0;
  let totalAudioBytes = 0;

  for (const id of sortedIds) {
    const txtFile = txtFiles.get(id);
    let rawText;
    try {
      rawText = fs.readFileSync(txtFile.path, "utf8");
    } catch (err) {
      problems.push(`${txtFile.name}: Could not read file (${err.message}).`);
      continue;
    }

    const parsed = parseMuzmurText(rawText, txtFile.name);
    if (parsed.errors.length > 0) {
      problems.push(...parsed.errors);
      continue;
    }

    let audioInfo = null;
    const matchedAudios = audioFiles.get(id) ?? [];

    if (matchedAudios.length > 1) {
      const names = matchedAudios.map((f) => f.name).join(", ");
      problems.push(
        `${txtFile.name}: Found multiple audio files (${names}). Keep only one recording per number. Skipping this muzmur.`
      );
      continue;
    }

    if (matchedAudios.length === 1) {
      const audioFile = matchedAudios[0];
      const outFileName = `${id}.m4a`;
      const outFilePath = path.join(audioOutDir, outFileName);

      try {
        process.stdout.write(`Converting ${audioFile.name} -> ${outFileName}... `);
        convertAudio(ffmpegBin, audioFile.path, outFilePath);
        const stat = fs.statSync(outFilePath);
        const hash = sha256Short(outFilePath);
        const baseUrl = args.audioBaseUrl.endsWith("/")
          ? args.audioBaseUrl
          : `${args.audioBaseUrl}/`;

        audioInfo = {
          url: `${baseUrl}${outFileName}`,
          size: stat.size,
          hash,
        };
        audioConvertedCount++;
        totalAudioBytes += stat.size;
        console.log(`OK (${formatBytes(stat.size)})`);
      } catch {
        console.log("FAILED");
        problems.push(
          `${audioFile.name}: Could not convert audio to M4A. Skipping this muzmur.`
        );
        continue;
      }
    }

    parsedEntries.push({
      id,
      fileName: txtFile.name,
      ...parsed.data,
      audio: audioInfo,
    });
  }

  const muzmurs = buildCatalogFromEntries(parsedEntries, problems);

  const catalog = {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: muzmurs.length,
    muzmurs,
  };

  const catalogPath = path.join(args.outDir, "catalog.json");
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n", "utf8");

  checkAudioRepoSizeWarning(audioOutDir, {});

  console.log("\n----------------------------------------");
  console.log(`Published muzmurs : ${muzmurs.length}`);
  console.log(
    `Converted audio   : ${audioConvertedCount} (${formatBytes(totalAudioBytes)})`
  );
  console.log(`Catalog file      : ${catalogPath}`);
  console.log(`Audio folder      : ${audioOutDir}`);

  if (problems.length > 0) {
    console.log(`\nProblems found (${problems.length}):`);
    for (const p of problems) {
      console.log(`  - ${p}`);
    }
  } else {
    console.log("\nNo problems found!");
  }
  console.log("----------------------------------------");
}

main().catch((err) => {
  console.error("[ERROR]", err.message || err);
  process.exit(1);
});
