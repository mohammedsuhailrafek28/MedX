"use client";

import { motion } from "framer-motion";
import { useReducedMotionSafe } from "@/lib/motion";

/**
 * Hero visual: a clinician's hand reaching toward a distributed-intelligence
 * "hand" built from network nodes — human judgment and federated learning
 * approaching each other without touching. Deliberately abstract/geometric
 * (capsule fingers, node-and-line fingers) rather than a literal anatomical
 * or painterly reproduction. See CLAUDE.md section 5.
 *
 * Both index fingers stop short of a shared point (450,297); the gap itself
 * — closed only by the pulse of light between them — carries the "human
 * judgment meets machine intelligence" idea.
 */
export function HandNetworkVisual({ className = "" }: { className?: string }) {
  const reduced = useReducedMotionSafe();

  const humanFingers = [
    { base: [195, 450], angle: -55, length: 90, width: 30 },
    { base: [215, 445], angle: -25, length: 115, width: 27 },
    { base: [245, 440], angle: -5, length: 135, width: 26 },
    { base: [275, 438], angle: 15, length: 145, width: 26 },
    { base: [305, 435], angle: 38, length: 175, width: 28 },
  ];

  const networkFingers = [
    { base: [705, 450], angle: 55, tip: [778.7, 398.4], mid: [741.8, 424.2] },
    { base: [685, 445], angle: 25, tip: [733.6, 340.8], mid: [709.3, 392.9] },
    { base: [655, 440], angle: 5, tip: [666.8, 305.5], mid: [660.9, 372.8] },
    { base: [625, 438], angle: -15, tip: [587.5, 297.9], mid: [606.3, 367.9] },
    { base: [595, 435], angle: -38, tip: [487.3, 297.1], mid: [541.1, 366.1] },
  ];

  const meetingPoint = [450, 297];

  return (
    <svg
      viewBox="0 0 900 560"
      role="img"
      aria-label="A clinician's hand reaching toward a network of connected learning nodes, the two almost touching."
      className={className}
    >
      <defs>
        <radialGradient id="medx-hand-palm" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#3a4a5c" />
          <stop offset="100%" stopColor="#1c2733" />
        </radialGradient>
        <radialGradient id="medx-hand-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8fe3ff" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#2563eb" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Clinician hand: forearm, palm, five capsule fingers reaching up-right. */}
      <g fill="url(#medx-hand-palm)" stroke="rgba(143,227,255,0.14)" strokeWidth="1">
        <rect x="128" y="452" width="150" height="150" rx="46" transform="rotate(-8 203 452)" />
        <rect x="168" y="392" width="180" height="118" rx="46" />
        {humanFingers.map((finger, index) => (
          <rect
            key={`human-finger-${index}`}
            x={finger.base[0] - finger.width / 2}
            y={finger.base[1] - finger.length}
            width={finger.width}
            height={finger.length}
            rx={finger.width / 2}
            transform={`rotate(${finger.angle} ${finger.base[0]} ${finger.base[1]})`}
          />
        ))}
      </g>

      {/* Network hand: mirrored palm cluster with node-and-line fingers. */}
      <g stroke="rgba(125,211,252,0.55)" strokeWidth="1.5" fill="none">
        {networkFingers.map((finger, index) => (
          <path
            key={`network-finger-line-${index}`}
            d={`M ${finger.base[0]} ${finger.base[1]} L ${finger.mid[0]} ${finger.mid[1]} L ${finger.tip[0]} ${finger.tip[1]}`}
          />
        ))}
        <path d="M 705 450 L 685 445 L 655 440 L 625 438 L 595 435" strokeOpacity="0.4" />
      </g>
      <g fill="#bfe9ff">
        {networkFingers.map((finger, index) => (
          <g key={`network-finger-nodes-${index}`}>
            <circle cx={finger.base[0]} cy={finger.base[1]} r={4} />
            <circle cx={finger.mid[0]} cy={finger.mid[1]} r={3} fillOpacity="0.85" />
            <circle
              cx={finger.tip[0]}
              cy={finger.tip[1]}
              r={index === 4 ? 6 : 4.5}
              fill={index === 4 ? "#8fe3ff" : "#bfe9ff"}
            />
          </g>
        ))}
      </g>

      {/*
        Data-update particles travelling along the two outermost/index
        fingers. Always rendered (never conditionally omitted) so server and
        client markup match regardless of the viewer's reduced-motion
        preference, which SSR cannot know; only the `transition` timing
        branches on `reduced`, collapsing the animation to a static,
        invisible first frame instead of removing the nodes.
      */}
      <g fill="#8fe3ff">
        <motion.circle
          r={3}
          animate={{
            cx: [595, 541.1, 487.3],
            cy: [435, 366.1, 297.1],
            opacity: reduced ? [0, 0, 0] : [0, 1, 0],
          }}
          transition={{ duration: reduced ? 0 : 2.4, repeat: reduced ? 0 : Infinity, repeatDelay: 0.8, ease: "easeInOut" }}
        />
        <motion.circle
          r={2.5}
          animate={{
            cx: [625, 606.3, 587.5],
            cy: [438, 367.9, 297.9],
            opacity: reduced ? [0, 0, 0] : [0, 1, 0],
          }}
          transition={{
            duration: reduced ? 0 : 2.6,
            repeat: reduced ? 0 : Infinity,
            repeatDelay: 1.4,
            delay: reduced ? 0 : 0.6,
            ease: "easeInOut",
          }}
        />
      </g>

      {/* Meeting point: soft pulse in the gap the two hands do not close. */}
      <motion.circle
        cx={meetingPoint[0]}
        cy={meetingPoint[1]}
        r={46}
        fill="url(#medx-hand-glow)"
        animate={reduced ? undefined : { opacity: [0.55, 0.9, 0.55], scale: [1, 1.08, 1] }}
        transition={reduced ? undefined : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx={meetingPoint[0]} cy={meetingPoint[1]} r={4} fill="#eaf7ff" />
    </svg>
  );
}
