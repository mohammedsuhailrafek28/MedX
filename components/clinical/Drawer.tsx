"use client";

import { useEffect, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { motionTransition, useReducedMotionSafe } from "@/lib/motion";

/**
 * Shared right-side sliding panel primitive: backdrop, Escape-to-close,
 * reduced-motion-safe slide-in. Used by EvidenceDrawer (technical proof) and
 * DecisionPanel (doctor/pharmacist decision surface) so both surfaces share
 * one interaction pattern instead of two bespoke overlay implementations.
 */
export function Drawer({
  open,
  onClose,
  label,
  widthClassName = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  widthClassName?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotionSafe();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={motionTransition(reduced, "fast")}
            className="absolute inset-0 bg-clinical-navy/45"
            onClick={onClose}
          />
          <motion.div
            initial={reduced ? { opacity: 0 } : { x: "100%" }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: "100%" }}
            transition={motionTransition(reduced, "base")}
            className={`absolute right-0 top-0 flex h-full w-full flex-col border-l border-clinical-border bg-clinical-surface shadow-clinicalOverlay ${widthClassName}`}
          >
            {children}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
