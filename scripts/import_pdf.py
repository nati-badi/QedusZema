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
    "’<": "ኑ", "’=": "ኒ", "’>": "ኒ", "’?": "ኔ", "’@": "ኔ", "“D": "ኗ", "“E": "ኗ",
    "’": "ነ", "“": "ና", "”": "ን", "•": "ኖ",
    # ኘ family
    "—<": "ኙ", "—=": "ኚ", "—>": "ኚ", "—?": "ኜ",
    "–<": "ኙ", "–=": "ኚ", "–>": "ኚ", "–?": "ኜ",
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
    "¯<": "ዑ", "¯=": "ዒ", "¯>": "ዒ", "¯?": "ዔ", "®<": "ዑ",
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
    "Ë<": "ጁ", "Ë=": "ጂ", "Ë?": "ጄ", "Í=": "ጂ", "ÍD": "ጇ",
    "Ë": "ጀ", "Ì": "ጃ", "Í": "ጅ", "Î": "ጆ", "Ï": "ጇ", "Ð": "ጆ",
    # ገ family
    "Ñ<": "ጉ", "Ñ=": "ጊ", "Ñ>": "ጊ", "Ñ?": "ጌ", "Ñ@": "ጌ", "ÑA": "ጐ",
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
    ("መድፀነ@ዓለም", "መድኃኔዓለም"),
    ("በኦሮምኛ በንበ", "በኦሮምኛ ቋንቋ"),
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


