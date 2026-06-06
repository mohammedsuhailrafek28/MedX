"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/Badge";

const nodes = [
  { name: "Apollo", className: "left-[6%] top-[18%]" },
  { name: "AIIMS", className: "left-[8%] top-[62%]" },
  { name: "Fortis", className: "right-[8%] top-[18%]" },
  { name: "Mayo", className: "right-[8%] top-[62%]" }
];

export function HospitalNetworkMap() {
  return (
    <div className="surface relative min-h-[520px] overflow-hidden p-6 md:p-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(112,224,202,0.16),transparent_22rem)]" />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 900 520" role="img" aria-label="Hospital collaboration network">
        <motion.path
          d="M170 150 C320 160 410 245 450 260"
          stroke="rgba(112,224,202,0.52)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0, opacity: 0.2 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.4, ease: "easeOut" }}
        />
        <motion.path
          d="M170 360 C310 340 395 285 450 260"
          stroke="rgba(128,183,255,0.48)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0, opacity: 0.2 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.6, ease: "easeOut", delay: 0.08 }}
        />
        <motion.path
          d="M730 170 C620 190 535 235 450 260"
          stroke="rgba(240,185,104,0.46)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0, opacity: 0.2 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.5, ease: "easeOut", delay: 0.16 }}
        />
        <motion.path
          d="M730 360 C620 335 535 285 450 260"
          stroke="rgba(255,255,255,0.32)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0, opacity: 0.2 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.5, ease: "easeOut", delay: 0.22 }}
        />
      </svg>

      <div className="absolute left-1/2 top-1/2 z-10 w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-med-mint/30 bg-night/90 p-6 text-center shadow-glow">
        <Badge tone="mint">Global Model</Badge>
        <h2 className="mt-4 text-3xl font-black">Global Healthcare Model</h2>
        <div className="mt-5 grid gap-2 text-sm text-white/72">
          <p>Status: <strong className="text-med-mint">Healthy</strong></p>
          <p>Evidence: <strong className="text-white">Available</strong></p>
          <p>Privacy: <strong className="text-white">High</strong></p>
          <p>Explainability: <strong className="text-white">Enabled</strong></p>
          <p>Readiness: <strong className="text-white">Research Foundation</strong></p>
        </div>
      </div>

      {nodes.map((node, index) => (
        <motion.div
          key={node.name}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.18 + index * 0.08 }}
          className={`absolute z-10 w-[190px] rounded-xl border border-white/10 bg-panelSoft/95 p-5 shadow-card ${node.className}`}
        >
          <Badge tone="blue">Institution</Badge>
          <h3 className="mt-3 text-2xl font-black">{node.name}</h3>
          <p className="mt-2 text-sm leading-6 text-white/65">Patient data remains local.</p>
        </motion.div>
      ))}
    </div>
  );
}
