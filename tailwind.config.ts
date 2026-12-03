import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      white: "#FFFFFF",
      ink: "#18181B",
      coral: "#F2836B",
      // Preflight reads colors.gray.400 for input placeholders. The value is an ink tint.
      // Do not add a colour named "base": it overrides the text-base font-size utility.
      gray: {
        400: "rgba(24, 24, 27, 0.55)",
      },
    },
    ringColor: {
      DEFAULT: "#18181B",
    },
    ringOffsetColor: {
      DEFAULT: "#FFFFFF",
    },
    ringOpacity: {
      DEFAULT: "0.35",
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