# ---------------------------------------------------------------------------
# 3. Visual Ge'ez 2000 (VG2Main / VG2AgazianBlack) -> Unicode Ethiopic decoder
# ---------------------------------------------------------------------------
VG2MAIN_MAP = {
    # 2-char combos
    "h#": "ሁ", "h!": "ሂ", "h@": "ሄ", "h$": "ሁ",
    "l#": "ሉ", "l!": "ሊ", "l@": "ሌ", "l$": "ሉ", "lÖ": "ሎ", "l*": "ሏ", "§*": "ሏ", "lº": "ሉ",
    "/#": "ሑ", "/!": "ሒ", "/@": "ሔ", "/$": "ሑ",
    "m#": "ሙ", "m!": "ሚ", "m@": "ሜ", "m$": "ሙ", "m*": "ሟ", "¥*": "ሟ",
    "\\#": "ሡ", "\\!": "ሢ", "\\@": "ሤ", "\\$": "ሡ",
    "r#": "ሩ", "r!": "ሪ", "r@": "ሬ", "r$": "ሩ", "r*": "ሯ", "‰*": "ሯ",
    "s#": "ሱ", "s!": "ሲ", "s@": "ሴ", "s$": "ሱ", "s*": "ሷ", "ú*": "ሷ", "S!": "ሲ",
    "¹#": "ሹ", "¹!": "ሺ", "¹@": "ሼ", "¹$": "ሹ", "š*": "ሿ",
    "q#": "ቁ", "q!": "ቂ", "q@": "ቄ", "q$": "ቁ", "q*": "ቋ", "qE": "ቂ",
    "b#": "ቡ", "b!": "ቢ", "b@": "ቤ", "b$": "ቡ", "b*": "ቧ", "Æ*": "ቧ",
    "v#": "ቩ", "v!": "ቪ", "v@": "ቬ", "v$": "ቩ",
    "t#": "ቱ", "t!": "ቲ", "t@": "ቴ", "t&": "ቴ", "t$": "ቱ", "t*": "ቷ", "¬*": "ቷ",
    "c#": "ቹ", "c!": "ቺ", "c@": "ቼ", "c&": "ቼ", "c$": "ቹ",
    "~#": "ኁ", "~!": "ኂ", "~@": "ኄ",
    "n#": "ኑ", "n!": "ኒ", "n@": "ኔ", "n&": "ኔ", "n$": "ኑ", "n*": "ኗ", "Â*": "ኗ",
    "ß#": "ኙ", "ß!": "ኚ", "ß@": "ኜ", "ß$": "ኙ",
    "x#": "ኡ", "x!": "ኢ", "x@": "ኤ", "x$": "ኡ",
    "k#": "ኩ", "k!": "ኪ", "k@": "ኬ", "k$": "ኩ", "k*": "ኳ", "μ*": "ኳ", "µ*": "ኳ",
    "w#": "ዉ", "w!": "ዊ", "w@": "ዌ", "w$": "ዉ", "êE": "ዊ",
    "›#": "ዑ", "›!": "ዒ", "›@": "ዔ", "›$": "ዑ",
    "z#": "ዙ", "z!": "ዚ", "z@": "ዜ", "z$": "ዙ", "z*": "ዟ", "²*": "ዟ",
    "y#": "ዩ", "y!": "ዪ", "y@": "ዬ", "y$": "ዩ",
    "d#": "ዱ", "d!": "ዲ", "d@": "ዴ", "d$": "ዱ", "Ä!": "ዲ", "Ä*": "ዷ", "d*": "ዷ",
    "j#": "ጁ", "j!": "ጂ", "j@": "ጄ", "j$": "ጁ",
    "g#": "ጉ", "g!": "ጊ", "g@": "ጌ", "g$": "ጉ", "gÖ": "ጎ", "g*": "ጓ", "U*": "ጓ",
    "-#": "ጡ", "-!": "ጢ", "-@": "ጤ", "-$": "ጡ", "-*": "ጧ", "È*": "ጧ",
    "=#": "ጩ", "=!": "ጪ", "=@": "ጬ", "=$": "ጩ",
    "’#": "ጱ", "’!": "ጲ", "’@": "ጴ", "’$": "ጱ",
    "i#": "ጹ", "i!": "ጺ", "i@": "ጼ", "i$": "ጹ",
    "[#": "ጹ", "[!": "ጺ", "[@": "ጼ", "[$": "ጹ",
    "f#": "ፉ", "f!": "ፊ", "f@": "ፌ", "f$": "ፉ", "f*": "ፏ", "Í*": "ፏ",
    "p#": "ፑ", "p!": "ፒ", "p@": "ፔ", "p$": "ፑ",
    "ÝÝ": "።",

    # 1-char mappings
    "h": "ሀ", "¦": "ሃ", "H": "ህ", "ç": "ሆ", "ÿ": "ሄ", "£": "ሂ",
    "l": "ለ", "§": "ላ", "L": "ል", "î": "ሎ",
    "/": "ሐ", "?": "ሕ",
    "m": "መ", "¥": "ማ", "M": "ም", "ä": "ሞ", "¸": "ሚ", "»": "ሜ", "à": "ሙ", "â": "ሞ",
    "\\": "ሠ", "«": "ሣ", "|": "ሥ", "ë": "ሦ",
    "r": "ረ", "‰": "ራ", "¶": "ሪ", "R": "ር", "é": "ሮ", "…": "ሯ", "Ê": "ሬ", "„": "ሩ",
    "s": "ሰ", "ú": "ሳ", "S": "ስ", "ƒ": "ሶ",
    "¹": "ሸ", "š": "ሻ", ">": "ሽ", "œ": "ሾ",
    "q": "ቀ", "”": "ቃ", "Ø": "ቃ", "Q": "ቅ", "ö": "ቆ", "Ì": "ቋ",
    "b": "በ", "Æ": "ባ", "B": "ብ", "ï": "ቦ",
    "v": "ቨ", "V": "ቭ",
    "t": "ተ", "¬": "ታ", "T": "ት", "è": "ቶ", "a": "ቷ",
    "c": "ቸ", "Ò": "ቻ", "C": "ች", "Ó": "ቾ", "—": "ቿ",
    "`": "ኃ", "~": "ኀ", "¨": "ኃ", "^": "ኅ", "ª": "ኆ", "“": "ኋ",
    "n": "ነ", "Â": "ና", "N": "ን", "ñ": "ኖ", "•": "ኑ",
    "ß": "ኘ", "¾": "ኛ", "\"": "ኝ", "™": "ኝ", "Ñ": "ኞ", "®": "ኞ",
    "x": "አ", "X": "እ", "å": "ኦ", "%": "ኧ", "E": "ኢ",
    "k": "ከ", "μ": "ካ", "µ": "ካ", "K": "ክ", "÷": "ኮ",
    "w": "ወ", "ê": "ዋ", "W": "ው", "ã": "ዎ",
    "›": "ዐ", ":": "ዕ",
    "z": "ዘ", "²": "ዛ", "Z": "ዝ", "ø": "ዞ",
    "¢": "ዠ",
    "y": "የ", "Ã": "ያ", "Y": "ይ", "ü": "ዬ", "†": "ዩ",
    "d": "ደ", "Ç": "ዱ", "Ä": "ዳ", "Á": "ዴ", "D": "ድ", "ì": "ዶ",
    "j": "ጀ", "J": "ጅ", "í": "ጆ", "°": "ጁ", "©": "ጇ",
    "g": "ገ", "U": "ጋ", "G": "ግ", "ù": "ጎ", "¯": "ጎ", "Ù": "ጓ",
    "-": "ጠ", "È": "ጣ", "_": "ጥ", "õ": "ጦ",
    "=": "ጨ", "Å": "ጫ", "+": "ጭ", "ô": "ጮ",
    "’": "ጰ", "Ô": "ጳ",
    "i": "ጸ", "[": "ጸ", "É": "ጻ", "Ú": "ጻ", "{": "ጽ", "I": "ጽ", "×": "ጾ", "Ë": "ጾ", "Û": "ጾ",
    "}": "ፅ",
    "f": "ፈ", "Í": "ፋ", "ð": "ፊ", "F": "ፍ", "û": "ፎ", "æ": "ፉ", "Ð": "ፏ",
    "p": "ፐ", "P": "ፕ", "þ": "ፖ",
    "¼": "/", "Ý": "፡", "á": "ሃ",
}

