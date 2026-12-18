/**
 * Mengubah tanda sukun standar Arab (U+0652 / ْ) menjadi sukun Mushaf Al-Qur'an (U+06E1 / ۡ).
 */
export function toQuranicSukun(text: string): string {
  if (!text) return text;
  return text.replace(/\u0652/g, '\u06E1');
}
