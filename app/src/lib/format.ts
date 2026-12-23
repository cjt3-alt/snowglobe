export function ago(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}
const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => (code === 'XX' ? null : (names.of(code) ?? code));
export const place = (r: { region: string | null; country: string }) => [r.region, countryName(r.country)].filter(Boolean).join(', ');
