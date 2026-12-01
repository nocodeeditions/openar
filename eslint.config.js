import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "dist-server", "data", "public/runtime", "ressources", "node_modules", "src/vendor/**/*.js", "src/lib/okto.ts"] },
  js.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    extends: [...tseslint.configs.recommendedTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/consistent-type-imports": ["warn", { prefer: "type-imports", fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
    },
  },
  // Le cœur (src/) n'importe rien des thèmes ni des plugins : il les trouve à la construction (import.meta.glob,
  // src/sdk/themes.ts et src/sdk/plugins.ts). Un plugin n'importe du cœur que src/sdk/index.ts.
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["**/themes/**", "**/plugins/**"], message: "Le cœur ne dépend d'aucun thème ni plugin (voir src/sdk/)." }] }],
    },
  },
  {
    files: ["plugins/**/*.ts", "plugins/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ regex: "(^|/)src/(?!sdk/index\\.ts$)", message: "Un plugin n'utilise du cœur que src/sdk/index.ts." }] }],
    },
  },
  {
    linterOptions: { reportUnusedDisableDirectives: true },
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
);
