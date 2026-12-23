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

function parseArgs(argv) {
  const args = {
    sourceDir: path.join(ROOT_DIR, "Samples"),
    outDir: path.join(ROOT_DIR, "dist"),
    audioBaseUrl: "audio/",
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === "--source" || arg === "-s") && argv[i + 1]) {
      args.sourceDir = path.resolve(ROOT_DIR, argv[++i]);
    } else if ((arg === "--out" || arg === "-o") && argv[i + 1]) {
      args.outDir = path.resolve(ROOT_DIR, argv[++i]);
    } else if (arg === "--audio-base-url" && argv[i + 1]) {
      args.audioBaseUrl = argv[++i];
    }
  }

  return args;
}

async function resolveFfmpeg() {
  // 1. Prefer system ffmpeg if available on PATH
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    // Fall through to bundled ffmpeg-static
  }

  // 2. Fallback to ffmpeg-static from node_modules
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

  // Strip UTF-8 BOM if present and normalize line endings
  const content = rawContent.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rawLines = content.split("\n");

  // Find first non-empty line for title:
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

  // Optional header fields (length, group, group-title, version/tab, melody) before lyrics begin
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

  // Parse body: refrain, verses (started by አዝ፡-), and optional translation (--- ትርጉም ---)
  const refrain = [];
  const verses = [];
  const translation = [];

  let mode = "refrain"; // "refrain" | "verse" | "translation"
  let currentVerse = null;

  for (; idx < rawLines.length; idx++) {
    const line = collapseSpaces(rawLines[idx]);
    if (line === "") continue;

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

  // Remove any empty verses
  const nonEmptyVerses = verses.filter((v) => v.length > 0);

  if (refrain.length === 0 && nonEmptyVerses.length === 0) {
    errors.push(`${fileName}: No lyrics found after the title.`);
    return { errors };
  }

  // Count original lines: refrain counts once + all verse lines; translation does not count
  const verseLineCount = nonEmptyVerses.reduce((sum, v) => sum + v.length, 0);
  const lineCount = refrain.length + verseLineCount;
  const length = lengthOverride ?? (lineCount <= 4 ? "short" : "long");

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

async function main() {
  const args = parseArgs(process.argv.slice(2));

  console.log("========================================");
  console.log("  Qedus Zema (ቅዱስ ዜማ) - Publish Script");
  console.log("========================================\n");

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

  // Report orphan audio files (audio without a matching .txt file)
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
      } catch (err) {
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

  // Group ONLY entries with an explicit `group:` header (never auto-group by title)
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
      const record = {
        id: e.id,
        title: e.title,
        length: e.length,
        lineCount: e.lineCount,
        refrain: e.refrain,
        verses: e.verses,
        translation: e.translation,
        ...(e.melody ? { melody: e.melody } : {}),
        audio: e.audio,
      };
      muzmurs.push(record);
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
        audio: first.audio,
        versions,
      });
    }
  }

  const catalog = {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: muzmurs.length,
    muzmurs,
  };

  const catalogPath = path.join(args.outDir, "catalog.json");
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n", "utf8");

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
