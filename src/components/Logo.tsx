export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      class="app-logo-svg"
    >
      <defs>
        <linearGradient
          id="qz-eth-bg"
          x1="3"
          y1="2"
          x2="37"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#1E3A5F" />
          <stop offset="55%" stop-color="#12243D" />
          <stop offset="100%" stop-color="#0B1628" />
        </linearGradient>
        <linearGradient
          id="qz-eth-gold"
          x1="8"
          y1="6"
          x2="32"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#FFF0B8" />
          <stop offset="50%" stop-color="#F2BD4B" />
          <stop offset="100%" stop-color="#C98A22" />
        </linearGradient>
      </defs>

      {/* Deep manuscript-indigo squircle badge */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="11"
        fill="url(#qz-eth-bg)"
        stroke="url(#qz-eth-gold)"
        stroke-width="1.35"
      />

      {/* Subtle Ethiopian hareg (ሐረግ) corner diamond dots */}
      <circle cx="6.8" cy="6.8" r="1" fill="#F2BD4B" opacity="0.65" />
      <circle cx="33.2" cy="6.8" r="1" fill="#F2BD4B" opacity="0.65" />
      <circle cx="6.8" cy="33.2" r="1" fill="#F2BD4B" opacity="0.65" />
      <circle cx="33.2" cy="33.2" r="1" fill="#F2BD4B" opacity="0.65" />

      {/* Hand-drawn Begena / Krar (በገና / ክራር) yoke & arms */}
      <path
        d="M11.5 11.2C14.8 10.2 25.2 10.2 28.5 11.2"
        stroke="url(#qz-eth-gold)"
        stroke-width="2.3"
        stroke-linecap="round"
      />
      <path
        d="M13.2 11.2L15.4 22.8M26.8 11.2L24.6 22.8"
        stroke="url(#qz-eth-gold)"
        stroke-width="2.1"
        stroke-linecap="round"
      />

      {/* Delicate golden harp strings */}
      <path
        d="M17.6 11.1V22.4M20 10.9V22.4M22.4 11.1V22.4"
        stroke="#FFF0B8"
        stroke-width="1"
        stroke-linecap="round"
        opacity="0.82"
      />

      {/* Warm crimson-gold resonator bowl (ገበታ) */}
      <path
        d="M13.6 22.6C13.6 21.8 14.3 21.4 15.2 21.4H24.8C25.7 21.4 26.4 21.8 26.4 22.6C26.4 27.2 23.6 30.6 20 30.6C16.4 30.6 13.6 27.2 13.6 22.6Z"
        fill="#B93B3B"
        stroke="url(#qz-eth-gold)"
        stroke-width="1.65"
        stroke-linejoin="round"
      />

      {/* Tiny sacred Ethiopian cross (መስቀል) inside the resonator */}
      <path
        d="M20 23.4V28.4M17.6 25.8H22.4"
        stroke="#FFF3C4"
        stroke-width="1.55"
        stroke-linecap="round"
      />
      <circle cx="20" cy="25.8" r="0.85" fill="#FFF8DC" />

      {/* Small crimson-gold finial bead above the yoke */}
      <circle cx="20" cy="7.4" r="1.35" fill="#E05A47" stroke="#FFF0B8" stroke-width="0.7" />
    </svg>
  );
}
