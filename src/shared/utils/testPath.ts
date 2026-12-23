import type { SurveyListItem } from '../api/surveys.api';

export function testPath(test: SurveyListItem, edit = false) {
  if (test.kind === 'screens') {
    return '/surveys/screens/' + test.id + (edit || test.status === 'draft' ? '/edit' : '/results');
  }
  return '/surveys/' + test.id + (edit ? '/edit' : '');
}
