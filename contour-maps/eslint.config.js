import js from "@eslint/js";
import globals from "globals";

export default [
    { ignores: ["vendor/**", "data/**"] },
    js.configs.recommended,
    {
        files: ["src/**/*.js"],
        languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: globals.browser },
    },
    {
        files: ["tests/**/*.js", "scripts/**/*.mjs", "*.config.js"],
        languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: globals.node },
    },
];
