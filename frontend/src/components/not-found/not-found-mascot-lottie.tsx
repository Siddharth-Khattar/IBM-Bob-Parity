// ABOUTME: Plays the bundled 404 mascot Lottie from `public/lottie` via DotLottie canvas rendering.
// ABOUTME: Forces playback for the 404 page mascot while keeping dimensions stable and load errors contained.

import type { DotLottie } from "@lottiefiles/dotlottie-react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";

import { publicAssetUrl } from "@/lib/public-asset-url";
import { cn } from "@/lib/utils";

const NOT_FOUND_LOTTIE_PATH = "lottie/not-found-mascot.json";

/** Native composition size from `not-found-mascot.json` (`w` / `h`). */
const INTRINSIC_WIDTH = 280;
const INTRINSIC_HEIGHT = 200;

const MASCOT_LABEL = "404 mascot";

export type NotFoundMascotLottieProps = {
  className?: string | undefined;
  /** Max rendered width in CSS pixels; height follows the intrinsic aspect ratio. @default 280 */
  maxWidthPx?: number | undefined;
};

export function NotFoundMascotLottie({ className, maxWidthPx = 280 }: NotFoundMascotLottieProps) {
  const fallbackCaptionId = useId();
  const [dotLottie, setDotLottie] = useState<DotLottie | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const lottieSrc = useMemo(() => publicAssetUrl(NOT_FOUND_LOTTIE_PATH), []);

  const renderConfig = useMemo(
    () => ({
      autoResize: true as const,
      devicePixelRatio: Math.min(
        2,
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
      ),
    }),
    [],
  );

  const dotLottieRefCallback = useCallback((instance: DotLottie | null) => {
    setDotLottie(instance);
  }, []);

  useEffect(() => {
    if (dotLottie) {
      setLoadFailed(false);
    }
  }, [dotLottie]);

  useEffect(() => {
    if (!dotLottie) return;

    const play = () => {
      dotLottie.setLoop(true);
      dotLottie.play();
    };

    if (dotLottie.isLoaded) {
      play();
      return;
    }

    dotLottie.addEventListener("ready", play);
    dotLottie.addEventListener("load", play);
    return () => {
      dotLottie.removeEventListener("ready", play);
      dotLottie.removeEventListener("load", play);
    };
  }, [dotLottie]);

  useEffect(() => {
    if (!dotLottie) return;

    const onLoadError = () => {
      setLoadFailed(true);
    };

    dotLottie.addEventListener("loadError", onLoadError);
    return () => dotLottie.removeEventListener("loadError", onLoadError);
  }, [dotLottie]);

  const wrapperStyle = useMemo(
    () =>
      ({
        aspectRatio: `${INTRINSIC_WIDTH} / ${INTRINSIC_HEIGHT}`,
        maxWidth: maxWidthPx,
        width: "100%",
      }) as const,
    [maxWidthPx],
  );

  if (loadFailed) {
    return (
      <figure
        className={cn("mx-auto grid w-full place-items-center rounded-lg bg-white/5", className)}
        style={wrapperStyle}
        aria-labelledby={fallbackCaptionId}
        role="img"
      >
        <figcaption id={fallbackCaptionId} className="text-sm text-white/70">
          Mascot animation could not load.
        </figcaption>
      </figure>
    );
  }

  return (
    <figure
      className={cn("mx-auto w-full", className)}
      style={wrapperStyle}
      aria-label={MASCOT_LABEL}
      role="img"
    >
      <DotLottieReact
        src={lottieSrc}
        loop
        autoplay
        useFrameInterpolation
        layout={{ fit: "contain", align: [0.5, 0.5] }}
        renderConfig={renderConfig}
        dotLottieRefCallback={dotLottieRefCallback}
        className="size-full max-h-full"
        aria-hidden
      />
    </figure>
  );
}
