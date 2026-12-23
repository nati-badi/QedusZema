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
          id="qz-logo-bg"
          x1="4"
          y1="3"
          x2="36"
          y2="37"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#5EC8F8" />
          <stop offset="55%" stop-color="#2E9CE6" />
          <stop offset="100%" stop-color="#1966B8" />
        </linearGradient>
        <linearGradient
          id="qz-logo-gold"
          x1="10"
          y1="8"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#FFF4CC" />
          <stop offset="100%" stop-color="#F6C453" />
        </linearGradient>
      </defs>

      {/* Soft squircle badge with subtle handcrafted inner border */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="11"
        fill="url(#qz-logo-bg)"
      />
      <rect
        x="3.25"
        y="3.25"
        width="33.5"
        height="33.5"
        rx="9.5"
        stroke="rgba(255, 255, 255, 0.28)"
        stroke-width="1"
      />

      {/* Calligraphic hand-drawn Q ring (open organic brush stroke) */}
      <path
        d="M23.8 11.4C21.8 9.6 18.7 9.1 15.8 10.1C11.4 11.6 9.1 16.5 10.5 21.1C11.9 25.7 16.8 28.2 21.4 26.8C24.2 25.9 26.2 23.7 27.0 21.0"
        stroke="#081426"
        stroke-width="3.1"
        stroke-linecap="round"
      />
      {/* Subtle warm highlight along the top-left ink stroke */}
      <path
        d="M12.2 14.5C13.4 11.9 16.3 10.4 19.3 10.6"
        stroke="rgba(255, 255, 255, 0.45)"
        stroke-width="1.15"
        stroke-linecap="round"
      />

      {/* Flowing musical note tail emerging from the Q */}
      <path
        d="M21.2 22.8C23.4 24.6 25.6 27.2 27.2 29.0C27.6 29.4 28.2 29.1 28.2 28.5V16.8C28.2 16.1 28.6 15.5 29.2 15.2C30.6 14.5 32.0 13.8 32.8 12.6"
        stroke="#081426"
        stroke-width="2.9"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      {/* Small hand-drawn notehead */}
      <ellipse
        cx="26.1"
        cy="28.6"
        rx="2.6"
        ry="1.9"
        transform="rotate(-24 26.1 28.6)"
        fill="#081426"
      />

      {/* Tiny sacred gold cross-sparkle inside the Q */}
      <path
        d="M18.4 14.6V21.0M15.6 17.6H21.2"
        stroke="url(#qz-logo-gold)"
        stroke-width="1.9"
        stroke-linecap="round"
      />
      <circle cx="18.4" cy="17.6" r="1.05" fill="#FFF7D6" />
    </svg>
  );
}
