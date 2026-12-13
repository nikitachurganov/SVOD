import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { storyNameFromExport, toId } from 'storybook/internal/csf';
import ts from 'typescript';

// Only these modules belong to the public component catalogue.
export function componentStoryFiles(root) {
  const components = readdirSync(resolve(root, 'storybook/components'))
    .filter((name) => name.endsWith('.stories.tsx'))
    .map((name) => 'components/' + name);
  return ['catalog.stories.tsx', ...components];
}

function property(object, name) {
  if (!object || !ts.isObjectLiteralExpression(object)) return undefined;
  return object.properties.find((entry) => ts.isPropertyAssignment(entry) && entry.name.getText() === name)?.initializer;
}

function sourcePaths(expression) {
  if (!expression) return [];
  if (ts.isArrayLiteralExpression(expression)) return expression.elements.flatMap(sourcePaths);
  if (ts.isStringLiteral(expression)) {
    return [expression.text.startsWith('src/') ? expression.text : 'src/' + expression.text + '.tsx'];
  }
  if (ts.isCallExpression(expression) && expression.expression.getText() === 'ui' && ts.isStringLiteral(expression.arguments[0])) {
    return ['src/components/ui/' + expression.arguments[0].text + '.tsx'];
  }
  throw new Error('Путь компонента в Storybook должен быть строкой: ' + expression.getText());
}

export function collectStories(root) {
  const dir = resolve(root, 'storybook');
  const stories = {};
  for (const file of componentStoryFiles(root)) {
    const sourceFile = ts.createSourceFile(file, readFileSync(resolve(dir, file), 'utf8'), ts.ScriptTarget.Latest, true);
    const nodes = [...sourceFile.statements];
    const variables = nodes.filter(ts.isVariableStatement).flatMap((node) => [...node.declarationList.declarations]);
    let meta = nodes.find(ts.isExportAssignment)?.expression;
    if (meta && ts.isIdentifier(meta)) meta = variables.find((node) => node.name.getText() === meta.getText())?.initializer;
    if (meta && ts.isSatisfiesExpression(meta)) meta = meta.expression;
    const id = property(meta, 'id');
    if (!id || !ts.isStringLiteral(id)) throw new Error(file + ' needs a stable Storybook id');

    const title = property(meta, 'title');
    if (!title || !ts.isStringLiteral(title)) throw new Error(file + ' needs a component title');
    const ownedSources = property(property(meta, 'parameters'), 'sourceFiles');
    for (const node of nodes.filter(ts.isVariableStatement)) {
      if (!node.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)) continue;
      for (const { name, initializer } of node.declarationList.declarations) {
        const refs = initializer && ts.isCallExpression(initializer) && initializer.expression.getText() === 'example'
          ? initializer.arguments[0]
          : ownedSources;
        const storyName = storyNameFromExport(name.getText());
        const storyId = toId(id.text, storyName);
        stories[storyId] = { file: 'storybook/' + file, title: title.text, docsId: id.text + '--docs', name: property(initializer, 'name')?.text ?? storyName, sources: sourcePaths(refs) };
      }
    }
  }
  return stories;
}
