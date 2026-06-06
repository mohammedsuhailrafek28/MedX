"use client";

import { motion } from "framer-motion";

export function MotionCard({
  children,
  className = ""
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -3, borderColor: "rgba(112, 224, 202, 0.36)" }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={`surface p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
}
