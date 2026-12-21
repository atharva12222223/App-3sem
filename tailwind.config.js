/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // High-contrast outdoor palette (PMSVY / civic-tech inspired)
        vendor: {
          50: "#fff7ed",
          100: "#ffedd5",
          200: "#fed7aa",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
          800: "#9a3412",
        },
        civic: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          600: "#1d4ed8",
          700: "#1e40af",
          800: "#1e3a8a",
          900: "#1e3a5f",
        },
        verified: {
          50: "#f0fdf4",
          100: "#dcfce7",
          500: "#16a34a",
          600: "#15803d",
          700: "#166534",
        },
      },
      fontSize: {
        // Larger base sizes for low-vision / outdoor readability
        "touch": ["1.125rem", { lineHeight: "1.6" }],
      },
      minHeight: {
        "touch-target": "48px",
      },
      scale: {
        98: "0.98",
      },
    },
  },
  plugins: [],
};
