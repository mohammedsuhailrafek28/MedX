"use client";

import { useReducedMotion, type Transition, type Variants } from "framer-motion";

/**
 * Shared MedX motion language: motion exists to explain state change
 * (workspace transitions, handoffs, evidence appearing), never as decoration.
 * See CLAUDE.md "Motion" and the Stitch clinical_precision_interface DESIGN.md.
 */
export const medxEase = {
  out: [0.16, 1, 0.3, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
};

export const medxDuration = {
  fast: 0.18,
  base: 0.32,
  slow: 0.48,
};

const instantTransition: Transition = { duration: 0 };

/**
 * Framer Motion animates via WAAPI/RAF, so the project's CSS
 * `@media (prefers-reduced-motion: reduce)` override (which targets
 * `animation-duration`/`transition-duration`) does not reach it. This hook
 * is the single source of truth Framer-driven components must use so
 * `prefers-reduced-motion: reduce` is honored consistently everywhere.
 */
export function useReducedMotionSafe(): boolean {
  return useReducedMotion() ?? false;
}

/** Fades content up into place. Use for evidence/findings appearing. */
export function fadeUpVariants(reduced: boolean): Variants {
  return {
    hidden: reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0 },
  };
}

/** Scales content in gently. Use for a newly active agent/card. */
export function scaleInVariants(reduced: boolean): Variants {
  return {
    hidden: reduced ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.97 },
    visible: { opacity: 1, scale: 1 },
  };
}

export function motionTransition(reduced: boolean, speed: keyof typeof medxDuration = "base"): Transition {
  if (reduced) return instantTransition;
  return { duration: medxDuration[speed], ease: medxEase.out };
}

/** Staggers a sequence of children (e.g. agents activating in event order). */
export function staggerContainer(reduced: boolean, stagger = 0.12): Variants {
  return {
    hidden: {},
    visible: {
      transition: reduced ? { staggerChildren: 0 } : { staggerChildren: stagger, delayChildren: 0.05 },
    },
  };
}
