#!/usr/bin/env python3
"""
1. Versions existing duplicate-title mezmurs in content/ (never deletes; groups them
   under shared `group:` so different melodies can coexist as versions).
2. Parses all 242 mezmurs from the Rebi Mekane Golgota MedhaneAlem 2016 E.C. PDF.
3. Imports them into content/<id>.txt, versioning against existing mezmurs and
   numbered variants within the PDF (never deleting).
4. Updates content/playlists.json with nested folder-in-a-folder built-in playlists
   and Spotify-style cover keys.
"""

import argparse
import collections
import json
import re
from pathlib import Path

import pymupdf

ROOT_DIR = Path(__file__).resolve().parent.parent
CONTENT_DIR = ROOT_DIR / "content"
PLAYLISTS_PATH = CONTENT_DIR / "playlists.json"
DEFAULT_PDF = Path(
    r"c:\Users\NatnaelBadigo\.cursor\projects\c-Users-NatnaelBadigo-Desktop-QedusZema\attachments\1c8892ab-0a42-4c7e-a756-185fec9f1231\2_____________Rebi_____206_E_C_-__1_.pdf"
)

HOMOPHONE_MAP = str.maketrans({
    "ሐ": "ሀ", "ኀ": "ሀ", "ሓ": "ሃ", "ኃ": "ሃ", "ሑ": "ሁ", "ኁ": "ሁ",
    "ሒ": "ሂ", "ኂ": "ሂ", "ሔ": "ሄ", "ኄ": "ሄ", "ሕ": "ህ", "ኅ": "ህ",
    "ሖ": "ሆ", "ኆ": "ሆ",
    "ሠ": "ሰ", "ሡ": "ሱ", "ሢ": "ሲ", "ሣ": "ሳ", "ሤ": "ሴ", "ሥ": "ስ", "ሦ": "ሶ",
    "ዐ": "አ", "ዑ": "ኡ", "ዒ": "ኢ", "ዓ": "አ", "ዔ": "ኤ", "ዕ": "እ", "ዖ": "ኦ", "ኣ": "አ",
    "ጸ": "ፀ", "ጹ": "ፁ", "ጺ": "ፂ", "ጻ": "ፃ", "ጼ": "ፄ", "ጽ": "ፅ", "ጾ": "ፆ",
})

STRIP_RE = re.compile(r"[\s\u1361-\u1368/()\[\]0-9፩-፼\-–—:፡.,!?\"'`ኧኸ]+")


def normalize_title(title: str) -> str:
    """Normalize Amharic/Ge'ez title for grouping versions."""
    # Remove trailing parenthetical notes like (ትርጉም ያለው), (2), (ተክለሃይማኖት)
    t = re.sub(r"\([^)]*\)", "", title)
    # Remove trailing version numbers (Arabic or Ethiopic)
    t = re.sub(r"[\s\-–—]*([0-9]+|[፩-፱]+)\s*$", "", t)
    t = t.translate(HOMOPHONE_MAP)
    t = STRIP_RE.sub("", t)
    return t.strip()


