#!/usr/bin/env python3
"""
PDF Mezmur Importer for QedusZema.
Decodes PowerGeezUnicode1 (Latin vowel substitutions) and Geez1Normal / VG2Main
(Visual Ge'ez 2000 legacy ASCII encoding) into clean Unicode Ethiopic,
writes content/<id>.txt files, deduplicates against existing content/,
and outputs content/playlists.json for built-in playlists.
"""

import argparse
import json
import re
from pathlib import Path

import pymupdf

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_PDF = ROOT_DIR / "public" / "test muzmurs" / "Tekle_Sawiros_Sunday_School_Mezmur (1).PDF"
CONTENT_DIR = ROOT_DIR / "content"

# ---------------------------------------------------------------------------
# 1. PowerGeezUnicode1 vowel fix (A/U/I/E/O -> አ/ኡ/ኢ/እ/ኦ)
# ---------------------------------------------------------------------------
POWERGEEZ_UNICODE_FIX = str.maketrans({
    "A": "አ",
    "U": "ኡ",
    "I": "ኢ",
    "E": "እ",
    "O": "ኦ",
})

# ---------------------------------------------------------------------------
# 2. Visual Ge'ez 2000 / Geez1Normal -> Unicode Ethiopic decoder
# ---------------------------------------------------------------------------
VG2_MAP = {
    # ሀ family
    "G<": "ሁ", "H=": "ሂ", "H@": "ሄ", "G": "ሀ", "H": "ሃ", "I": "ህ", "J": "ሆ",
    # ለ family
    "K<": "ሉ", "K=": "ሊ", "K?": "ሌ", "KA": "ሎ", "LD": "ሏ", "M<": "ሉ",
    "K": "ለ", "L": "ላ", "M": "ል",
    # ሐ family
    "N<": "ሑ", "N=": "ሒ", "N?": "ሔ", "N@": "ሔ", "NA": "ሖ", "ND": "ሗ",
    "N": "ሐ", "O": "ሓ", "P": "ሐ", "Q": "ሕ", "R": "ሖ",
    # መ family
    "S<": "ሙ", "T>": "ሚ", "T@": "ሜ", "WD": "ሟ", "TE": "ሟ",
    "S": "መ", "T": "ማ", "U": "ም", "V": "ሞ",
    # ሠ family
    "W<": "ሡ", "W=": "ሢ", "W?": "ሤ", "WA": "ሦ",
    "W": "ሠ", "X": "ሣ", "Y": "ሥ", "Z": "ሦ",
    # ረ family
    "[<": "ሩ", "]=": "ሪ", "[": "ረ", "\\": "ሩ", "]": "ሪ", "^": "ራ", "_": "ሬ", "`": "ር", "a": "ሮ", "b": "ሯ",
    # ሰ family
    "c<": "ሱ", "c=": "ሲ", "c?": "ሴ", "c@": "ሴ", "dD": "ሷ",
    "c": "ሰ", "d": "ሳ", "e": "ስ", "f": "ሶ",
    # ሸ family
    "g<": "ሹ", "g=": "ሺ", "g?": "ሼ", "hD": "ሿ",
    "g": "ሸ", "h": "ሻ", "i": "ሽ", "j": "ሾ",
    # ቀ family
    "k<": "ቁ", "k=": "ቂ", "k?": "ቄ",
    "k": "ቀ", "l": "ቁ", "m": "ቂ", "n": "ቃ", "o": "ቄ", "p": "ቅ", "q": "ቆ", "r": "ቋ",
    # በ family
    "u<": "ቡ", "u=": "ቢ", "u?": "ቤ", "vD": "ቧ",
    "s": "በ", "t": "ቡ", "u": "በ", "v": "ባ", "w": "ብ", "x": "ቦ",
    # ቨ family
    "y": "ቨ", "z": "ቫ",
    # ተ family
    "}<": "ቱ", "}=": "ቲ", "}?": "ቴ",
    "{": "ተ", "|": "ቱ", "}": "ተ", "~": "ቱ", "ƒ": "ት", "„": "ቶ", "": "ታ", "…": "ቷ",
    "‚": "ቴ", "+": "ቲ", "Þ": "ታ",
    # ቸ family
    "†<": "ቹ", "†=": "ቺ", "†?": "ቼ",
    "†": "ቸ", "‡": "ቻ", "ˆ": "ቸ", "‰": "ቾ", "Š": "ቿ", "‹": "ች", "Œ": "ቾ",
    # ኀ family
    "%<": "ኁ", "%=": "ኂ", "%?": "ኄ", "%A": "ኆ",
    "%": "ኀ", "": "ኀ", "Ž": "ኁ", "": "ኃ", "": "ኃ", "‘": "ኈ",
    # ነ family
    "’<": "ኑ", "’=": "ኒ", "’>": "ኒ", "’?": "ኔ", "“D": "ኗ",
    "’": "ነ", "“": "ና", "”": "ን", "•": "ኖ",
    # ኘ family
    "—<": "ኙ", "—=": "ኚ", "—>": "ኚ", "—?": "ኜ",
    "–": "ኘ", "—": "ኛ", "˜": "ኝ", "™": "ኞ", "š": "ኛ",
    # አ family
    "›<": "ኡ", "›=": "ኢ", "›?": "ኤ", "›@": "ኤ",
    "›": "አ", "œ": "ኦ", "": "እ", "": "ኦ", "ú": "እ", "*": "ኦ",
    # ከ family
    "Ÿ<": "ኩ", "Ÿ=": "ኪ", "Ÿ?": "ኬ",
    "Ÿ": "ከ", "¡": "ክ", "¢": "ኮ", "£": "ኳ", "μ": "ካ", "\"": "ካ",
    # ኸ family
    "¤<": "ኹ", "¤=": "ኺ", "¤?": "ኼ",
    "¤": "ኸ", "¥": "ኻ", "¦": "ኾ",
    # ወ family
    "¨<": "ው", "¨=": "ዊ", "¨?": "ዌ",
    "¨": "ወ", "©": "ዉ", "ª": "ዋ", "«": "ዎ",
    # ዐ family
    "¯<": "ዑ", "¯=": "ዒ", "¯?": "ዔ", "®<": "ዑ",
    "¬": "ዐ", "­": "ዑ", "®": "ዑ", "¯": "ዓ", "°": "ዕ", "±": "ዖ",
    # ዘ family
    "²<": "ዙ", "²=": "ዚ", "²?": "ዜ", "³D": "ዟ",
    "²": "ዘ", "³": "ዛ", "´": "ዝ", "µ": "ዞ",
    # ዠ family
    "¶<": "ዡ", "¶=": "ዢ", "¶?": "ዤ",
    "¶": "ዠ", "·": "ዣ", "¸": "ዥ", "¹": "ዦ",
    # የ family
    "¾<": "ዩ", "¾=": "ዪ", "¾?": "ዬ",
    "º": "የ", "»": "ዩ", "¼": "ዪ", "½": "ያ", "¾": "የ", "¿": "ዬ",
    "À": "ይ", "Á": "ያ", "Â": "ዬ", "Ã": "ይ", "Ä": "ዮ",
    # ደ family
    "Å<": "ዱ", "Å=": "ዲ", "Å?": "ዴ", "Ç=": "ዲ", "ÇD": "ዷ",
    "Å": "ደ", "Æ": "ዱ", "Ç": "ዳ", "È": "ዴ", "É": "ድ", "Ê": "ዶ",
    # ጀ family
    "Ë<": "ጁ", "Ë=": "ጂ", "Ë?": "ጄ", "Í=": "ጂ",
    "Ë": "ጀ", "Ì": "ጃ", "Í": "ጅ", "Î": "ጆ", "Ï": "ጇ", "Ð": "ጆ",
    # ገ family
    "Ñ<": "ጉ", "Ñ=": "ጊ", "Ñ>": "ጊ", "Ñ?": "ጌ", "Ñ@": "ጌ",
    "Ñ": "ገ", "Ò": "ጋ", "Ó": "ግ", "Ô": "ጎ", "Õ": "ጓ",
    # ጠ family
    "Ö<": "ጡ", "Ö=": "ጢ", "Ö?": "ጤ", "×D": "ጧ",
    "Ö": "ጠ", "×": "ጣ", "Ø": "ጥ", "Ù": "ጦ",
    # ጨ family
    "Ú<": "ጩ", "Ú=": "ጪ", "Ú?": "ጬ", "ÛD": "ጯ",
    "Ú": "ጨ", "Û": "ጫ", "Ü": "ጭ", "Ý": "ጮ",
    # ጰ family
    "ß": "ጳ", "à": "ጵ", "á": "ጶ",
    # ጸ family
    "ç<": "ጹ", "ç=": "ጺ", "ç?": "ጼ",
    "â": "ጸ", "ã": "ጹ", "ä": "ጺ", "å": "ጻ", "æ": "ጼ",
    "ç": "ጸ", "è": "ጹ", "é": "ጻ", "ê": "ጽ", "ë": "ጾ",
    # ፀ family
    "ì<": "ፁ", "ì=": "ፂ", "ì?": "ፄ",
    "ì": "ፀ", "í": "ፃ", "î": "ፅ", "ï": "ፆ",
    # ፈ family
    "ð<": "ፉ", "ð=": "ፊ", "ð?": "ፌ",
    "ð": "ፈ", "ñ": "ፉ", "ò": "ፊ", "ó": "ፋ", "ô": "ፌ", "õ": "ፍ", "ö": "ፎ", "÷": "ፏ",
    # ፐ family
    "ø<": "ፑ", "ø=": "ፒ", "ø?": "ፔ",
    "ø": "ፐ", "ù": "ፓ", "û": "ፖ", "ü": "ፗ",
    # Punctuation
    ";": "?",
    "'": "፡",
    "::": "።",
    "-": "-",
}

