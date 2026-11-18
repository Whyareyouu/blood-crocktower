import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../apps/web/', import.meta.url));
const ts = createRequire(join(web, 'package.json'))('typescript');

const files = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);

  return entry.isDirectory() ? files(path) : /\.tsx?$/.test(path) && !path.endsWith('generated.ts') ? [path] : [];
});

const hook = (node) => {
  const expression = ts.isExpressionStatement(node) ? node.expression :
    ts.isVariableStatement(node) ? node.declarationList.declarations[0]?.initializer : undefined;

  return expression && ts.isCallExpression(expression) && ts.isIdentifier(expression.expression) && /^use[A-Z]/.test(expression.expression.text);
};

const callable = (node) => ts.isFunctionDeclaration(node) ||
  ts.isVariableStatement(node) && node.declarationList.declarations.some((declaration) => declaration.initializer && ts.isArrowFunction(declaration.initializer));

let failed = false;

for (const file of [...files(join(web, 'src')), ...files(join(web, 'app'))]) {
  const source = readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const positions = new Set();

  const visit = (node) => {
    if (ts.isSourceFile(node) || ts.isBlock(node)) {
      const statements = node.statements;
      for (let index = 0; index + 1 < statements.length; index++) {
        const current = statements[index], next = statements[index + 1];
        const separate = ts.isImportDeclaration(current) && !ts.isImportDeclaration(next) ||
          callable(current) || callable(next) || hook(current) && !hook(next);
        const gap = source.slice(current.end, next.getStart(ast));
        if (separate && !/\n[\t ]*\n/.test(gap)) positions.add(current.end);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(ast);
  if (!positions.size) continue;
  if (!process.argv.includes('--write')) {
    console.error(`Не хватает пустых строк: ${file}`);
    failed = true;
    continue;
  }

  let formatted = source;
  for (const position of [...positions].sort((a, b) => b - a)) {
    formatted = formatted.slice(0, position) + '\n\n' + formatted.slice(position);
  }

  writeFileSync(file, formatted);
}

if (failed) process.exitCode = 1;
