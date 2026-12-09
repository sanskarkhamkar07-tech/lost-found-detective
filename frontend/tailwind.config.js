/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#030814",
          900: "#061024",
          800: "#0B1936",
          700: "#12264D",
        },
        electric: {
          500: "#2563EB",
          400: "#3B82F6",
          300: "#60A5FA",
        },
        cyan: {
          500: "#06B6D4",
          400: "#22D3EE",
          300: "#67E8F9",
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      boxShadow: {
        glow: "0 0 30px -8px rgba(34, 211, 238, 0.32)",
        "glow-blue": "0 0 36px -10px rgba(37, 99, 235, 0.45)",
      },
    },
  },
  plugins: [],
};

