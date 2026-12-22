export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="var(--sky-fill)" />
      <circle
        cx="17"
        cy="17"
        r="8.5"
        stroke="#0B1220"
        stroke-width="2.8"
      />
      {/* Tail of the Q styled like a musical note stem & flag */}
      <path
        d="M22.5 22.5L26.5 26.5V16.5L30.5 14.5"
        stroke="#0B1220"
        stroke-width="2.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}
