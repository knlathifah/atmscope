## Perubahan

<!-- Apa yang berubah dan kenapa. -->

## Checklist (lihat docs/CODE_REVIEW.md §7)

- [ ] Tidak ada token, `.env`, atau kredensial di diff
- [ ] `npm run check` lulus lokal
- [ ] Komponen di `src/components/planner/` tidak import `mapbox-gl`
- [ ] Data baru lulus schema zod (`npm test`); data contoh diubah lewat `scripts/generate-sample-data.mjs`, bukan diedit manual
- [ ] Teks UI baru ada di `src/i18n/en.ts` dan `id.ts`
- [ ] Teks dari data tidak dirender lewat `innerHTML` / `Popup.setHTML`
- [ ] Perubahan UI: screenshot sebelum/sesudah dilampirkan
