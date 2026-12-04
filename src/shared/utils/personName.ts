/**
 * Checks that a first, last or middle name is a believable name, not a random set of signs.
 * The same rules are enforced by the server (backend/app/core/name_utils.py):
 * only letters, spaces, hyphens and apostrophes; starts and ends with a letter; at least two letters;
 * no sign doubled; no letter three times in a row; one word is written in one alphabet.
 * Returns the text of the problem, or undefined when the name is fine.
 */
export const personNameError = (raw: string | undefined | null): string | undefined => {
  const value = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!value) return undefined;
  if ((value.match(/\p{L}/gu) ?? []).length < 2) return 'Не менее двух букв';
  if (/[^\p{L} '’-]/u.test(value)) return 'Только буквы, пробел, дефис и апостроф';
  if (!/^\p{L}/u.test(value) || !/\p{L}$/u.test(value)) return 'Должно начинаться и заканчиваться буквой';
  if (/[ '’-]{2}/.test(value)) return 'Два знака подряд недопустимы';
  if (/(\p{L})\1\1/iu.test(value)) return 'Одна буква не может повторяться три раза подряд';
  const mixed = value.split(/[ '’-]/).some((word) => /\p{Script=Cyrillic}/u.test(word) && /\p{Script=Latin}/u.test(word));
  if (mixed) return 'Пишите каждое слово одним алфавитом: кириллицей или латиницей';
  return undefined;
};

/** The rule for an Ant Design form: an empty value is left to the «required» rule */
export const personNameRule = {
  validator: (_: unknown, value: string | undefined) => {
    const error = personNameError(value);
    return error ? Promise.reject(new Error(error)) : Promise.resolve();
  },
};
