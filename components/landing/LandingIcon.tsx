export type LandingIconKind =
  | "detect"
  | "review"
  | "learn"
  | "verify"
  | "federate"
  | "improve"
  | "trace"
  | "override"
  | "lineage"
  | "sentinel"
  | "replay";

/**
 * Small restrained line-art glyph set for the landing page's How-It-Works
 * and Proof cards. Hand-authored inline SVG (no icon package dependency),
 * matching the existing convention in components/clinical/ActorIcon.tsx.
 */
export function LandingIcon({ kind, className = "" }: { kind: LandingIconKind; className?: string }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };

  switch (kind) {
    case "detect":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.6-4.6" />
        </svg>
      );
    case "review":
      return (
        <svg {...common}>
          <rect x="5" y="3.5" width="14" height="17" rx="2.2" />
          <path d="M9 3.5V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v.5" />
          <path d="M8.5 12l2.2 2.2L15.5 9.5" />
        </svg>
      );
    case "learn":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="2.1" />
          <circle cx="18" cy="6" r="2.1" />
          <circle cx="12" cy="18" r="2.1" />
          <path d="M7.7 7.3 10.5 16.3" />
          <path d="M16.3 7.3 13.5 16.3" />
          <path d="M8 6h8" />
        </svg>
      );
    case "verify":
    case "sentinel":
      return (
        <svg {...common}>
          <path d="M12 3 5 6v5.2c0 4.4 3 7.7 7 8.8 4-1.1 7-4.4 7-8.8V6l-7-3Z" />
          <path d="M9 12l2.1 2.1L15.5 9.5" />
        </svg>
      );
    case "federate":
      return (
        <svg {...common}>
          <circle cx="6" cy="5.5" r="1.9" />
          <circle cx="6" cy="18.5" r="1.9" />
          <circle cx="18" cy="12" r="2.2" />
          <path d="M7.6 6.2 16 11" />
          <path d="M7.6 17.8 16 13" />
        </svg>
      );
    case "improve":
      return (
        <svg {...common}>
          <path d="M3.5 16.5 9 11l4 4 7.5-7.5" />
          <path d="M15.5 7h5v5" />
        </svg>
      );
    case "trace":
      return (
        <svg {...common}>
          <path d="M3 12h4l2-7 4 14 2-7h6" />
        </svg>
      );
    case "override":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
          <path d="M9 8.5l2 2 4-4" />
        </svg>
      );
    case "lineage":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="2.3" />
          <circle cx="18" cy="18" r="2.3" />
          <circle cx="18" cy="6" r="2.3" />
          <path d="M8 6.5C11 7.5 13.5 9.5 15.7 11.7" />
          <path d="M15.7 6h.3" />
          <path d="M18 8.3v7.4" />
        </svg>
      );
    case "replay":
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 1 1 2.6 5.9" />
          <path d="M4 12V7" />
          <path d="M4 12h5" />
        </svg>
      );
    default:
      return null;
  }
}
