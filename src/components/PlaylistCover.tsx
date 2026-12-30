import type { JSX } from "preact";

const BASE_URL = import.meta.env.BASE_URL || "/";

const COVER_PHOTOS: Record<string, string> = {
  new_year: "covers/new_year.jpg",
  meskel: "covers/meskel.jpg",
  meskel_oromo: "covers/meskel_oromo.jpg",
  lidet_timket: "covers/lidet_timket.jpg",
  timket: "covers/timket.jpg",
  kana: "covers/kana.jpg",
  hosanna: "covers/hosanna.jpg",
  tinsae: "covers/tinsae.jpg",
  erget: "covers/erget.jpg",
  debre_tabor: "covers/debre_tabor.jpg",
  medhanealem: "covers/medhanealem.jpg",
  misgana: "covers/misgana.jpg",
  mariam: "covers/mariam.jpg",
  tsige: "covers/tsige.jpg",
  hidar_tsion: "covers/hidar_tsion.jpg",
  asteryo: "covers/asteryo.jpg",
  kidane_mihret: "covers/kidane_mihret.jpg",
  ginbot_lideta: "covers/ginbot_lideta.jpg",
  angels: "covers/angels.jpg",
  michael: "covers/michael.jpg",
  gabriel: "covers/gabriel.jpg",
  saints: "covers/saints.jpg",
  teklehaymanot: "covers/teklehaymanot.jpg",
  gebre_menfes_kidus: "covers/gebre_menfes_kidus.jpg",
  john_chrysostom: "covers/john_chrysostom.jpg",
  philip: "covers/philip.jpg",
  martyrs: "covers/martyrs.jpg",
  giorgis: "covers/giorgis.jpg",
  stephen: "covers/stephen.jpg",
  arsema: "covers/arsema.jpg",
  nisiha: "covers/nisiha.jpg",
  wedding: "covers/wedding.jpg",
  church: "covers/church.jpg",
  ethiopia: "covers/ethiopia.jpg",
  children: "covers/children.jpg",
};

export function getPlaylistCoverPhotoUrl(cover?: string): string | null {
  if (!cover || !COVER_PHOTOS[cover]) return null;
  return `${BASE_URL}${COVER_PHOTOS[cover]}`;
}

interface CoverTheme {
  bg: [string, string];
  accent: string;
  icon: "cross" | "sun" | "water" | "wing" | "crown" | "star" | "dove" | "church" | "heart" | "book" | "flame" | "flag" | "music" | "flower" | "rings" | "shield";
}

const COVER_THEMES: Record<string, CoverTheme> = {
  // Feasts & Seasons
  new_year: { bg: ["#0F766E", "#14B8A6"], accent: "#CCFBF1", icon: "sun" },
  meskel: { bg: ["#B45309", "#F59E0B"], accent: "#FEF3C7", icon: "cross" },
  meskel_oromo: { bg: ["#92400E", "#D97706"], accent: "#FDE68A", icon: "cross" },
  lidet_timket: { bg: ["#1D4ED8", "#38BDF8"], accent: "#E0F2FE", icon: "star" },
  timket: { bg: ["#0369A1", "#06B6D4"], accent: "#CFFAFE", icon: "water" },
  kana: { bg: ["#6D28D9", "#A855F7"], accent: "#F3E8FF", icon: "water" },
  hosanna: { bg: ["#15803D", "#4ADE80"], accent: "#DCFCE7", icon: "flower" },
  tinsae: { bg: ["#C2410C", "#FB923C"], accent: "#FFEDD5", icon: "sun" },
  erget: { bg: ["#4338CA", "#818CF8"], accent: "#E0E7FF", icon: "dove" },
  debre_tabor: { bg: ["#A16207", "#EAB308"], accent: "#FEF9C3", icon: "sun" },

  // MedhaneAlem & Praise
  medhanealem: { bg: ["#991B1B", "#EF4444"], accent: "#FEE2E2", icon: "cross" },
  misgana: { bg: ["#7C2D12", "#EA580C"], accent: "#FFEDD5", icon: "music" },

  // St. Mary & Marian Feasts
  mariam: { bg: ["#1E3A8A", "#3B82F6"], accent: "#DBEAFE", icon: "crown" },
  tsige: { bg: ["#BE185D", "#F472B6"], accent: "#FCE7F3", icon: "flower" },
  hidar_tsion: { bg: ["#1E40AF", "#60A5FA"], accent: "#DBEAFE", icon: "crown" },
  asteryo: { bg: ["#312E81", "#6366F1"], accent: "#E0E7FF", icon: "star" },
  kidane_mihret: { bg: ["#0F766E", "#2DD4BF"], accent: "#CCFBF1", icon: "heart" },
  ginbot_lideta: { bg: ["#9D174D", "#EC4899"], accent: "#FCE7F3", icon: "flower" },

  // Angels
  angels: { bg: ["#3730A3", "#6366F1"], accent: "#E0E7FF", icon: "wing" },
  michael: { bg: ["#1E3A8A", "#0284C7"], accent: "#E0F2FE", icon: "shield" },
  gabriel: { bg: ["#065F46", "#10B981"], accent: "#D1FAE5", icon: "wing" },

  // Saints / Tsadkan
  saints: { bg: ["#4D7C0F", "#84CC16"], accent: "#ECFCCB", icon: "book" },
  teklehaymanot: { bg: ["#3F6212", "#65A30D"], accent: "#ECFCCB", icon: "wing" },
  gebre_menfes_kidus: { bg: ["#78350F", "#B45309"], accent: "#FEF3C7", icon: "book" },
  john_chrysostom: { bg: ["#92400E", "#EAB308"], accent: "#FEF9C3", icon: "book" },
  philip: { bg: ["#155E75", "#0891B2"], accent: "#CFFAFE", icon: "water" },

  // Martyrs
  martyrs: { bg: ["#881337", "#E11D48"], accent: "#FFE4E6", icon: "flame" },
  giorgis: { bg: ["#9F1239", "#F43F5E"], accent: "#FFE4E6", icon: "shield" },
  stephen: { bg: ["#7F1D1D", "#DC2626"], accent: "#FEE2E2", icon: "flame" },
  arsema: { bg: ["#831843", "#DB2777"], accent: "#FCE7F3", icon: "crown" },

  // Other Categories
  nisiha: { bg: ["#334155", "#64748B"], accent: "#F1F5F9", icon: "heart" },
  wedding: { bg: ["#9D174D", "#F43F5E"], accent: "#FFE4E6", icon: "rings" },
  church: { bg: ["#581C87", "#9333EA"], accent: "#F3E8FF", icon: "church" },
  ethiopia: { bg: ["#166534", "#CA8A04"], accent: "#FEF9C3", icon: "flag" },
  children: { bg: ["#0284C7", "#38BDF8"], accent: "#E0F2FE", icon: "star" },
  wereb: { bg: ["#92400E", "#D4A44C"], accent: "#FEF3C7", icon: "music" },
};

