import type { Config } from "tailwindcss";

// Palette et tokens issus de la charte graphique MonBenef
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#10B981", dark: "#059669", light: "#D1FAE5", text: "#065F46" },
        secondary: { DEFAULT: "#F59E0B", dark: "#D97706", light: "#FEF3C7", text: "#92400E" },
        accent: "#3B82F6",
        danger: "#EF4444",
        app: "#F9FAFB",
        ink: { DEFAULT: "#111827", muted: "#6B7280", faint: "#9CA3AF" },
        line: "#E5E7EB",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      borderRadius: { btn: "12px", card: "16px", badge: "8px" },
      maxWidth: { app: "480px" },
    },
  },
  plugins: [],
};
export default config;
