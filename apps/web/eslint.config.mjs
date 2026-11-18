import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    files: ["app/**/*.tsx", "src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute > JSXExpressionContainer > :matches(ArrowFunctionExpression, FunctionExpression)",
          message: "Объявите именованную функцию до JSX и передайте ссылку на неё.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/shared/ui/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute > JSXExpressionContainer > :matches(ArrowFunctionExpression, FunctionExpression)",
          message: "Объявите именованную функцию до JSX и передайте ссылку на неё.",
        },
        {
          selector: "JSXOpeningElement[name.name=/^(p|button|input|select|textarea|h[1-4]|a)$/]",
          message: "Используйте соответствующий примитив из shared/ui.",
        },
      ],
    },
  },
  globalIgnores([".next/**", "next-env.d.ts"]),
]);
