// ABOUTME: Sun and moon morph control that switches light or dark mode via next-themes on the document root.
// ABOUTME: Uses motion for the icon animation, caller-supplied dark or light appearance, and an optional click sound via the Web Audio API.

import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { forwardRef, useEffect, useId, useRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Animated Theme Toggler — sun↔moon morph.
 *
 * Sun rays shrink and rotate away.
 * Center circle swells into a moon body.
 * A mask carves the crescent. Spring physics throughout.
 * A soft switch-click sound on toggle when `sound` is true.
 *
 * Pass `isDark` from `useHtmlDarkClass()` (or another source of truth tied to the real root class)
 * so the glyph stays aligned with the document while avoiding duplicate DOM subscriptions per control.
 */

/* ── Types ── */

export interface AnimatedThemeTogglerProps {
  /** Whether the active appearance is dark (typically from `useHtmlDarkClass()`). */
  isDark: boolean;
  sound?: boolean;
  className?: string | undefined;
  "aria-label"?: string | undefined;
}

type TickThrottle = { current: number };

/* ── Audio ── */

let audioContextSingleton: AudioContext | null = null;
let clickBufferSingleton: AudioBuffer | null = null;

const WEBKIT_AUDIO_KEY = "webkitAudioContext" as const;

type WindowWithOptionalWebKitAudio = typeof window &
  typeof globalThis & {
    [WEBKIT_AUDIO_KEY]?: typeof AudioContext;
  };

function pickAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const w = window as WindowWithOptionalWebKitAudio;
  if (typeof w.AudioContext === "function") {
    return w.AudioContext;
  }
  const legacy = w[WEBKIT_AUDIO_KEY];
  if (typeof legacy === "function") {
    return legacy;
  }
  return null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (audioContextSingleton) {
    if (audioContextSingleton.state === "suspended") {
      void audioContextSingleton.resume();
    }
    return audioContextSingleton;
  }
  const Ctor = pickAudioContextConstructor();
  if (!Ctor) {
    return null;
  }
  try {
    audioContextSingleton = new Ctor();
  } catch (error: unknown) {
    if (import.meta.env.DEV) {
      console.warn("[AnimatedThemeToggler] AudioContext construction failed", error);
    }
    return null;
  }
  if (audioContextSingleton.state === "suspended") {
    void audioContextSingleton.resume();
  }
  return audioContextSingleton;
}

function ensureClickBuffer(ac: AudioContext): AudioBuffer {
  if (clickBufferSingleton && clickBufferSingleton.sampleRate === ac.sampleRate) {
    return clickBufferSingleton;
  }
  const rate = ac.sampleRate;
  const len = Math.floor(rate * 0.006);
  const buf = ac.createBuffer(1, len, rate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    const sine = Math.sin(2 * Math.PI * 3400 * t);
    const noise = Math.random() * 2 - 1;
    ch[i] = (sine * 0.6 + noise * 0.4) * (1 - t) ** 3;
  }
  clickBufferSingleton = buf;
  return buf;
}

function playTickSound(last: TickThrottle): void {
  const now = performance.now();
  if (now - last.current < 80) return;
  last.current = now;
  try {
    const ac = getOrCreateAudioContext();
    if (!ac) return;
    const buf = ensureClickBuffer(ac);
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    src.buffer = buf;
    gain.gain.value = 0.08;
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
  } catch (error: unknown) {
    if (import.meta.env.DEV) {
      console.warn("[AnimatedThemeToggler] theme tick audio failed", error);
    }
  }
}

/* ── Component ── */

export const AnimatedThemeToggler = forwardRef<HTMLButtonElement, AnimatedThemeTogglerProps>(
  function AnimatedThemeToggler(
    { isDark, sound = true, className, "aria-label": ariaLabel = "Toggle theme" },
    ref,
  ) {
    const rawId = useId();
    const maskId = `att${rawId.replace(/:/g, "")}`;
    const lastSoundAt = useRef(0);
    const isFirstPaint = useRef(true);
    const { setTheme } = useTheme();

    useEffect(() => {
      const id = requestAnimationFrame(() => {
        isFirstPaint.current = false;
      });
      return () => cancelAnimationFrame(id);
    }, []);

    const toggle = () => {
      setTheme(isDark ? "light" : "dark");
      if (sound) playTickSound(lastSoundAt);
    };

    const spring = isFirstPaint.current
      ? { duration: 0 }
      : { type: "spring" as const, stiffness: 380, damping: 30 };

    return (
      <motion.button
        ref={ref}
        type="button"
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-1.5 text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand/25",
          className,
        )}
        onClick={toggle}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.86 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        style={{ WebkitTapHighlightColor: "transparent" }}
        aria-label={ariaLabel}
      >
        <motion.svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          initial={false}
          animate={{ rotate: isDark ? 270 : 0 }}
          transition={spring}
          style={{ overflow: "visible" }}
        >
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            <motion.circle
              initial={false}
              animate={{ cx: isDark ? 17 : 33, cy: isDark ? 8 : 0 }}
              transition={spring}
              r="9"
              fill="black"
            />
          </mask>

          <motion.circle
            cx="12"
            cy="12"
            fill="currentColor"
            stroke="none"
            mask={`url(#${maskId})`}
            initial={false}
            animate={{ r: isDark ? 9 : 5 }}
            transition={spring}
          />

          <motion.g
            initial={false}
            animate={{
              opacity: isDark ? 0 : 1,
              scale: isDark ? 0 : 1,
              rotate: isDark ? -30 : 0,
            }}
            transition={spring}
            style={{ transformOrigin: "12px 12px" }}
          >
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="5.64" y1="5.64" x2="4.22" y2="4.22" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            <line x1="5.64" y1="18.36" x2="4.22" y2="19.78" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          </motion.g>
        </motion.svg>
      </motion.button>
    );
  },
);

AnimatedThemeToggler.displayName = "AnimatedThemeToggler";

export default AnimatedThemeToggler;
