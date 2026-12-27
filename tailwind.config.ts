import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        epo: {
          red: "#E30613",
          redDark: "#B80510",
          charcoal: "#1D252C",
          slate: "#2F3A44",
          blue: "#005A9C",
          blueLight: "#0072B5",
          ice: "#F2F6FA",
          surface: "#F5F7F9",
          border: "#DCE2E8",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
