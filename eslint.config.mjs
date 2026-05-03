import { fixupConfigRules, fixupPluginRules } from "@eslint/compat";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";

const eslintConfig = [
  ...fixupConfigRules(nextCoreWebVitals, nextTypescript),
  {
    plugins: {
      "@typescript-eslint": fixupPluginRules(tseslint.plugin),
    },
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
];

export default eslintConfig;
