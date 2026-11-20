import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../apps/web/", import.meta.url));
const ts = createRequire(join(web, "package.json"))("typescript");
const config = ts.readConfigFile(join(web, "tsconfig.json"), ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, web);
const layers = ["app", "pages", "widgets", "features", "entities", "shared"];
const normalized = (path) => path.split(sep).join("/");
const files = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? files(path) : /\.tsx?$/.test(path) ? [path] : [];
});
const source = join(web, "src");
const sources = [...files(source), ...files(join(web, "app"))];
const graph = new Map();
const clients = [];
const errors = [];
function location(path) {
  const parts = normalized(relative(source, path)).split("/");
  return { layer: parts[0], slice: parts[1], parts };
}
for (const file of sources) {
  const name = normalized(relative(web, file));
  const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const current = location(file);
  const inspect = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(ast);
      if (/^(?:React\.)?use(?:Memo|Callback)$/.test(callee)) {
        errors.push(`${name}: используйте React Compiler вместо ручной мемоизации`);
      }
      if (['useQuery','useMutation','useInfiniteQuery'].includes(callee) && ts.isVariableDeclaration(node.parent) && !ts.isObjectBindingPattern(node.parent.name)) {
        errors.push(`${name}: результат TanStack Query нужно деструктурировать`);
      }
    }
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) {
      errors.push(`${name}: функции объявляются стрелочными`);
    }
    if (ts.isJsxAttribute(node) && node.initializer && ts.isJsxExpression(node.initializer)) {
      const expression = node.initializer.expression;
      if (expression && (ts.isArrowFunction(expression) || ts.isFunctionExpression(expression))) {
        errors.push(`${name}: функция объявлена внутри JSX-атрибута`);
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast);
      if (name !== "src/shared/ui/table/table.tsx" && /^(table|caption|colgroup|col|thead|tbody|tfoot|tr|th|td)$/.test(tag)) {
        errors.push(`${name}: используйте Table из shadcn/ui вместо ${tag}`);
      }
      const fieldComponents = { input: "input", select: "select", textarea: "textarea" };
      if (Object.hasOwn(fieldComponents, tag) && name !== `src/shared/ui/${fieldComponents[tag]}/${fieldComponents[tag]}.tsx`) {
        errors.push(`${name}: используйте поле shadcn/ui вместо ${tag}`);
      }
      if (current.layer !== 'shared' && /^(p|button|input|select|textarea|h[1-4]|a|form)$/.test(tag)) {
        errors.push(`${name}: используйте UI-примитив вместо ${tag}`);
      }
    }
    ts.forEachChild(node, inspect);
  };
  inspect(ast);
  if (ast.statements.some((node) => ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression) && node.expression.text === "use client")) clients.push(file);
  const dependencies = [];
  for (const node of ast.statements) {
    if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) || !node.moduleSpecifier) continue;
    const specifier = node.moduleSpecifier.text;
    if (specifier.endsWith('.json') && /(?:catalog|docs\/rules)/i.test(specifier)) {
      errors.push(`${name}: клиент получает каталог только через серверный API`);
    }
    if (specifier.startsWith('@/')) errors.push(`${name}: используйте алиас слоя вместо @/`);
    const resolved = ts.resolveModuleName(specifier, file, options, ts.sys).resolvedModule?.resolvedFileName;
    const target = resolved && resolve(resolved);
    if (!target || !resolve(target).startsWith(resolve(source) + sep)) continue;
    const destination = location(target);
    const from = layers.indexOf(current.layer), to = layers.indexOf(destination.layer);
    const sameSlice = current.layer === destination.layer && current.slice === destination.slice;
    if (from >= 0 && (to < from || (to === from && !sameSlice && !["app", "shared"].includes(current.layer)))) {
      errors.push(`${name}: запрещён импорт ${specifier} по направлению FSD`);
    }
    if (!sameSlice && ["pages", "widgets", "features", "entities"].includes(destination.layer) && destination.parts.length > 3) {
      errors.push(`${name}: импорт ${specifier} обходит публичный API слайса`);
    }
    const typeOnly = ts.isImportDeclaration(node)
      ? node.importClause?.isTypeOnly
      : node.isTypeOnly;
    if (!typeOnly) dependencies.push(target);
  }
  graph.set(file, dependencies);
}
for (const client of clients) {
  const visited = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    visited.add(file);
    if (/\.server\.tsx?$/.test(file) || /\/shared\/api\/server\.ts$/.test(normalized(file))) {
      errors.push(`${normalized(relative(web, client))}: серверный модуль ${normalized(relative(web, file))} попал в клиентский граф`);
    }
    for (const dependency of graph.get(file) ?? []) visit(dependency);
  }
  visit(client);
}
assert.equal(errors.length, 0, errors.join("\n"));
assert.ok(readFileSync(join(web, "pages/README.md"), "utf8").includes("Pages Router"));
console.log(`Архитектура web проверена: ${sources.length} модулей, ${clients.length} клиентских границ.`);
