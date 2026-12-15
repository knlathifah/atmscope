import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", ".vercel/**", "node_modules/**", "next-env.d.ts"] },
  {
    files: ["src/components/planner/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "mapbox-gl", message: "Keep mapbox-gl inside src/components/map." }] },
      ],
    },
  },
];

export default config;
