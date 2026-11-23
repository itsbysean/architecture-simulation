import { isBuiltin } from 'node:module';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

const allowed: Record<string, string[]> = {
  contract: ['ajv', '@noble/hashes'],
  engine: ['@architecture-simulation/contract'],
  viewer: ['@architecture-simulation/contract', '@architecture-simulation/engine'],
  builder: ['@architecture-simulation/contract', '@architecture-simulation/engine', '@architecture-simulation/viewer'],
  cli: ['@architecture-simulation/contract', '@architecture-simulation/engine', '@architecture-simulation/builder']
};
const forbiddenGlobals = new Set(['window', 'document', 'HTMLElement', 'Worker', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Date', 'performance', 'process', 'Buffer', 'setTimeout', 'setInterval', 'globalThis', 'require']);

export function violations(source: string, file: string, module: string, packageRoot: string): string[] {
  const failures: string[] = [];
  const core = module === 'contract' || module === 'engine';
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const checkImport = (specifier: string): void => {
    if (module === 'viewer' && specifier.startsWith('virtual:')) {
      const fileName = basename(file);
      if ((specifier === 'virtual:architecture-simulation-model' && fileName === 'main.ts') || (specifier === 'virtual:architecture-simulation-worker' && ['main.ts', 'offline.ts'].includes(fileName))) return;
      failures.push(`forbidden virtual asset in viewer: ${specifier}`); return;
    }
    if (module === 'viewer' && specifier === '@architecture-simulation/engine' && basename(file) !== 'worker.ts') { failures.push('Engine execution must stay in the Worker entry.'); return; }
    if (specifier.startsWith('.')) {
      const target = relative(packageRoot, resolve(dirname(file), specifier));
      if (target === '..' || target.startsWith(`..${sep}`)) failures.push(`relative import escapes ${module}: ${specifier}`);
    } else if (isBuiltin(specifier)) {
      if (core || module === 'viewer') failures.push(`Node import in ${module}: ${specifier}`);
    } else if (!allowed[module]?.some(name => specifier === name || specifier.startsWith(`${name}/`))) {
      failures.push(`forbidden dependency in ${module}: ${specifier}`);
    }
  };
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) checkImport(node.moduleSpecifier.text);
    if (ts.isImportEqualsDeclaration(node)) failures.push('import-equals is forbidden');
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) checkImport(node.argument.literal.text);
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteral(argument)) checkImport(argument.text);
      else failures.push('dynamic import must have a literal specifier');
    }
    if (core && ts.isIdentifier(node) && forbiddenGlobals.has(node.text)) failures.push(`forbidden global in ${module}: ${node.text}`);
    const forbiddenMath = module === 'engine' ? ['random', 'log', 'log1p', 'exp', 'sqrt', 'sin', 'cos', 'tan', 'pow'] : ['random'];
    if (core && ((ts.isPropertyAccessExpression(node) && node.expression.getText(ast) === 'Math' && forbiddenMath.includes(node.name.text)) || (ts.isElementAccessExpression(node) && node.expression.getText(ast) === 'Math' && ts.isStringLiteral(node.argumentExpression) && forbiddenMath.includes(node.argumentExpression.text)))) failures.push('Host random/transcendental math is forbidden');
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return failures;
}
