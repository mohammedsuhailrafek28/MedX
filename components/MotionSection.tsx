"use client";

import { motion } from "framer-motion";
import { useReducedMotionSafe } from "@/lib/motion";

export function MotionSection({
  children,
  className = ""
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.section
      initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.45, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.section>
  );
}
