const SPECIAL: Record<string, string> = { ß: 'ss', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', æ: 'ae', Æ: 'AE', œ: 'oe', ı: 'i', ð: 'd', þ: 'th' };
/** Strips accents: "Chamonix-Mont-Blanc", "Großarl" -> "Grossarl". */
export const fold = (s: string) =>
  s.replace(/[ßøØłŁđĐæÆœıðþ]/g, (c) => SPECIAL[c] ?? c).normalize('NFKD').replace(/\p{M}/gu, '');
export const words = (s: string) => fold(s).toLowerCase().replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
