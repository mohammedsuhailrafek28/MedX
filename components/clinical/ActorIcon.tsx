import type { ActorKind } from "@/lib/clinical-ui";

const actorLabel: Record<ActorKind, string> = {
  doctor: "Doctor",
  pharmacist: "Pharmacist",
  agent: "MedX agent",
  system: "System",
};

/**
 * Small restrained line-art glyph indicating who/what produced a real trace
 * or audit event. Hand-authored inline SVG (no icon package dependency),
 * matching the existing inline-SVG convention used by the Federation
 * hospital-network diagram. Purely cosmetic — never a data source.
 */
export function ActorIcon({ kind, className = "" }: { kind: ActorKind; className?: string }) {
  return (
    <span
      role="img"
      aria-label={actorLabel[kind]}
      title={actorLabel[kind]}
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
    >
      <ActorGlyph kind={kind} />
    </span>
  );
}

function ActorGlyph({ kind }: { kind: ActorKind }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (kind === "doctor") {
    return (
      <svg {...common}>
        <path d="M8 3v6a4 4 0 0 0 8 0V3" />
        <path d="M8 3H6.5M15.5 3H17" />
        <path d="M20 9v2.5a8 8 0 0 1-16 0V9" />
        <circle cx="19" cy="17" r="2.4" />
      </svg>
    );
  }

  if (kind === "pharmacist") {
    return (
      <svg {...common}>
        <rect x="3.5" y="9.5" width="17" height="7" rx="3.5" transform="rotate(-35 12 13)" />
        <path d="M9.2 15.8 14.8 10.2" />
      </svg>
    );
  }

  if (kind === "agent") {
    return (
      <svg {...common}>
        <rect x="4" y="8" width="16" height="11" rx="3" />
        <path d="M12 8V4.5" />
        <circle cx="12" cy="3" r="1.1" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="13.2" r="1.1" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="13.2" r="1.1" fill="currentColor" stroke="none" />
        <path d="M8.5 16.7h7" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M3.5 12h4l2-6 4 12 2-6h4.5" />
    </svg>
  );
}