_VG2MAIN_TWO = {k: v for k, v in VG2MAIN_MAP.items() if len(k) == 2}
_VG2MAIN_ONE = {k: v for k, v in VG2MAIN_MAP.items() if len(k) == 1}


def decode_vg2main(text: str) -> str:
    out = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if (ch.isascii() and ch.isdigit()) or ch in " \t\n\r().":
            out.append(ch)
            i += 1
            continue
        if i + 1 < n and text[i:i+2] in _VG2MAIN_TWO:
            out.append(_VG2MAIN_TWO[text[i:i+2]])
            i += 2
            continue
        if ch in _VG2MAIN_ONE:
            out.append(_VG2MAIN_ONE[ch])
            i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def decode_span(font_name: str, text: str) -> str:
    base_font = font_name.split("+")[-1]
    if base_font == "PowerGeezUnicode1":
        return text.translate(POWERGEEZ_UNICODE_FIX)
    if base_font in ("VG2Main", "VG2AgazianBlack"):
        return decode_vg2main(text)
    if base_font in ("Geez1Normal", "Geez3Normal"):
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
    """Format a mezmur into QedusZema content/<id>.txt format.

    Cleanly separates refrain, verses, and translation using:
    - `አዝ` / `አዝማች` markers (standalone or with inline text / punctuation)
    - translation headers (`ትርጉም`, `ትርጓሜ`, `ፍቺ`, etc.)
    - special separator lines (`።።።`, `---`, `...`, `***`, etc.)
    - blank lines between stanzas
    """
    body_lines: list[str] = []
    trans_lines: list[str] = []
    in_translation = False

    az_re = re.compile(r"^አዝ(?:ማች)?[\s.…።፡:,\-–—_/]*(.*)$")
    trans_re = re.compile(
        r"^(?:\(\s*)?(?:ትርጉም|ትርጓሜ|ትርጉሙ|ፍቺ|ፍቺው)(?:\s*\))?\s*[:፡።\-–—.…]*\s*(.*)$"
    )
    sep_re = re.compile(r"^[።.…\-–—=_*•~·\s]{3,}$")

    for raw in raw_lines:
        line = raw.strip()

        # Blank line: preserve a single stanza break
        if not line:
            if in_translation:
                if trans_lines and trans_lines[-1] != "":
                    trans_lines.append("")
            else:
                if body_lines and body_lines[-1] != "":
                    body_lines.append("")
            continue

        # Detect translation header
        tm = trans_re.match(line)
        if tm:
            in_translation = True
            rest = tm.group(1).strip()
            if rest:
                trans_lines.append(rest)
            continue

        # Special decorative/separator lines like "።።።", "---", "..."
        if sep_re.match(line):
            if in_translation:
                if trans_lines and trans_lines[-1] != "":
                    trans_lines.append("")
            else:
                if body_lines and body_lines[-1] != "":
                    body_lines.append("")
            continue

        if in_translation:
            trans_lines.append(line)
            continue

        # Normalize refrain/verse marker (አዝ . . . / አዝ--- / አዝ፡- / አዝ።።። / አዝ <text>)
        am = az_re.match(line)
        if am:
            if body_lines and body_lines[-1] != "":
                body_lines.append("")
            body_lines.append("አዝ፡-")
            rest = am.group(1).strip()
            if rest:
                body_lines.append(rest)
            continue

        body_lines.append(line)

    # Trim leading/trailing blank lines
    while body_lines and body_lines[0] == "":
        body_lines.pop(0)
    while body_lines and body_lines[-1] == "":
        body_lines.pop()
    while trans_lines and trans_lines[0] == "":
        trans_lines.pop(0)
    while trans_lines and trans_lines[-1] == "":
        trans_lines.pop()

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


