import tseslint from "typescript-eslint";
export default [
  { ignores: ["dist/**", "release/**", "marketing/**", ".npm-cache/**"] },
  ...tseslint.configs.recommended,
];
