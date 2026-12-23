// The service never loads the landing counter. The exclusion flag grants no access.
export const isExcluded = () => {
  try { return document.cookie.split('; ').includes('svod_internal=1'); }
  catch { return false; }
};
