import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18181B",
        mute: "#71717A",
        coral: "#F2836B",
        line: "#ECEAF2",
        canvas: "#FBF8FF",
      },
      boxShadow: {
        card: "0 4px 24px -4px rgba(24, 24, 27, 0.06)",
        cardHover: "0 8px 30px -4px rgba(24, 24, 27, 0.08)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
