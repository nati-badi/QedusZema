import type { Playlist } from "../types";

export interface EthiopianDate {
  year: number;
  /** 1..13 (13 = Pagume) */
  month: number;
  /** 1..30 (1..5 or 6 for Pagume) */
  day: number;
  monthNameAm: string;
  monthNameEn: string;
}

const ETHIOPIC_MONTHS_AM = [
  "",
  "መስከረም",
  "ጥቅምት",
  "ኅዳር",
  "ታኅሣሥ",
  "ጥር",
  "የካቲት",
  "መጋቢት",
  "ሚያዝያ",
  "ግንቦት",
  "ሰኔ",
  "ሐምሌ",
  "ነሐሴ",
  "ጳጉሜን",
];

const ETHIOPIC_MONTHS_EN = [
  "",
  "Meskerem",
  "Tikimt",
  "Hidar",
  "Tahsas",
  "Tir",
  "Yekatit",
  "Megabit",
  "Miyazya",
  "Ginbot",
  "Sene",
  "Hamle",
  "Nehase",
  "Pagume",
];

const ETHIOPIC_EPOCH_JDN = 1723856;

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Converts a Gregorian Date into the Ethiopian calendar date.
 */
export function toEthiopianDate(date: Date = new Date()): EthiopianDate {
  const jdn = gregorianToJdn(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()
  );
  const r = (jdn - ETHIOPIC_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIC_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;

  return {
    year,
    month,
    day,
    monthNameAm: ETHIOPIC_MONTHS_AM[month] ?? "",
    monthNameEn: ETHIOPIC_MONTHS_EN[month] ?? "",
  };
}

export interface FeastSuggestion {
  ethDate: EthiopianDate;
  playlist: Playlist;
  labelAm: string;
  labelEn: string;
}

const MONTHLY_SAINT_PLAYLISTS: Record<
  number,
  { id: string; am: string; en: string }
> = {
  5: {
    id: "pl_builtin_rebi_gebre_menfes_kidus",
    am: "አቡነ ገብረ መንፈስ ቅዱስ",
    en: "Abune Gebre Menfes Kidus",
  },
  6: { id: "pl_builtin_rebi_arsema", am: "ቅድስት አርሴማ", en: "St. Arsema" },
  12: { id: "pl_builtin_sec_06", am: "ቅዱስ ሚካኤል", en: "St. Michael" },
  16: { id: "pl_builtin_sec_11", am: "ኪዳነ ምሕረት", en: "Kidane Mihret" },
  19: { id: "pl_builtin_rebi_gabriel", am: "ቅዱስ ገብርኤል", en: "St. Gabriel" },
  21: { id: "pl_builtin_rebi_mariam", am: "እመቤታችን ማርያም", en: "St. Mary" },
  23: { id: "pl_builtin_rebi_giorgis", am: "ቅዱስ ጊዮርጊስ", en: "St. George" },
  24: {
    id: "pl_builtin_rebi_teklehaymanot",
    am: "አቡነ ተክለ ሃይማኖት",
    en: "Abune Tekle Haymanot",
  },
  27: { id: "pl_builtin_sec_05", am: "መድኃኔዓለም", en: "Medhane Alem" },
};

function pickAnnualFeast(
  month: number,
  day: number
): { id: string; am: string; en: string } | null {
  if (month === 1 && day >= 1 && day <= 10) {
    return { id: "pl_builtin_sec_01", am: "አውደ ዓመት", en: "Ethiopian New Year" };
  }
  if (month === 1 && day >= 16 && day <= 25) {
    return { id: "pl_builtin_sec_02", am: "በዓለ መስቀል", en: "Meskel" };
  }
  if (month === 3 && day === 21) {
    return { id: "pl_builtin_sec_07", am: "ኅዳር ጽዮን", en: "Hidar Tsion" };
  }
  if (month === 5 && (day === 10 || day === 11)) {
    return { id: "pl_builtin_rebi_ketera_timket", am: "ከተራና ጥምቀት", en: "Timket" };
  }
  if (month === 5 && day === 12) {
    return { id: "pl_builtin_rebi_kana", am: "ቃና ዘገሊላ", en: "Kana Ze-Galila" };
  }
  if (month === 5 && day === 21) {
    return { id: "pl_builtin_sec_09", am: "አስተርእዮ ማርያም", en: "Asteryo Mariam" };
  }
  if ((month === 4 && day >= 25) || (month === 5 && day <= 9)) {
    return { id: "pl_builtin_sec_08", am: "ልደት እና ጥምቀት", en: "Lidet & Timket" };
  }
  if (month === 9 && day === 1) {
    return { id: "pl_builtin_sec_16", am: "ግንቦት ልደታ", en: "Ginbot Lideta" };
  }
  if (month === 12 && day === 13) {
    return { id: "pl_builtin_sec_23", am: "ደብረ ታቦር", en: "Debre Tabor" };
  }
  if (
    (month === 1 && day >= 26) ||
    month === 2 ||
    (month === 3 && day <= 5)
  ) {
    return { id: "pl_builtin_sec_04", am: "ወርኃ ጽጌ", en: "Season of Tsige" };
  }
  return null;
}

/**
 * Returns today's Ethiopian date and the most relevant built-in feast/saint playlist.
 */
export function getSuggestedFeastPlaylist(
  playlists: Playlist[],
  date: Date = new Date()
): FeastSuggestion | null {
  const ethDate = toEthiopianDate(date);
  const byId = new Map(playlists.map((p) => [p.id, p]));

  const candidates = [
    pickAnnualFeast(ethDate.month, ethDate.day),
    MONTHLY_SAINT_PLAYLISTS[ethDate.day] ?? null,
    { id: "pl_builtin_sec_21", am: "የምስጋና መዝሙራት", en: "Praise Mezmurs" },
  ];

  for (const c of candidates) {
    if (!c) continue;
    const pl = byId.get(c.id);
    if (pl) {
      return {
        ethDate,
        playlist: pl,
        labelAm: c.am,
        labelEn: c.en,
      };
    }
  }
  return null;
}
