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
        }
      },
      boxShadow: {
        glow: "0 24px 80px rgba(36, 149, 128, 0.18)",
        card: "0 18px 52px rgba(0, 0, 0, 0.28)"
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui"]
      }
    }
  },
  plugins: []
};

export default config;
