/**
 * Checks src/shared/survey-logic/surveyLogic.ts against the cases shared with the backend
 * (backend/tests/fixtures/survey_logic_cases.json). Run: npm run test:logic (Node ≥ 22.18).
 */
import { readFileSync } from 'node:fs';
import { deepStrictEqual } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { conditionUsage, shownFieldIds, surveyPath, type LogicPage, type Condition } from '../src/shared/survey-logic/surveyLogic.ts';

interface Case {
  name: string;
  pages: LogicPage[];
  answers: Record<string, unknown>;
  path: string[];
  ending: string | null;
  shown: string[];
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { cases } = JSON.parse(
  readFileSync(join(root, 'backend/tests/fixtures/survey_logic_cases.json'), 'utf8'),
) as { cases: Case[] };

let failed = 0;
for (const c of cases) {
  const path = surveyPath(c.pages, c.answers);
  const gotPath = path.pages.map((i) => c.pages[i].id);
  const gotEnding = path.ending === null ? null : c.pages[path.ending].id;
  const gotShown = [...shownFieldIds(c.pages, c.answers)].sort();
  const problems: string[] = [];
  if (JSON.stringify(gotPath) !== JSON.stringify(c.path)) problems.push(`path ${JSON.stringify(gotPath)}`);
  if (gotEnding !== c.ending) problems.push(`ending ${gotEnding}`);
  if (JSON.stringify(gotShown) !== JSON.stringify([...c.shown].sort())) problems.push(`shown ${JSON.stringify(gotShown)}`);
  if (problems.length) {
    failed += 1;
    console.error(`✗ ${c.name}: ${problems.join('; ')}`);
  } else {
    console.log(`✓ ${c.name}`);
  }
}
if (failed) {
  console.error(`${failed} of ${cases.length} cases failed`);
  process.exit(1);
}
console.log(`All ${cases.length} cases passed`);

const sources = [
  { id: 'a', type: 'yesNo' }, { id: 'b', type: 'yesNo' },
  { id: 'text', type: 'shortText' }, { id: 'score', type: 'number' },
];
const yes: Condition = { fieldId: 'a', operator: 'eq', value: 'yes' };
const other = { ...yes, fieldId: 'b' };
const branch = (...conditions: Condition[]) => ({ target: 'page-2', conditions });
deepStrictEqual([...conditionUsage([
  branch(yes),
  { ...branch(yes), target: 'end' },
  branch({ ...yes, value: 'no' }),
  branch(other),
  branch({ ...yes, operator: 'neq' }),
  branch(yes, other),
  branch(other, yes),
  { ...branch(other, yes), match: 'any' },
  { ...branch(yes), match: 'any' },
  branch({ ...yes, value: '' }),
  branch({ ...yes, value: '' }),
], sources).duplicates], [1, 6, 7, 8]);
deepStrictEqual([...conditionUsage([
  branch({ ...yes, fieldId: 'text', value: ' Да ' }),
  branch({ ...yes, fieldId: 'text', value: 'да' }),
  branch({ ...yes, fieldId: 'score', value: '3.0' }),
  branch({ ...yes, fieldId: 'score', value: '3' }),
  branch({ ...yes, operator: 'empty' }),
  branch({ ...yes, operator: 'empty', value: '' }),
], sources).duplicates], [1, 3, 5]);

const no = { ...yes, value: 'no' };
const pending = { ...yes, value: '' };
const group = conditionUsage([branch(yes, pending)], sources);
deepStrictEqual([group.isUsed(yes), group.isUsed(no), group.isUsed(other), group.isUsed(pending)], [true, false, false, false]);
deepStrictEqual([...conditionUsage([branch(yes, { ...yes })], sources).duplicates], [0]);
deepStrictEqual([...conditionUsage([{ ...branch(yes, no), match: 'any' }, branch(yes)], sources).duplicates], [1]);
const shared = { ...yes };
const combined = conditionUsage([branch(yes), branch(shared, other)], sources);
deepStrictEqual([...combined.duplicates], []);
deepStrictEqual(combined.repeated.has(shared), true);
deepStrictEqual(conditionUsage([branch(no)], sources).isUsed(yes), false);
console.log('✓ duplicate transition checks');
