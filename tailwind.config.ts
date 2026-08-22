import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#eef7f4",
        night: "#08110f",
        panel: "#101c19",
        panelSoft: "#152824",
        borderSoft: "#24423b",
        med: {
          mint: "#70e0ca",
          teal: "#1b8f7a",
          blue: "#80b7ff",
          amber: "#f0b968",
          rose: "#f38c96"
        },
        // MedX Clinical Intelligence design system (Stage 10 productization).
        // Light-mode clinical workspace palette — see CLAUDE.md sections 8-9
        // and the Stitch clinical_precision_interface DESIGN.md.
        clinical: {
          canvas: "#F2F8FC",
          surface: "#F9FCFD",
          frost: "#EAF2F7",
          ink: "#0B1728",
          navy: "#0B1728",
          blue: "#1D67E8",
          teal: "#087F75",
          critical: "#DC2626",
          warning: "#D97706",
          verified: "#15803D",
          muted: "#637386",
          border: "#D8E4EB"
        },
        // Dark cinematic palette — landing hero, Sentinel moment, etc.
        clinicalDark: {
          canvas: "#07121F",
          surface: "#121E2B",
          ink: "#E6EDF3",
          blue: "#2563EB",
          teal: "#0D9488"
        }
      },
      boxShadow: {
        glow: "0 24px 80px rgba(36, 149, 128, 0.18)",
        card: "0 18px 52px rgba(0, 0, 0, 0.28)",
        clinicalCard: "0 1px 2px rgba(11, 23, 40, 0.03), 0 8px 24px rgba(31, 68, 94, 0.05)",
        clinicalRaised: "0 16px 42px rgba(24, 60, 88, 0.10), 0 2px 8px rgba(11, 23, 40, 0.05)",
        clinicalOverlay: "0 30px 90px rgba(16, 45, 68, 0.16)"
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Geist", "ui-sans-serif", "system-ui"],
        clinical: ["var(--font-geist-sans)", "Geist", "ui-sans-serif", "system-ui"],
        clinicalMono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "ui-monospace", "monospace"]
      }
    }
  },
  plugins: []
};

export default config;
