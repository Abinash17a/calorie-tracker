/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#286B4F",
          pressed: "#1F553E",
          soft: "#E8F2EC",
        },
        app: {
          background: "#F7F8F5",
          surface: "#FFFFFF",
          secondary: "#EFF2ED",
        },
        content: {
          primary: "#17231C",
          secondary: "#66736A",
          tertiary: "#929C94",
        },
      },
    },
  },
  plugins: [],
};
