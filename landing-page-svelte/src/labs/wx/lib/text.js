/** Numbers with the separators of the page's language, also in browsers without that locale. @param {number} v @param {string} lang */
export const nf = (v, lang, d = 0) => v.toLocaleString(lang === 'es' ? 'es-CR' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }).replace(/\s| /g, lang === 'es' ? '.' : ',');