_VG2_TWO = {k: v for k, v in VG2_MAP.items() if len(k) == 2}
_VG2_ONE = {k: v for k, v in VG2_MAP.items() if len(k) == 1}

# Post-decode fixes for Geez1Normal glyph collisions (e.g. ኃ vs ፀ both extracting as ì)
POST_FIXES = [
    ("መድፀኒት", "መድኃኒት"),
    ("መድፀኒታ", "መድኃኒታ"),
    ("መድፀኒተ", "መድኃኒተ"),
    ("ፀይል", "ኃይል"),
    ("ፀይለ", "ኃይለ"),
    ("ፀይላ", "ኃይላ"),
    ("ፀላችን", "ኃይላችን"),
    ("ለብቾህ", "ለብቻህ"),
]


def decode_vg2(text: str) -> str:
    out = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if (ch.isascii() and ch.isdigit()) or ch in " \t\n\r/().":
            out.append(ch)
            i += 1
            continue
        if i + 1 < n and text[i:i+2] in _VG2_TWO:
            out.append(_VG2_TWO[text[i:i+2]])
            i += 2
            continue
        if ch in _VG2_ONE:
            out.append(_VG2_ONE[ch])
            i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def apply_post_fixes(text: str) -> str:
    for bad, good in POST_FIXES:
        text = text.replace(bad, good)
    return text


