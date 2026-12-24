interface LogoProps {
  size?: "sm" | "lg" | number;
  label?: string;
}

export function Logo({ size = "sm", label = "ቅዱስ ዜማ" }: LogoProps) {
  const isLarge = size === "lg" || (typeof size === "number" && size >= 44);

  return (
    <span
      class={`qz-logo ${isLarge ? "qz-logo--lg" : "qz-logo--sm"}`}
      aria-label={label}
    >
      <svg
        class="qz-logo-pulse"
        viewBox="0 0 22 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect class="qz-pulse-bar qz-pulse-1" x="2" y="13" width="4" height="14" rx="2" />
        <rect class="qz-pulse-bar qz-pulse-2" x="9" y="5" width="4" height="26" rx="2" />
        <rect class="qz-pulse-bar qz-pulse-3" x="16" y="10" width="4" height="18" rx="2" />
      </svg>
      <span class="qz-logo-hero" aria-hidden="true">
        ቅ
      </span>
      <span class="qz-logo-babies" aria-hidden="true">
        <span class="qz-logo-word-top">
          <span class="qz-baby qz-baby-1">ዱ</span>
          <span class="qz-baby qz-baby-2">ስ</span>
        </span>
        <span class="qz-logo-word-bottom">
          <span class="qz-baby qz-baby-3">ዜ</span>
          <span class="qz-baby qz-baby-4">ማ</span>
        </span>
      </span>
    </span>
  );
}
