// ABOUTME: Full-viewport animated radial gradient layer for hero or empty states.
// ABOUTME: Drives the gradient with requestAnimationFrame; optional breathing pulse and motion entrance.

import { motion } from "motion/react";
import type * as React from "react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export interface AnimatedGradientBackgroundProps {
  /**
   * Initial size of the radial gradient, defining the starting width.
   * @default 125
   */
  startingGap?: number;

  /**
   * Enables or disables the breathing animation effect.
   * @default false
   */
  breathing?: boolean;

  /**
   * Array of colors to use in the radial gradient.
   * Each color corresponds to a stop percentage in `gradientStops`.
   */
  gradientColors?: string[];

  /**
   * Array of percentage stops corresponding to each color in `gradientColors`.
   * The values should range between 0 and 100.
   */
  gradientStops?: number[];

  /**
   * Speed of the breathing animation.
   * Lower values result in slower animation.
   * @default 0.02
   */
  animationSpeed?: number;

  /**
   * Maximum range for the breathing animation in percentage points.
   * @default 5
   */
  breathingRange?: number;

  /** Additional inline styles for the gradient container. */
  containerStyle?: React.CSSProperties;

  /** Additional class names for the gradient container. */
  containerClassName?: string;

  /**
   * Additional top offset for the gradient container from the top for finer placement.
   * @default 0
   */
  topOffset?: number;
}

const DEFAULT_GRADIENT_COLORS = [
  "#0A0A0A",
  "#2979FF",
  "#FF80AB",
  "#FF6D00",
  "#FFD600",
  "#00E676",
  "#3D5AFE",
];

const DEFAULT_GRADIENT_STOPS = [35, 50, 60, 70, 80, 90, 100];

function buildRadialGradient({
  width,
  topOffset,
  gradientColors,
  gradientStops,
}: {
  width: number;
  topOffset: number;
  gradientColors: string[];
  gradientStops: number[];
}) {
  const gradientStopsString = gradientStops
    .map((stop, index) => `${gradientColors[index]} ${stop}%`)
    .join(", ");

  return `radial-gradient(${width}% ${width + topOffset}% at 50% 20%, ${gradientStopsString})`;
}

/**
 * Renders a customizable animated radial gradient with an optional breathing width pulse.
 */
export function AnimatedGradientBackground({
  startingGap = 125,
  breathing = false,
  gradientColors = DEFAULT_GRADIENT_COLORS,
  gradientStops = DEFAULT_GRADIENT_STOPS,
  animationSpeed = 0.02,
  breathingRange = 5,
  containerStyle = {},
  topOffset = 0,
  containerClassName = "",
}: AnimatedGradientBackgroundProps) {
  if (gradientColors.length !== gradientStops.length) {
    throw new Error(
      `gradientColors and gradientStops must have the same length. Received gradientColors length: ${gradientColors.length}, gradientStops length: ${gradientStops.length}`,
    );
  }

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!breathing) {
      if (containerRef.current) {
        containerRef.current.style.background = buildRadialGradient({
          width: startingGap,
          topOffset,
          gradientColors,
          gradientStops,
        });
      }
      return;
    }

    let animationFrame: number;
    let width = startingGap;
    let directionWidth = 1;

    const animateGradient = () => {
      if (width >= startingGap + breathingRange) directionWidth = -1;
      if (width <= startingGap - breathingRange) directionWidth = 1;

      width += directionWidth * animationSpeed;

      if (containerRef.current) {
        containerRef.current.style.background = buildRadialGradient({
          width,
          topOffset,
          gradientColors,
          gradientStops,
        });
      }

      animationFrame = requestAnimationFrame(animateGradient);
    };

    animationFrame = requestAnimationFrame(animateGradient);

    return () => cancelAnimationFrame(animationFrame);
  }, [
    startingGap,
    breathing,
    gradientColors,
    gradientStops,
    animationSpeed,
    breathingRange,
    topOffset,
  ]);

  return (
    <motion.div
      key="animated-gradient-background"
      initial={{
        opacity: 0,
        scale: 1.5,
      }}
      animate={{
        opacity: 1,
        scale: 1,
        transition: {
          duration: 2,
          ease: [0.25, 0.1, 0.25, 1],
        },
      }}
      className={cn("absolute inset-0 overflow-hidden", containerClassName)}
    >
      <div
        ref={containerRef}
        style={containerStyle}
        className="absolute inset-0 transition-transform"
      />
    </motion.div>
  );
}
