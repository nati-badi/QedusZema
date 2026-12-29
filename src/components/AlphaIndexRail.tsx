import { useCallback, useEffect, useRef, useState } from "preact/hooks";

/**
 * Extracts the base Ethiopic family letter (1st order) or uppercase Latin letter
 * for alphabetical grouping & fast-scroll rails.
 */
export function getAlphaGroupKey(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return "#";
  const ch = trimmed[0];
  const code = ch.charCodeAt(0);
  // Ethiopic block (U+1200..U+137F): each consonant family has 8 codepoints
  if (code >= 0x1200 && code <= 0x135a) {
    const base = 0x1200 + Math.floor((code - 0x1200) / 8) * 8;
    return String.fromCharCode(base);
  }
  if (/[a-zA-Z]/.test(ch)) {
    return ch.toUpperCase();
  }
  return "#";
}

interface AlphaIndexRailProps {
  letters: string[];
  onSelectLetter: (letter: string) => void;
  ariaLabel?: string;
}

export function AlphaIndexRail({
  letters,
  onSelectLetter,
  ariaLabel = "Alphabet index",
}: AlphaIndexRailProps) {
  const [railVisible, setRailVisible] = useState(false);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [bubbleLetter, setBubbleLetter] = useState<string | null>(null);
  const [bubbleY, setBubbleY] = useState<number>(0);

  const railRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  const scheduleRailHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setRailVisible(false);
    }, 1500);
  }, []);

  useEffect(() => {
    if (letters.length < 3) {
      setRailVisible(false);
      return;
    }
    const onScroll = () => {
      setRailVisible(true);
      if (!isScrubbing) scheduleRailHide();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [letters.length, isScrubbing, scheduleRailHide]);

  const pickLetter = useCallback(
    (clientY: number) => {
      const rail = railRef.current;
      if (!rail || letters.length === 0) return;
      const rect = rail.getBoundingClientRect();
      const clampedY = Math.max(rect.top, Math.min(rect.bottom, clientY));
      const ratio = (clampedY - rect.top) / Math.max(1, rect.height);
      const idx = Math.min(
        letters.length - 1,
        Math.max(0, Math.floor(ratio * letters.length))
      );
      const letter = letters[idx];
      setBubbleY(clampedY);
      if (letter !== activeLetter || !isScrubbing) {
        setActiveLetter(letter);
        setBubbleLetter(letter);
        onSelectLetter(letter);
      }
    },
    [letters, activeLetter, isScrubbing, onSelectLetter]
  );

  if (letters.length < 3) return null;

  return (
    <>
      <div
        class={`alpha-rail-wrap ${railVisible || isScrubbing ? "visible" : ""} ${
          isScrubbing ? "scrubbing" : ""
        }`}
      >
        <div
          ref={railRef}
          class="alpha-rail"
          role="navigation"
          aria-label={ariaLabel}
          onPointerDown={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
            if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
            setRailVisible(true);
            setIsScrubbing(true);
            pickLetter(e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isScrubbing) return;
            e.preventDefault();
            pickLetter(e.clientY);
          }}
          onPointerUp={() => {
            if (!isScrubbing) return;
            setIsScrubbing(false);
            scheduleRailHide();
            bubbleTimerRef.current = window.setTimeout(() => {
              setBubbleLetter(null);
            }, 350);
          }}
          onPointerCancel={() => {
            setIsScrubbing(false);
            setBubbleLetter(null);
            scheduleRailHide();
          }}
        >
          {letters.map((letter) => (
            <span
              key={letter}
              class={`alpha-rail-letter ${activeLetter === letter ? "active" : ""}`}
            >
              {letter}
            </span>
          ))}
        </div>
      </div>

      {bubbleLetter && (
        <div
          class="alpha-bubble"
          style={{ top: `${bubbleY}px` }}
          aria-hidden="true"
        >
          {bubbleLetter}
        </div>
      )}
    </>
  );
}