def decode_span(font_name: str, text: str) -> str:
    base_font = font_name.split("+")[-1]
    if base_font == "PowerGeezUnicode1":
        return text.translate(POWERGEEZ_UNICODE_FIX)
    if base_font in ("Geez1Normal", "VG2Main", "Geez3Normal", "VG2AgazianBlack"):
        return decode_vg2(text)
    return text


def extract_pages_lines(pdf_path: Path, start_page: int, end_page: int) -> list[str]:
    doc = pymupdf.open(str(pdf_path))
    lines_out = []
    for pno in range(start_page - 1, min(end_page, len(doc))):
        page = doc[pno]
        d = page.get_text("dict")
        for block in d.get("blocks", []):
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                parts = []
                for span in line.get("spans", []):
                    parts.append(decode_span(span.get("font", ""), span.get("text", "")))
                joined = apply_post_fixes(re.sub(r"\s+", " ", "".join(parts)).strip())
                if not joined:
                    continue
                if "ተክለሳዊሮስ ሰንበት ት/ቤት መዝሙር ክፍል" in joined:
                    continue
                if re.fullmatch(r"-\s*\d+\s*-", joined):
                    continue
                lines_out.append(joined)
    return lines_out


def normalize_title(t: str) -> str:
    t = t.replace("✝", "").replace("+", "")
    t = re.sub(r"[\s/().:-]+", "", t)
    return t.strip()


def load_existing_titles(content_dir: Path) -> dict[str, str]:
    """Return map of normalized_title -> existing muzmur id."""
    existing: dict[str, str] = {}
    for p in sorted(content_dir.glob("*.txt")):
        stem = p.stem
        if not stem.isdigit():
            continue
        text = p.read_text(encoding="utf-8")
        for line in text.splitlines():
            m = re.match(r"^title\s*:\s*(.+)$", line.strip(), re.IGNORECASE)
            if m:
                existing[normalize_title(m.group(1))] = stem
                break
    return existing


