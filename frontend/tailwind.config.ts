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
        cream: "#FAF9F6",
        whatsapp: "#25D366",
        "whatsapp-dark": "#1EB954",
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Inter"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
      },
      keyframes: {
        "bubble-drift-a": {
          "0%, 100%": { transform: "translate3d(0px, 0px, 0px)" },
          "33%": { transform: "translate3d(6px, -10px, 0px)" },
          "66%": { transform: "translate3d(-5px, -4px, 0px)" },
        },
        "bubble-drift-b": {
          "0%, 100%": { transform: "translate3d(0px, 0px, 0px)" },
          "40%": { transform: "translate3d(-7px, -8px, 0px)" },
          "75%": { transform: "translate3d(5px, 6px, 0px)" },
        },
        "bubble-drift-c": {
          "0%, 100%": { transform: "translate3d(0px, 0px, 0px)" },
          "50%": { transform: "translate3d(4px, 9px, 0px)" },
        },
        "soft-pulse": {
          "0%, 100%": { opacity: "0.45", transform: "scale(1)" },
          "50%": { opacity: "0.15", transform: "scale(1.06)" },
        },
        "sheet-up": {
          "0%": { opacity: "0", transform: "translateY(24px) scale(0.98)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
      },
      animation: {
        "drift-a": "bubble-drift-a 11s ease-in-out infinite",
        "drift-b": "bubble-drift-b 14s ease-in-out infinite",
        "drift-c": "bubble-drift-c 17s ease-in-out infinite",
        "soft-pulse": "soft-pulse 3.6s ease-in-out infinite",
        "sheet-up": "sheet-up 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards",
      },
    },
  },
  plugins: [],
};

export default config;
