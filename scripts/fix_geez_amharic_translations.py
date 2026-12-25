#!/usr/bin/env python3
"""
Scans all content/*.txt files and:
1. Converts any raw `ትርጉም...` line into `--- ትርጉም ---`.
2. For short mezmurs (<= 8 lyric lines) without `--- ትርጉም ---` that have
   Ge'ez lines followed by Amharic lines, moves the Amharic lines under
   `--- ትርጉም ---`.
"""

import argparse
import pathlib
import re

CONTENT_DIR = pathlib.Path(__file__).resolve().parent.parent / "content"

AMHARIC_ONLY_CHARS = set("ሸሹሺሻሼሽሾቸቹቺቻቼችቾኘኙኚኛኜኝኞጀጁጂጃጄጅጆጨጩጪጫጬጭጮዠዡዢዣዤዥዦ")

GEEZ_MARKERS = re.compile(
    r"(?:^|\s)(ውእቱ|ይእቲ|እሙንቱ|ውስተ|እም[ሀ-ፖ]+|ኀበ|እስመ|ኮነ|ይቤ[ሀ-ፖ]*|መጽአ|ሖረ|ለነ|ኪያ[ከኪሁሀ]|"
    r"ዘኢይ[ሀ-ፖ]*|እንዘ|ሶበ|አኮኑ|በእንተ|ምስለ|ላዕለ|ዲበ|ቅድመ|አመ|በከመ|ከመ|ወልድኪ|እምነ|በማይ|"
    r"ስብሐት|መንክር|አማን|ንትልዋ|ይኩነነ|ረሰየ|ገብረ|አጥመቆ|ሀሎ|ያጠምቅ|ተፈሥሐ|አስተርአየ|ሰአሊ|አእረግዋ|ንኢ|ንዒ)(?:\s|$|/|[,.:፡])"
)

AMHARIC_MARKERS = re.compile(
    r"(?:^|\s)(ነው|ናት|ናቸው|ነህ|ነሽ|ነን|ወደ|ከ[ሀ-ፖ]{2,}|የሚ[ሀ-ፖ]+|እንደ|ሆይ|እኛ|አንተ|አንቺ|"
    r"እርሱ|እርሷ|ይሁን|አዳነን|ይቅር|በለን|ለምኚ[ሀ-ፖ]*|ለምኝ[ሀ-ፖ]*|ጠብቀን|ምስጋና|እውነት|ድንቅ|ሄደ|መጣ|"
    r"ተጠመቀ|አጠመቀው|ተወለደ|አመስግኑ|ይመስገን|እናምናለን|እንከተላት|ደስ|በደስታ|"
    r"አለው|አላት|አሉ|አየችው|ሰገደች|ተከፈተ|ተሰቀለ|አደረገ|ተደረገ|ይቆማሉ|ይሰግዳል|እናታችን|ነይ|አሳረጓት|ታማኝ)(?:\s|$|/|[,.:፡])"
)

TR_LINE_RE = re.compile(r"^ትርጉም\s*[:፡፣\-–—]*\s*(.*)$")


def is_amharic_line(line: str) -> bool:
    if any(c in AMHARIC_ONLY_CHARS for c in line):
        return True
    am_hits = len(AMHARIC_MARKERS.findall(line))
    gz_hits = len(GEEZ_MARKERS.findall(line))
    return am_hits > 0 and am_hits >= gz_hits


def is_geez_line(line: str) -> bool:
    if any(c in AMHARIC_ONLY_CHARS for c in line):
        return False
    gz_hits = len(GEEZ_MARKERS.findall(line))
    am_hits = len(AMHARIC_MARKERS.findall(line))
    return gz_hits > 0 and gz_hits >= am_hits


SKIP_AUTO_IDS = {"085", "348", "431", "625"}


def process_file(path: pathlib.Path, dry_run: bool = False):
    raw = path.read_text(encoding="utf-8", errors="replace").replace("\r\n", "\n")
    if "--- ትርጉም ---" in raw:
        return None

    # Split headers from body
    lines = raw.split("\n")
    i = 0
    while i < len(lines) and lines[i].strip() == "":
        i += 1
    header_lines = []
    while i < len(lines):
        s = lines[i].strip()
        if s == "":
            i += 1
            break
        if re.match(r"^(title|group|group-title|group_title|version|tab|length|melody)\s*:", s, re.I):
            header_lines.append(s)
            i += 1
        else:
            break
    body_lines = [l.strip() for l in lines[i:]]
    # Remove leading/trailing empty lines
    while body_lines and body_lines[0] == "":
        body_lines.pop(0)
    while body_lines and body_lines[-1] == "":
        body_lines.pop()

    if not body_lines:
        return None

    # Case 1: explicit `ትርጉም` line anywhere in body
    for idx, line in enumerate(body_lines):
        m = TR_LINE_RE.match(line)
        if m and idx > 0:
            lyrics = body_lines[:idx]
            while lyrics and lyrics[-1] == "":
                lyrics.pop()
            trans = []
            rest = m.group(1).strip()
            if rest:
                trans.append(rest)
            trans.extend([l for l in body_lines[idx + 1:] if l])
            if lyrics and trans:
                new_text = "\n".join(header_lines) + "\n\n" + "\n".join(lyrics) + "\n\n--- ትርጉም ---\n" + "\n".join(trans) + "\n"
                if not dry_run:
                    path.write_text(new_text, encoding="utf-8")
                return ("explicit_tr", lyrics, trans)

    # Case 2: Short mezmur (<= 8 non-empty lyric lines) with Ge'ez followed by Amharic
    if path.stem in SKIP_AUTO_IDS:
        return None
    non_empty = [l for l in body_lines if l and not l.startswith("አዝ")]
    if len(non_empty) < 2 or len(non_empty) > 8:
        return None

    # Find split point where Ge'ez transitions cleanly to Amharic
    # First line must look Ge'ez (and not Amharic)
    if not is_geez_line(non_empty[0]):
        return None

    split_idx = None
    for idx in range(1, len(non_empty)):
        if is_amharic_line(non_empty[idx]):
            # Check that all remaining lines are Amharic (or neutral, not clearly Ge'ez)
            rest = non_empty[idx:]
            if all(not is_geez_line(r) for r in rest):
                split_idx = idx
                break

    if split_idx is not None:
        lyrics = non_empty[:split_idx]
        trans = non_empty[split_idx:]
        new_text = "\n".join(header_lines) + "\n\n" + "\n".join(lyrics) + "\n\n--- ትርጉም ---\n" + "\n".join(trans) + "\n"
        if not dry_run:
            path.write_text(new_text, encoding="utf-8")
        return ("geez_to_amharic", lyrics, trans)

    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    explicit_count = 0
    auto_count = 0
    for p in sorted(CONTENT_DIR.glob("*.txt")):
        res = process_file(p, dry_run=args.dry_run)
        if res:
            kind, lyrics, trans = res
            if kind == "explicit_tr":
                explicit_count += 1
            else:
                auto_count += 1
            print(f"[{kind}] {p.stem}: {lyrics[0][:40]}  ==>  {trans[0][:40]}")

    print(f"\nTotal updated: {explicit_count + auto_count} (explicit_tr={explicit_count}, geez_to_amharic={auto_count})")


if __name__ == "__main__":
    main()