const FALLBACK_THEMES: CoverTheme[] = [
  { bg: ["#4F46E5", "#7C3AED"], accent: "#EDE9FE", icon: "music" },
  { bg: ["#0F766E", "#0D9488"], accent: "#CCFBF1", icon: "music" },
  { bg: ["#B45309", "#D97706"], accent: "#FEF3C7", icon: "music" },
  { bg: ["#BE123C", "#E11D48"], accent: "#FFE4E6", icon: "music" },
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function renderIcon(icon: CoverTheme["icon"], color: string): JSX.Element {
  switch (icon) {
    case "cross":
      return (
        <path
          d="M12 4v16M7 9h10M10 4h4M10 20h4M7 7v4M17 7v4"
          stroke={color}
          stroke-width="2"
          stroke-linecap="round"
          fill="none"
        />
      );
    case "sun":
      return (
        <g stroke={color} stroke-width="1.9" stroke-linecap="round" fill="none">
          <circle cx="12" cy="12" r="4" fill={color} fill-opacity="0.22" />
          <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" />
        </g>
      );
    case "water":
      return (
        <path
          d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3.5 12 3.5z"
          stroke={color}
          stroke-width="1.9"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.2"
        />
      );
    case "wing":
      return (
        <path
          d="M4 17c2-6 7-10 15-11-1.5 4-4 7-8 9M7 18c3-2 7-3 11-5M5 19c4 0 8-1 11-2.5"
          stroke={color}
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
        />
      );
    case "crown":
      return (
        <path
          d="M4 17l1.5-8 4 4L12 7l2.5 6 4-4L20 17H4z"
          stroke={color}
          stroke-width="1.9"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.2"
        />
      );
    case "star":
      return (
        <path
          d="M12 3.5l2.4 5.5 5.9.5-4.5 3.9 1.4 5.8L12 16l-5.2 3.2 1.4-5.8-4.5-3.9 5.9-.5L12 3.5z"
          stroke={color}
          stroke-width="1.8"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.2"
        />
      );
    case "dove":
      return (
        <path
          d="M4 15c2.5-1 5-3.5 7-7 1.5 2 4 3 8 2-2 3-4.5 5.5-8 7-2.5 1-5 .5-7-2z"
          stroke={color}
          stroke-width="1.9"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.2"
        />
      );
    case "church":
      return (
        <g stroke={color} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M12 3v4M10.2 5h3.6" />
          <path d="M6 12l6-4 6 4v8H6v-8z" fill={color} fill-opacity="0.18" />
          <path d="M10.5 20v-4a1.5 1.5 0 0 1 3 0v4" />
        </g>
      );
    case "heart":
      return (
        <path
          d="M12 19.5s-6.5-4.2-6.5-9A3.8 3.8 0 0 1 12 7.8a3.8 3.8 0 0 1 6.5 2.7c0 4.8-6.5 9-6.5 9z"
          stroke={color}
          stroke-width="1.9"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.2"
        />
      );
    case "book":
      return (
        <g stroke={color} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h11v15H7a2.5 2.5 0 0 0-2.5 2V6.5z" fill={color} fill-opacity="0.18" />
          <path d="M8.5 8h6M8.5 11.5h5" />
        </g>
      );
    case "flame":
      return (
        <path
          d="M12 3.5c2 3 5.5 5.2 5.5 9.5a5.5 5.5 0 1 1-11 0c0-2.5 1.3-4.6 2.7-6.2.2 1.5 1 2.5 2 2.9-.4-2.2.1-4.3.8-6.2z"
          stroke={color}
          stroke-width="1.8"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.22"
        />
      );
    case "flag":
      return (
        <g stroke={color} stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M6 4v16" />
          <path d="M6 5h12l-2.5 4.5L18 14H6" fill={color} fill-opacity="0.22" />
        </g>
      );
    case "flower":
      return (
        <g stroke={color} stroke-width="1.8" fill="none">
          <circle cx="12" cy="12" r="2.2" fill={color} />
          <circle cx="12" cy="7" r="2.4" fill={color} fill-opacity="0.18" />
          <circle cx="12" cy="17" r="2.4" fill={color} fill-opacity="0.18" />
          <circle cx="7" cy="12" r="2.4" fill={color} fill-opacity="0.18" />
          <circle cx="17" cy="12" r="2.4" fill={color} fill-opacity="0.18" />
        </g>
      );
    case "rings":
      return (
        <g stroke={color} stroke-width="1.9" fill="none">
          <circle cx="9.5" cy="12.5" r="4.5" />
          <circle cx="14.5" cy="11.5" r="4.5" />
        </g>
      );
    case "shield":
      return (
        <path
          d="M12 3.5l7 3v5.2c0 4.2-2.9 7.6-7 8.8-4.1-1.2-7-4.6-7-8.8V6.5l7-3z"
          stroke={color}
          stroke-width="1.9"
          stroke-linejoin="round"
          fill={color}
          fill-opacity="0.2"
        />
      );
    case "music":
    default:
      return (
        <g stroke={color} stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M9 17.5V7l10-2v10.5" />
          <circle cx="6.8" cy="17.5" r="2.2" fill={color} fill-opacity="0.25" />
          <circle cx="16.8" cy="15.5" r="2.2" fill={color} fill-opacity="0.25" />
        </g>
      );
  }
}

interface PlaylistCoverProps {
  cover?: string;
  id: string;
  size?: "sm" | "md" | "lg";
  isFolder?: boolean;
}

export function PlaylistCover({
  cover,
  id,
  size = "md",
  isFolder = false,
}: PlaylistCoverProps) {
  const photoRel = cover ? COVER_PHOTOS[cover] : undefined;
  if (photoRel) {
    const src = `${BASE_URL}${photoRel}`;
    return (
      <span class={`playlist-cover playlist-cover-${size}`} aria-hidden="true">
        <img
          src={src}
          alt=""
          class="playlist-cover-img"
          loading="lazy"
          decoding="async"
        />
        {isFolder && (
          <span class="playlist-cover-folder-badge">
            <svg viewBox="0 0 13 13" width="13" height="13" focusable="false">
              <rect width="13" height="13" rx="4" fill="#000000" fill-opacity="0.58" />
              <path
                d="M3.2 4.5h2.2l.8 1h3.6v4H3.2v-5z"
                fill="#ffffff"
                fill-opacity="0.95"
              />
            </svg>
          </span>
        )}
      </span>
    );
  }

  const theme =
    (cover && COVER_THEMES[cover]) ||
    FALLBACK_THEMES[hashString(id) % FALLBACK_THEMES.length];

  const gradId = `plcov_${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <span
      class={`playlist-cover playlist-cover-${size}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" width="100%" height="100%" focusable="false">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color={theme.bg[0]} />
            <stop offset="100%" stop-color={theme.bg[1]} />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="10" fill={`url(#${gradId})`} />
        {/* Subtle Spotify-style geometric light accents */}
        <circle cx="42" cy="8" r="14" fill="#ffffff" fill-opacity="0.09" />
        <circle cx="6" cy="44" r="12" fill="#000000" fill-opacity="0.12" />
        <g transform="translate(12, 12)">
          {renderIcon(theme.icon, theme.accent)}
        </g>
        {isFolder && (
          <g transform="translate(31, 31)">
            <rect width="13" height="13" rx="4" fill="#000000" fill-opacity="0.38" />
            <path
              d="M3.2 4.5h2.2l.8 1h3.6v4H3.2v-5z"
              fill="#ffffff"
              fill-opacity="0.92"
            />
          </g>
        )}
      </svg>
    </span>
  );
}
