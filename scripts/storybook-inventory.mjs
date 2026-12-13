import { relative, resolve } from 'node:path';
import ts from 'typescript';

function canRender(type) {
  return type.isUnion()
    ? type.types.some(canRender)
    : type.getCallSignatures().length > 0 || type.getConstructSignatures().length > 0;
}

export function collectComponents(root, stories) {
  const configPath = resolve(root, 'tsconfig.app.json');
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const { fileNames, options } = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const sources = new Set(Object.values(stories).flatMap((story) => story.sources.map((file) => resolve(root, file))));
  const files = fileNames.filter((file) => sources.has(resolve(file)));
  const program = ts.createProgram(files, options);
  const checker = program.getTypeChecker();

  return files.flatMap((file) => {
    const sourceFile = program.getSourceFile(file);
    const module = sourceFile && checker.getSymbolAtLocation(sourceFile);
    if (!module) return [];

    const source = relative(root, file).split('\\').join('/');
    const names = new Set();
    for (const exported of checker.getExportsOfModule(module)) {
      const symbol = (exported.flags & ts.SymbolFlags.Alias) ? checker.getAliasedSymbol(exported) : exported;
      const declaration = symbol.valueDeclaration;
      if (!declaration || declaration.getSourceFile() !== sourceFile) continue;

      const name = exported.name === 'default' ? symbol.name : exported.name;
      if (!/^[A-Z][a-zA-Z0-9]+$/.test(name) || /^[A-Z0-9]+$/.test(name)) continue;
      const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
      if (canRender(type)) names.add(name);
    }

    return [...names].sort().map((component) => ({ component, source }));
  }).sort((a, b) => a.source.localeCompare(b.source) || a.component.localeCompare(b.component));
}
