/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#F3F0EC",
        surface: "#FAF9F7",
        blush: "#E3C7C0",
        crimson: {
          50: "#FDF2F2",
          100: "#FDE3E3",
          500: "#D42A2F",
          600: "#C21F24",
          700: "#9E161B",
        },
        ink: {
          900: "#1C1C1C",
          700: "#4A4640",
          500: "#7A756E",
          400: "#9B958D",
        },
      },
      boxShadow: {
        soft: "0 20px 50px -18px rgba(45, 24, 22, 0.14)",
        card: "0 6px 24px -8px rgba(32, 24, 22, 0.08)",
        bag: "0 18px 34px -14px rgba(55, 20, 20, 0.25)",
      },
    },
  },
  plugins: [],
};
