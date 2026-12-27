/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#12161F",
        "ink-soft": "#232A38",
        volt: "#FFB020",
        steel: "#3E7CB1",
        panel: "#F4F5F8",
        line: "#D7DBE3",
        muted: "#5B6472",
        good: "#1F9D63",
        bad: "#D6455A",
        warn: "#D68A00",
      },
      fontFamily: {
        display: ["'Space Grotesk'", "system-ui", "sans-serif"],
        body: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