def parse_toc_sections(pdf_path: Path) -> list[dict]:
    """Parse all section names and [min_num, max_num] ranges from TOC (pages 1-16)."""
    lines = extract_pages_lines(pdf_path, 1, 16)
    sections: list[dict] = []
    current_sec = None
    last_num = 0

    for line in lines:
        # Stop if we hit the start of the body on page 16 (after 1000+)
        m = re.match(r"^(\d{1,4})\.?\s*(.*)$", line)
        if m and int(m.group(1)) <= 1200 and ("." in line[:6] or re.match(r"^\d+\s+\S", line)):
            num = int(m.group(1))
            if last_num > 900 and num < 50:
                break
            last_num = num
            if current_sec is None:
                current_sec = {"name": "መዝሙራት", "min_num": num, "max_num": num, "count": 0}
                sections.append(current_sec)
            if current_sec["min_num"] is None:
                current_sec["min_num"] = num
            current_sec["max_num"] = max(current_sec["max_num"], num)
            current_sec["count"] += 1
        else:
            # Skip pure numbers or tiny fragments
            if len(line) < 3 or re.fullmatch(r"[\d\s.\-/()]+", line):
                continue
            if current_sec and current_sec["count"] == 0:
                current_sec["name"] = f"{current_sec['name']} {line}".strip()
            else:
                current_sec = {"name": line, "min_num": None, "max_num": 0, "count": 0}
                sections.append(current_sec)

    valid = []
    for idx, s in enumerate(sections, 1):
        if s["count"] > 0 and s["min_num"] is not None:
            s["id"] = f"pl_builtin_sec_{idx:02d}"
            valid.append(s)
    return valid


def parse_all_body_mezmurs(pdf_path: Path) -> list[dict]:
    """Parse all numbered mezmurs from the body (pages 16 to end)."""
    doc = pymupdf.open(str(pdf_path))
    total_pages = len(doc)
    lines = extract_pages_lines(pdf_path, 16, total_pages)

    # Find where the body starts on page 16 (first "1." after the TOC ends)
    start_idx = 0
    saw_high = False
    for i, line in enumerate(lines):
        m = re.match(r"^(\d{1,4})\.\s*(.*)$", line)
        if m:
            n = int(m.group(1))
            if n > 900:
                saw_high = True
            elif saw_high and n == 1:
                start_idx = i
                break

    items = []
    current = None
    num_re = re.compile(r"^(\d{1,4})\.\s*(.*)$")

    for line in lines[start_idx:]:
        m = num_re.match(line)
        if m:
            num = int(m.group(1))
            rest = m.group(2).strip()
            if 1 <= num <= 1200:
                if current and current["lines"]:
                    items.append(current)
                current = {"num": num, "title": rest, "lines": []}
                continue
        if current is not None:
            if not current["title"]:
                current["title"] = line
            else:
                current["lines"].append(line)

    if current and current["lines"]:
        items.append(current)
    return items


def main():
    parser = argparse.ArgumentParser(description="Import mezmurs from PDF into QedusZema")
    parser.add_argument("--pdf", type=Path, default=DEFAULT_PDF)
    parser.add_argument("--dry-run", action="store_true", help="Do not write files")
    parser.add_argument("--list-sections", action="store_true", help="List detected TOC sections")
    args = parser.parse_args()

    sections = parse_toc_sections(args.pdf)
    if args.list_sections:
        for s in sections:
            print(f"{s['id']} [{s['min_num']:4d}-{s['max_num']:4d}] ({s['count']:3d}) {s['name']}")
        print(f"\nTotal sections: {len(sections)}")
        return

    existing_titles = load_existing_titles(CONTENT_DIR)
    next_id_file = CONTENT_DIR / ".next-id"
    next_id = int(next_id_file.read_text(encoding="utf-8").strip()) if next_id_file.exists() else 1

    all_mezmurs = parse_all_body_mezmurs(args.pdf)
    section_ids_map: dict[str, list[str]] = {s["id"]: [] for s in sections}
    added_count = 0
    skipped_dups = 0

    for m in all_mezmurs:
        num = m["num"]
        title = m["title"].strip()
        if not title:
            continue

        # Find matching section by number range
        sec_id = None
        for s in sections:
            if s["min_num"] <= num <= s["max_num"]:
                sec_id = s["id"]
                break

        norm = normalize_title(title)
        if norm in existing_titles:
            muzmur_id = existing_titles[norm]
            skipped_dups += 1
        else:
            muzmur_id = str(next_id).zfill(3)
            next_id += 1
            existing_titles[norm] = muzmur_id
            added_count += 1
            txt_content = format_mezmur_txt(title, m["lines"])
            if not args.dry_run:
                (CONTENT_DIR / f"{muzmur_id}.txt").write_text(txt_content, encoding="utf-8")

        if sec_id and muzmur_id not in section_ids_map[sec_id]:
            section_ids_map[sec_id].append(muzmur_id)

    playlists = []
    for s in sections:
        ids = section_ids_map[s["id"]]
        if ids:
            playlists.append({
                "id": s["id"],
                "name": s["name"],
                "muzmurIds": ids,
                "builtIn": True,
            })

    if not args.dry_run:
        next_id_file.write_text(f"{next_id}\n", encoding="utf-8")
        (CONTENT_DIR / "playlists.json").write_text(
            json.dumps(playlists, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    print(f"Done! Parsed: {len(all_mezmurs)}, Added new: {added_count}, Linked existing/dups: {skipped_dups}, Playlists: {len(playlists)}")


if __name__ == "__main__":
    main()
