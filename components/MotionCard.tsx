"use client";

import { motion } from "framer-motion";
import { useReducedMotionSafe } from "@/lib/motion";

export function MotionCard({
  children,
  className = ""
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.div
      whileHover={reduced ? undefined : { y: -3, borderColor: "rgba(112, 224, 202, 0.36)" }}
      transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}
      className={`surface p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
}
