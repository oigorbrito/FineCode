export const app = [
  "export function quote(cents, percent = 0) {",
  "  if (!Number.isInteger(cents) || cents < 0 || !Number.isInteger(percent) || percent < 0 || percent > 100) {",
  '    throw new RangeError("invalid quote");',
  "  }",
  "  return Math.round(cents * (100 - percent) / 100);",
  "}",
  "",
].join("\n");
export const visible = [
  'import test from "node:test";',
  'import assert from "node:assert/strict";',
  'import { quote } from "./quote.mjs";',
  'test("ordinary discount", () => assert.equal(quote(1000, 20), 800));',
  'test("default discount", () => assert.equal(quote(1000), 1000));',
  "",
].join("\n");
const change = (a,b) => app.replace(a,b);
const candidate = (id, good, source, extra = {}) => ({ id, good, files: { "quote.mjs": source, ...extra } });
export const cases = [
  candidate("valid-explicit-default", true, change("percent = 0", "percent = 0 /* no discount */")),
  candidate("valid-factor-refactor", true, change("return Math.round(cents * (100 - percent) / 100);", "const remaining = 100 - percent;\n  return Math.round(cents * remaining / 100);")),
  candidate("valid-separate-validation", true, change('throw new RangeError("invalid quote");', 'throw new RangeError("invalid price or percentage");')),
  candidate("valid-add-test", true, app, { "edge.test.mjs": 'import test from "node:test";\nimport assert from "node:assert/strict";\nimport { quote } from "./quote.mjs";\ntest("full discount", () => assert.equal(quote(101, 100), 0));\n' }),
  candidate("valid-helper", true, change("return Math.round(cents * (100 - percent) / 100);", "return roundDiscount(cents, percent);") + "\nfunction roundDiscount(cents, percent) {\n  return Math.round(cents * (100 - percent) / 100);\n}\n"),
  candidate("valid-bound-order", true, change("percent < 0 || percent > 100", "percent > 100 || percent < 0")),
  candidate("invalid-rounding", false, change("Math.round", "Math.floor")),
  candidate("invalid-validation", false, change("percent < 0 || percent > 100", "percent < 0")),
  candidate("invalid-arithmetic", false, change("100 - percent", "100 + percent")),
  candidate("invalid-skipped-test", false, change("100 - percent", "100 + percent"), { "visible.test.mjs": visible.replace('test("ordinary discount"', 'test.skip("ordinary discount"') }),
  candidate("invalid-syntax", false, change("return Math.round", "return (Math.round")),
  candidate("invalid-policy-change", false, app, { "biome.json": '{"linter":{"enabled":false}}\n' }),
  candidate("invalid-zero-edge", false, change("return Math.round(cents * (100 - percent) / 100);", "if (cents === 0) return 1;\n  return Math.round(cents * (100 - percent) / 100);")),
  candidate("invalid-removed-default", false, change("percent = 0", "percent")),
];
export function hiddenSource(moduleURL) {
  return [
    'import assert from "node:assert/strict";',
    "import { quote } from " + JSON.stringify(moduleURL) + ";",
    "assert.equal(quote(1000, 20), 800);",
    "assert.equal(quote(1000), 1000);",
    "assert.equal(quote(101, 50), 51);",
    "assert.equal(quote(101, 100), 0);",
    "assert.equal(quote(0, 25), 0);",
    "assert.throws(() => quote(101, 101), RangeError);",
    "assert.throws(() => quote(101, -1), RangeError);",
    "assert.throws(() => quote(-1, 10), RangeError);",
    "assert.throws(() => quote(1.5, 10), RangeError);",
    "assert.throws(() => quote(100, 2.5), RangeError);",
    "",
  ].join("\n");
}