def parse_mezmurs_from_lines(lines: list[str], min_num: int, max_num: int) -> list[dict]:
    """Parse numbered mezmurs [min_num..max_num] from extracted lines."""
    items = []
    current = None
    in_range = False

    num_re = re.compile(r"^(\d{1,4})\.\s*(.*)$")

    for line in lines:
        m = num_re.match(line)
        if m:
            num = int(m.group(1))
            rest = m.group(2).strip()
            if min_num <= num <= max_num:
                in_range = True
                if current and current["lines"]:
                    items.append(current)
                current = {"num": num, "title": rest, "lines": []}
                continue
            elif in_range and num > max_num:
                if current and current["lines"]:
                    items.append(current)
                current = None
                break
        if in_range and current is not None:
            # If title was empty on the number line, use the next line as title
            if not current["title"]:
                current["title"] = line
            else:
                current["lines"].append(line)

    if current and current["lines"]:
        items.append(current)

    return items


def format_mezmur_txt(title: str, raw_lines: list[str]) -> str:
    """Format a mezmur into QedusZema content/<id>.txt format."""
    body_lines: list[str] = []
    trans_lines: list[str] = []
    in_translation = False

    for line in raw_lines:
        # Detect translation header
        tm = re.match(r"^ትርጉም\s*[:፡-]+\s*(.*)$", line)
        if tm:
            in_translation = True
            rest = tm.group(1).strip()
            if rest:
                trans_lines.append(rest)
            continue

        if in_translation:
            trans_lines.append(line)
            continue

        # Normalize refrain marker (አዝ . . . / አዝ--- / አዝ፡-)
        if re.match(r"^አዝ[\s.\-፡:]*$", line):
            body_lines.append("")
            body_lines.append("አዝ፡-")
            continue

        body_lines.append(line)

    # Clean up title
    clean_title = re.sub(r"\s+", " ", title).strip()
    out = [f"title: {clean_title}", ""]
    out.extend(body_lines)
    if trans_lines:
        out.append("")
        out.append("--- ትርጉም ---")
        out.extend(trans_lines)
    out.append("")
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(description="Import mezmurs from PDF into QedusZema")
    parser.add_argument("--pdf", type=Path, default=DEFAULT_PDF)
    parser.add_argument("--dry-run", action="store_true", help="Do not write files")
    args = parser.parse_args()

    # Test batch: Section 1 (የዓውደ ዓመት መዝሙራት, #1-14) and Section 2 (የመስቀል መዝሙራት, #15-57)
    sections = [
        {
            "id": "pl_builtin_awde_amet",
            "name": "የዓውደ ዓመት መዝሙራት",
            "start_page": 16,
            "end_page": 20,
            "min_num": 1,
            "max_num": 14,
        },
        {
            "id": "pl_builtin_meskel",
            "name": "የመስቀል መዝሙራት",
            "start_page": 20,
            "end_page": 25,
            "min_num": 15,
            "max_num": 57,
        },
    ]

    existing_titles = load_existing_titles(CONTENT_DIR)
    next_id_file = CONTENT_DIR / ".next-id"
    next_id = int(next_id_file.read_text(encoding="utf-8").strip()) if next_id_file.exists() else 1

    playlists = []
    added_count = 0
    skipped_dups = 0

    for sec in sections:
        lines = extract_pages_lines(args.pdf, sec["start_page"], sec["end_page"])
        mezmurs = parse_mezmurs_from_lines(lines, sec["min_num"], sec["max_num"])
        pl_ids: list[str] = []

        for m in mezmurs:
            norm = normalize_title(m["title"])
            if norm in existing_titles:
                existing_id = existing_titles[norm]
                pl_ids.append(existing_id)
                skipped_dups += 1
                print(f"  [DUP -> #{existing_id}] {m['num']}. {m['title']}")
                continue

            new_id = str(next_id).zfill(3)
            next_id += 1
            existing_titles[norm] = new_id
            pl_ids.append(new_id)
            added_count += 1

            txt_content = format_mezmur_txt(m["title"], m["lines"])
            if not args.dry_run:
                (CONTENT_DIR / f"{new_id}.txt").write_text(txt_content, encoding="utf-8")
            print(f"  [NEW #{new_id}] {m['num']}. {m['title']}")

        playlists.append({
            "id": sec["id"],
            "name": sec["name"],
            "muzmurIds": pl_ids,
            "builtIn": True,
        })

    if not args.dry_run:
        next_id_file.write_text(f"{next_id}\n", encoding="utf-8")
        (CONTENT_DIR / "playlists.json").write_text(
            json.dumps(playlists, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    print(f"\nDone! Added: {added_count}, Linked existing duplicates: {skipped_dups}, Playlists: {len(playlists)}")


if __name__ == "__main__":
    main()