def clean_base_title(title: str) -> str:
    """Strip trailing version numbers like '1', '2', '፩', '፪' for a clean shared title."""
    t = re.sub(r"\s*\(ትርጉም ያለው\)\s*", " ", title)
    t = re.sub(r"[\s\-–—]*([0-9]+|[፩-፱]+)\s*$", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t or title.strip()


def parse_txt_headers(raw: str):
    """Return (headers_dict, body_lines) preserving original body."""
    lines = raw.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    headers = {}
    i = 0
    while i < len(lines) and lines[i].strip() == "":
        i += 1
    while i < len(lines):
        line = lines[i].strip()
        if line == "":
            i += 1
            break
        m = re.match(r"^(title|group|group-title|group_title|version|tab|length|melody)\s*:\s*(.*)$", line, re.I)
        if m:
            key = m.group(1).lower().replace("_", "-")
            if key == "tab":
                key = "version"
            headers[key] = m.group(2).strip()
            i += 1
        else:
            break
    body = "\n".join(lines[i:]).strip()
    return headers, body


def serialize_txt(headers: dict, body: str) -> str:
    out = [f"title: {headers['title']}"]
    if headers.get("group"):
        out.append(f"group: {headers['group']}")
    if headers.get("group-title"):
        out.append(f"group-title: {headers['group-title']}")
    if headers.get("version"):
        out.append(f"version: {headers['version']}")
    if headers.get("length"):
        out.append(f"length: {headers['length']}")
    if headers.get("melody"):
        out.append(f"melody: {headers['melody']}")
    out.append("")
    out.append(body.strip())
    return "\n".join(out) + "\n"


def get_next_numeric_id() -> int:
    next_id_file = CONTENT_DIR / ".next-id"
    existing_next = 1
    if next_id_file.exists():
        try:
            existing_next = int(next_id_file.read_text(encoding="utf-8").strip())
        except ValueError:
            pass
    max_seen = 0
    for p in CONTENT_DIR.glob("*.txt"):
        if p.stem.isdigit():
            max_seen = max(max_seen, int(p.stem))
    return max(existing_next, max_seen + 1)


def version_existing_duplicates(dry_run: bool = False):
    """
    Find existing content/*.txt files that share the same normalized title across
    different standalone/group entries, and group them into versions without deleting.
    """
    entries = []
    for p in sorted(CONTENT_DIR.glob("*.txt"), key=lambda x: (not x.stem.isdigit(), int(x.stem) if x.stem.isdigit() else 0, x.stem)):
        raw = p.read_text(encoding="utf-8", errors="replace")
        headers, body = parse_txt_headers(raw)
        title = headers.get("title", "")
        if not title:
            continue
        entries.append({
            "path": p,
            "id": p.stem,
            "headers": headers,
            "body": body,
            "norm": normalize_title(title),
        })

    by_norm = collections.defaultdict(list)
    for e in entries:
        if len(e["norm"]) >= 3:
            by_norm[e["norm"]].append(e)

    merged_clusters = 0
    updated_files = 0
    for norm_key, items in by_norm.items():
        distinct_buckets = set(e["headers"].get("group") or e["id"] for e in items)
        if len(distinct_buckets) <= 1:
            continue

        # Pick an existing group id if any item already has one, else g<first_id>
        existing_group = next((e["headers"].get("group") for e in items if e["headers"].get("group")), None)
        group_id = existing_group or f"g{items[0]['id']}"
        shared_title = next(
            (e["headers"].get("group-title") for e in items if e["headers"].get("group-title")),
            clean_base_title(items[0]["headers"]["title"]),
        )

        # Assign sequential version labels
        for idx, e in enumerate(items, start=1):
            changed = False
            if e["headers"].get("group") != group_id:
                e["headers"]["group"] = group_id
                changed = True
            if idx == 1 and e["headers"].get("group-title") != shared_title:
                e["headers"]["group-title"] = shared_title
                changed = True
            if not e["headers"].get("version"):
                e["headers"]["version"] = f"ቁ {idx}"
                changed = True
            if changed:
                updated_files += 1
                if not dry_run:
                    e["path"].write_text(serialize_txt(e["headers"], e["body"]), encoding="utf-8")
        merged_clusters += 1

    print(f"[Existing Dedup -> Version] Grouped {merged_clusters} duplicate-title clusters ({updated_files} files updated, 0 deleted).")
    return entries


# Section headings in the Rebi PDF body (pages 6..43)
SECTION_HEADINGS = [
    ("ketera_timket", "የከተራና የጥምቀት መዝሙራት"),
    ("kana_zegelila", "የቃና ዘገሊላ መዝሙራት"),
    ("medhanealem", "የመድኃኔዓለም የምስጋና መዝሙራት"),
    ("mariam", "የእመቤታችን የምስጋና መዝሙራት"),
    ("michael", "የቅዱስ ሚካኤል መዝሙራት"),
    ("gabriel", "የቅዱስ ገብርኤል መዝሙራት"),
    ("teklehaymanot", "የአቡነ ተክለ ሃይማኖት መዝሙራት"),
    ("giorgis", "የቅዱስ ጊዮርጊስ መዝሙራት"),
    ("gebre_menfes_kidus", "የአቡነ ገብረ መንፈስ ቅዱስ መዝሙራት"),
    ("church", "ስለ ቅድስት ቤተ ክርስቲያን መዝሙራት"),
    ("stephen", "ስለ ቀዳሜ ሰማዕት እስጢፋኖስ"),
    ("john_chrysostom", "ስለ ቅዱስ ዮሐንስ አፈወርቅ"),
    ("ethiopia", "ስለ ሀገራችን ኢትዮጵያ መዝሙራት"),
    ("arsema", "ስለ ቅድስት አርሴማ መዝሙራት"),
    ("philip", "ስለ ቅዱስ ፊልጶስ መዝሙራት"),
]

HEADER_NOISE_RE = re.compile(
    r"^(የረቢ መካነ ጎልጎታ|የዜማና ጸሎት ማስተባበሪያ|\d+\s*\|\s*P\s*a\s*g\s*e|በስመ አብ ወወልድ ወመንፈስ ቅዱስ$|አሐዱ አምላክ አሜን$|ረጃጅም መዝሙራት$)"
)
MEZMUR_START_RE = re.compile(r"^(\d{1,3})\.(?:\s*(.*))?$")
AZ_RE = re.compile(r"^አዝ[\s.…\-–—:፡]*")
TRANS_RE = re.compile(r"^ትርጉም\s*[:፡\-–—]*\s*(.*)$")


def parse_rebi_pdf(pdf_path: Path):
    """Extract all 242 mezmurs from pages 6..43 of the Rebi PDF."""
    doc = pymupdf.open(str(pdf_path))
    raw_lines = []
    # Pages 0..4 are TOC; body starts on page index 5 (page 6)
    for page_idx in range(5, len(doc)):
        text = doc[page_idx].get_text("text")
        for line in text.split("\n"):
            s = re.sub(r"\s+", " ", line).strip()
            if not s or HEADER_NOISE_RE.match(s):
                continue
            raw_lines.append(s)

    mezmurs = []
    current_section = "ketera_timket"
    current = None
    i = 0
    while i < len(raw_lines):
        line = raw_lines[i]

        # Check section heading
        matched_sec = None
        for sec_key, sec_prefix in SECTION_HEADINGS:
            if line.startswith(sec_prefix) or (sec_key == "philip" and "ቅዱስ ፊልጶስ መዝሙራት" in line):
                matched_sec = sec_key
                break
        if matched_sec:
            current_section = matched_sec
            # Skip wrapped second line of section heading like "ቀን)" or "መዝሙራት"
            if i + 1 < len(raw_lines) and raw_lines[i + 1] in ("ቀን)", "መዝሙራት"):
                i += 2
            else:
                i += 1
            continue

        # Check new numbered mezmur
        m = MEZMUR_START_RE.match(line)
        if m:
            num = int(m.group(1))
            # Guard against accidental numeric lines inside lyrics (must be sequential or close)
            expected = (current["num"] + 1) if current else 1
            if current is None or abs(num - expected) <= 2:
                if current:
                    mezmurs.append(current)
                title = (m.group(2) or "").strip()
                if not title and i + 1 < len(raw_lines):
                    i += 1
                    title = raw_lines[i].strip()
                # Check if title wrapped onto next line
                if i + 1 < len(raw_lines):
                    nxt = raw_lines[i + 1]
                    if (
                        (nxt.startswith("(") and nxt.endswith(")"))
                        or nxt in ("መድኃኔዓለም", "እግዚአብሔር", "መንበሩ", "ጥበባት")
                    ):
                        title = f"{title} {nxt}".strip()
                        i += 1
                current = {
                    "num": num,
                    "section": current_section,
                    "title": title,
                    "lines": [],
                }
                i += 1
                continue

        if current is not None:
            current["lines"].append(line)
        i += 1

    if current:
        mezmurs.append(current)

    return mezmurs


def format_mezmur_body(lines: list[str]) -> str:
    """Convert raw PDF lines into QedusZema .txt body format (አዝ፡- and --- ትርጉም ---).

    Separates refrain, verses, and translation using `አዝ` markers, blank lines,
    translation headers, and special separator lines like `።።።` / `---` / `...`.
    """
    lyric_lines: list[str] = []
    trans_lines: list[str] = []
    in_trans = False

    az_re = re.compile(r"^አዝ(?:ማች)?[\s.…።፡:,\-–—_/]*(.*)$")
    trans_re = re.compile(
        r"^(?:\(\s*)?(?:ትርጉም|ትርጓሜ|ትርጉሙ|ፍቺ|ፍቺው)(?:\s*\))?\s*[:፡።\-–—.…]*\s*(.*)$"
    )
    sep_re = re.compile(r"^[።.…\-–—=_*•~·\s]{3,}$")

    for raw in lines:
        line = raw.strip()
        if not line:
            if in_trans:
                if trans_lines and trans_lines[-1] != "":
                    trans_lines.append("")
            else:
                if lyric_lines and lyric_lines[-1] != "":
                    lyric_lines.append("")
            continue

        if not in_trans:
            mt = trans_re.match(line)
            if mt:
                in_trans = True
                rest = mt.group(1).strip()
                if rest:
                    trans_lines.append(rest)
                continue
            if sep_re.match(line):
                if lyric_lines and lyric_lines[-1] != "":
                    lyric_lines.append("")
                continue
            am = az_re.match(line)
            if am:
                rest = am.group(1).strip()
                if lyric_lines and lyric_lines[-1] != "":
                    lyric_lines.append("")
                lyric_lines.append("አዝ፡-")
                if rest:
                    lyric_lines.append(rest)
                continue
            lyric_lines.append(line)
        else:
            if sep_re.match(line):
                if trans_lines and trans_lines[-1] != "":
                    trans_lines.append("")
                continue
            trans_lines.append(line)

    # Trim leading/trailing blank lines
    while lyric_lines and lyric_lines[0] == "":
        lyric_lines.pop(0)
    while lyric_lines and lyric_lines[-1] == "":
        lyric_lines.pop()
    while trans_lines and trans_lines[0] == "":
        trans_lines.pop(0)
    while trans_lines and trans_lines[-1] == "":
        trans_lines.pop()

    out = "\n".join(lyric_lines)
    if trans_lines:
        out += "\n\n--- ትርጉም ---\n" + "\n".join(trans_lines)
    return out.strip()


def import_rebi_mezmurs(pdf_path: Path, dry_run: bool = False):
    parsed = parse_rebi_pdf(pdf_path)
    print(f"[PDF Parse] Extracted {len(parsed)} mezmurs from {pdf_path.name}")

    # Build lookup of existing content by normalized title
    existing_by_norm = collections.defaultdict(list)
    for p in sorted(CONTENT_DIR.glob("*.txt"), key=lambda x: (not x.stem.isdigit(), int(x.stem) if x.stem.isdigit() else 0, x.stem)):
        raw = p.read_text(encoding="utf-8", errors="replace")
        headers, body = parse_txt_headers(raw)
        t = headers.get("title", "")
        if not t:
            continue
        nk = normalize_title(t)
        if nk:
            existing_by_norm[nk].append({
                "path": p,
                "id": p.stem,
                "headers": headers,
                "body": body,
            })

    next_id = get_next_numeric_id()
    section_to_ids = collections.defaultdict(list)
    new_count = 0
    versioned_count = 0

    for item in parsed:
        new_id = f"{next_id:03d}"
        next_id += 1
        nk = normalize_title(item["title"])
        body = format_mezmur_body(item["lines"])

        existing_matches = existing_by_norm.get(nk, [])
        if existing_matches and len(nk) >= 3:
            # Version into existing group (or create group on existing item)
            first = existing_matches[0]
            group_id = first["headers"].get("group") or f"g{first['id']}"
            shared_title = (
                next((m["headers"].get("group-title") for m in existing_matches if m["headers"].get("group-title")), None)
                or clean_base_title(first["headers"]["title"])
            )

            # Ensure all existing matches have group & version
            for idx, m in enumerate(existing_matches, start=1):
                changed = False
                if m["headers"].get("group") != group_id:
                    m["headers"]["group"] = group_id
                    changed = True
                if idx == 1 and m["headers"].get("group-title") != shared_title:
                    m["headers"]["group-title"] = shared_title
                    changed = True
                if not m["headers"].get("version"):
                    m["headers"]["version"] = f"ቁ {idx}"
                    changed = True
                if changed and not dry_run:
                    m["path"].write_text(serialize_txt(m["headers"], m["body"]), encoding="utf-8")

            ver_num = len(existing_matches) + 1
            headers = {
                "title": clean_base_title(item["title"]),
                "group": group_id,
                "version": f"ቁ {ver_num}",
            }
            new_path = CONTENT_DIR / f"{new_id}.txt"
            if not dry_run:
                new_path.write_text(serialize_txt(headers, body), encoding="utf-8")
            existing_matches.append({
                "path": new_path,
                "id": new_id,
                "headers": headers,
                "body": body,
            })
            # Add the specific version ID to the playlist so it links directly to this version
            section_to_ids[item["section"]].append(new_id)
            versioned_count += 1
        else:
            headers = {"title": clean_base_title(item["title"])}
            new_path = CONTENT_DIR / f"{new_id}.txt"
            if not dry_run:
                new_path.write_text(serialize_txt(headers, body), encoding="utf-8")
            existing_by_norm[nk].append({
                "path": new_path,
                "id": new_id,
                "headers": headers,
                "body": body,
            })
            section_to_ids[item["section"]].append(new_id)
            new_count += 1

    print(f"[PDF Import] Created {new_count + versioned_count} files ({new_count} brand-new, {versioned_count} added as versions).")
    return section_to_ids


def dedup_list(ids: list[str]) -> list[str]:
    seen = set()
    out = []
    for x in ids:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def update_playlists(section_to_ids: dict[str, list[str]], dry_run: bool = False):
    """
    Update content/playlists.json with nested folder-in-a-folder hierarchy
    and Spotify-style cover keys.
    """
    existing = json.loads(PLAYLISTS_PATH.read_text(encoding="utf-8"))
    by_id = {p["id"]: p for p in existing}

    def get_ids(pid: str) -> list[str]:
        return list(by_id[pid]["muzmurIds"]) if pid in by_id else []

    playlists = [
        # --- Top-level Feasts & Seasons ---
        {
            "id": "pl_builtin_sec_01",
            "name": "የአውደ ዓመት መዝሙራት",
            "cover": "new_year",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_01")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_02",
            "name": "የመስቀል መዝሙራት /ለመስከረም 16 - 25 ቀን/",
            "cover": "meskel",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_02")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_03",
            "name": "የመስቀል መዝሙራት (በኦሮምኛ ቋንቋ)",
            "parentId": "pl_builtin_sec_02",
            "cover": "meskel_oromo",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_03")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_08",
            "name": "የልደት እና የጥምቀት መዝሙራት",
            "cover": "lidet_timket",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_08")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_ketera_timket",
            "name": "የከተራና የጥምቀት መዝሙራት",
            "parentId": "pl_builtin_sec_08",
            "cover": "timket",
            "muzmurIds": dedup_list(section_to_ids.get("ketera_timket", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_kana",
            "name": "የቃና ዘገሊላ መዝሙራት (ጥር 12 ቀን)",
            "parentId": "pl_builtin_sec_08",
            "cover": "kana",
            "muzmurIds": dedup_list(section_to_ids.get("kana_zegelila", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_13",
            "name": "የሆሣእና መዝሙራት",
            "cover": "hosanna",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_13")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_14",
            "name": "የትንሣኤ መዝሙራት",
            "cover": "tinsae",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_14")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_15",
            "name": "የእርገት እና የጰራቅሊጦስ መዝሙራት",
            "cover": "erget",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_15")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_23",
            "name": "የደብረ ታቦር",
            "cover": "debre_tabor",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_23")),
            "builtIn": True,
        },
        # --- MedhaneAlem & Thanksgiving ---
        {
            "id": "pl_builtin_sec_05",
            "name": "የመድኃኔዓለም (የአማኑኤል) መዝሙር",
            "cover": "medhanealem",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_05") + section_to_ids.get("medhanealem", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_21",
            "name": "የምስጋና መዝሙራት",
            "cover": "misgana",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_21")),
            "builtIn": True,
        },
        # --- St. Mary (Parent Folder + Marian Feasts Sub-folders) ---
        {
            "id": "pl_builtin_rebi_mariam",
            "name": "የእመቤታችን የምስጋና መዝሙራት",
            "cover": "mariam",
            "muzmurIds": dedup_list(section_to_ids.get("mariam", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_04",
            "name": "የወርኃ ጽጌ መዝሙራት",
            "parentId": "pl_builtin_rebi_mariam",
            "cover": "tsige",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_04")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_07",
            "name": "የኅዳር ጽዮን መዝሙራት",
            "parentId": "pl_builtin_rebi_mariam",
            "cover": "hidar_tsion",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_07")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_09",
            "name": "የአስተርእዮ ማርያም መዝሙራት",
            "parentId": "pl_builtin_rebi_mariam",
            "cover": "asteryo",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_09")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_11",
            "name": "የኪዳነ ምሕረት መዝሙራት /የካቲት 16 ቀን/",
            "parentId": "pl_builtin_rebi_mariam",
            "cover": "kidane_mihret",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_11")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_16",
            "name": "የግንቦት 1. መዝሙራት",
            "parentId": "pl_builtin_rebi_mariam",
            "cover": "ginbot_lideta",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_16")),
            "builtIn": True,
        },
        # --- Angels (Parent Folder: የመላእክት መዝሙራት) ---
        {
            "id": "pl_builtin_sec_17",
            "name": "የመላእክት መዝሙራት",
            "cover": "angels",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_17")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_06",
            "name": "የቅዱስ ሚካኤል መዝሙራት",
            "parentId": "pl_builtin_sec_17",
            "cover": "michael",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_06") + section_to_ids.get("michael", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_gabriel",
            "name": "የቅዱስ ገብርኤል መዝሙራት",
            "parentId": "pl_builtin_sec_17",
            "cover": "gabriel",
            "muzmurIds": dedup_list(section_to_ids.get("gabriel", [])),
            "builtIn": True,
        },
        # --- Saints / Tsadkan (Parent Folder: የቅዱሳን ጻድቃን መዝሙራት) ---
        {
            "id": "pl_builtin_sec_18",
            "name": "የቅዱሳን ጻድቃን መዝሙራት",
            "cover": "saints",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_18")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_teklehaymanot",
            "name": "የአቡነ ተክለ ሃይማኖት መዝሙራት",
            "parentId": "pl_builtin_sec_18",
            "cover": "teklehaymanot",
            "muzmurIds": dedup_list(section_to_ids.get("teklehaymanot", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_gebre_menfes_kidus",
            "name": "የአቡነ ገብረ መንፈስ ቅዱስ መዝሙራት",
            "parentId": "pl_builtin_sec_18",
            "cover": "gebre_menfes_kidus",
            "muzmurIds": dedup_list(section_to_ids.get("gebre_menfes_kidus", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_john_chrysostom",
            "name": "የቅዱስ ዮሐንስ አፈወርቅ መዝሙራት",
            "parentId": "pl_builtin_sec_18",
            "cover": "john_chrysostom",
            "muzmurIds": dedup_list(section_to_ids.get("john_chrysostom", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_philip",
            "name": "የቅዱስ ፊልጶስ መዝሙራት",
            "parentId": "pl_builtin_sec_18",
            "cover": "philip",
            "muzmurIds": dedup_list(section_to_ids.get("philip", [])),
            "builtIn": True,
        },
        # --- Martyrs (Parent Folder: የሰማእታት መዝሙራት) ---
        {
            "id": "pl_builtin_sec_19",
            "name": "የሰማእታት መዝሙራት",
            "cover": "martyrs",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_19")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_giorgis",
            "name": "የቅዱስ ጊዮርጊስ መዝሙራት",
            "parentId": "pl_builtin_sec_19",
            "cover": "giorgis",
            "muzmurIds": dedup_list(section_to_ids.get("giorgis", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_stephen",
            "name": "የቀዳሜ ሰማዕት እስጢፋኖስ መዝሙራት",
            "parentId": "pl_builtin_sec_19",
            "cover": "stephen",
            "muzmurIds": dedup_list(section_to_ids.get("stephen", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_arsema",
            "name": "የቅድስት አርሴማ መዝሙራት",
            "parentId": "pl_builtin_sec_19",
            "cover": "arsema",
            "muzmurIds": dedup_list(section_to_ids.get("arsema", [])),
            "builtIn": True,
        },
        # --- Other Categories ---
        {
            "id": "pl_builtin_sec_12",
            "name": "የንስሓ መዝሙራት",
            "cover": "nisiha",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_12")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_10",
            "name": "የሠርግ መዝሙራት",
            "cover": "wedding",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_10")),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_20",
            "name": "ለቤተክርስቲያን እና ለአባቶች የሚዘመሩ መዝሙራት",
            "cover": "church",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_20") + section_to_ids.get("church", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_rebi_ethiopia",
            "name": "ስለ ሀገራችን ኢትዮጵያ መዝሙራት",
            "cover": "ethiopia",
            "muzmurIds": dedup_list(section_to_ids.get("ethiopia", [])),
            "builtIn": True,
        },
        {
            "id": "pl_builtin_sec_22",
            "name": "የሕጻናት መዝሙራት",
            "cover": "children",
            "muzmurIds": dedup_list(get_ids("pl_builtin_sec_22")),
            "builtIn": True,
        },
    ]

    if not dry_run:
        PLAYLISTS_PATH.write_text(json.dumps(playlists, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    top_count = sum(1 for p in playlists if not p.get("parentId"))
    sub_count = sum(1 for p in playlists if p.get("parentId"))
    print(f"[Playlists] Wrote {len(playlists)} built-in playlists ({top_count} top-level, {sub_count} nested sub-folders).")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", type=Path, default=DEFAULT_PDF)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    version_existing_duplicates(dry_run=args.dry_run)
    section_to_ids = import_rebi_mezmurs(args.pdf, dry_run=args.dry_run)
    update_playlists(section_to_ids, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
