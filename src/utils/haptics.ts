export type HapticStyle = "light" | "medium" | "success";

const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 6,
  medium: 12,
  success: [8, 35, 12],
};

export function haptic(style: HapticStyle = "light"): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(PATTERNS[style]);
    }
  } catch {
    // Ignore unsupported devices or permission errors
  }
}
