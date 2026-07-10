import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        mint: "#8FF0D6",
        "mint-dark": "#5FD9B8",
        yellow: "#FFC93C",
        ink: "#1A1A1A",
      },
      fontFamily: {
        sans: ["ui-rounded", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
