# Code Review & Rancangan Arsitektur — ATMScope

Dokumen ini ditulis sebelum kode dibuat dan diperbarui setiap kali keputusan berubah. Isinya keputusan desain, risiko, dan aturan yang harus dipenuhi setiap PR.

## 1. Use case

**ATMScope**: alat perencanaan jaringan ATM untuk bank fiktif "Bank Contoh" di Jakarta. Pertanyaan bisnis yang dijawab:

> Mesin mana yang dipertahankan, direlokasi, di-upgrade ke CRM, atau ditambah unitnya, dan di mana lokasi baru yang paling berpotensi?

| Mode | Isi |
|---|---|
| Network | Ringkasan rekomendasi, filter jenis/lokasi, daftar mesin urut prioritas, detail mesin dengan alasan rekomendasi, radius overlap 500 m, jangkauan jalan kaki |
| Opportunities | Grid permintaan, kandidat whitespace berperingkat, detail kandidat dengan jarak ke mesin/cabang terdekat dan jangkauan jalan kaki |

Bahasa: tombol EN/ID di header. Setiap kunjungan baru selalu dimulai dalam EN; pilihan ID disimpan di URL (`?lang=id`), tidak di browser.

## 2. Data

Semua data adalah **data contoh** yang dibuat oleh `scripts/generate-sample-data.mjs` (deterministik, seed tetap). CI menjalankan ulang generator dan gagal kalau hasilnya berbeda dari file yang di-commit, jadi data tidak bisa diedit manual tanpa jejak.

| File | Isi |
|---|---|
| `machines.geojson` (62) | jenis ATM/CDM/CRM, lokasi (cabang/off-site), jam operasi, transaksi per hari, porsi setoran, availability 30 hari, status |
| `branches.geojson` (8) | KC/KCP sebagai konteks |
| `demand.geojson` (840 heksagon, sisi 600 m) | skor permintaan sintetis 0–100 |

**Sengaja tidak ada**: level kas, jadwal pengisian, rute cash-in-transit. Data tersebut bisa dipakai untuk merencanakan perampokan, jadi hanya boleh ada di versi internal yang memakai login. Ada test yang gagal kalau field bernama `cash`, `replenish`, atau `cit` masuk ke data.

## 3. Analisis

Semua analisis berupa fungsi murni di `src/lib/analysis.ts` dengan unit test. Ambang batasnya ada di satu objek `RULES` supaya terlihat, bisa diuji, dan bisa didiskusikan dengan tim bisnis.

| Analisis | Aturan |
|---|---|
| Utilisasi | transaksi per hari ÷ median jaringan; rendah < 0,6, tinggi > 1,3 |
| Overlap | jumlah mesin lain dalam 500 m (haversine) |
| Relokasi | mesin off-site, utilisasi rendah, dan ≥ 2 tetangga dalam 500 m. Mesin di kantor cabang tidak pernah direlokasi |
| Tambah unit | utilisasi > 1,65 |
| Upgrade ke CRM | jenis ATM, porsi setoran ≥ 35%, utilisasi ≥ 1 |
| Pertahankan | selain di atas, dengan alasan yang jujur: normal, ramai tapi belum perlu tambah unit, atau sepi tapi tidak ada mesin pengganti di dekatnya |
| Whitespace | heksagon dengan skor ≥ 55 tanpa mesin dalam 400 m (±5 menit jalan kaki), dipilih rakus dengan jarak antar-kandidat ≥ 1,5 km, maksimal 8 |
| Jangkauan jalan kaki | Mapbox Isochrone API (5 atau 10 menit), lalu dihitung mesin dan rata-rata/puncak permintaan di dalam poligon |

Whitespace memakai jarak garis lurus sebagai saringan cepat untuk semua sel. Isochrone (jarak jalan sebenarnya) hanya dihitung untuk titik yang dipilih. Ini sengaja: 840 panggilan API per kunjungan tidak masuk akal.

## 4. Skalabilitas

### 4.1 Struktur

```
src/app/                    routing dan layout saja
src/components/map/         satu-satunya tempat yang import mapbox-gl
src/components/planner/     panel, daftar, detail (React murni)
src/i18n/                   en.ts (sumber), id.ts (bertipe Dictionary), provider
src/lib/analysis.ts         aturan bisnis, fungsi murni
src/lib/datasets/           schema zod + NetworkDataProvider
src/lib/isochrone.ts        klien Isochrone dengan cache
src/lib/url-state.ts        state ↔ query string
scripts/                    generator data contoh
```

Aturan "planner tidak import `mapbox-gl`" ditegakkan ESLint (`no-restricted-imports`). Mengganti peta ke MapLibre atau ArcGIS Maps SDK hanya menyentuh `components/map/`.

### 4.2 Data provider

Komponen hanya mengenal interface `NetworkDataProvider.load()`. Sekarang implementasinya `sampleProvider` (file statis). Untuk data asli, tambahkan `apiProvider` yang membaca API internal berotentikasi; tidak ada komponen yang berubah.

### 4.3 Rendering

| Keputusan | Alasan |
|---|---|
| Semua titik dan heksagon adalah GeoJSON source + layer, bukan `Marker` DOM | Dirender di GPU; tetap ringan sampai puluhan ribu fitur |
| Pilihan dan sorotan memakai `feature-state` | Tidak perlu `setData` ulang untuk perubahan visual |
| Mode Network/Opportunities mengganti visibility/paint layer | Peta tidak dibuat ulang saat ganti mode |
| `mapbox-gl` di-load lewat `next/dynamic` | ±1 MB library tidak memblokir render panel |

Batas yang diketahui: overlap dan whitespace saat ini O(n²) di browser. Itu wajar untuk ratusan mesin. Di atas ±5.000 mesin, pindahkan perhitungan ke server/batch (atau pakai indeks spasial seperti H3/KDBush) dan sajikan hasilnya lewat provider. Data permintaan berskala nasional sebaiknya menjadi vector tiles (Mapbox Tilesets).

### 4.4 Bahasa

- `en.ts` adalah sumber kunci. `id.ts` diketik sebagai `Dictionary`, jadi kunci yang hilang atau berlebih membuat typecheck gagal.
- Test memastikan kedua kamus punya kunci yang sama, tidak ada string kosong, dan placeholder (`{n}`, `{pct}`) sama per kunci.
- Angka diformat dengan `Intl.NumberFormat` sesuai bahasa (`1.234` vs `1,234`).
- Menambah bahasa ketiga: satu file kamus + satu entri di `LANGS`.

## 5. Keamanan

### 5.1 Token Mapbox

| Aturan | Status |
|---|---|
| Hanya public token (`pk.*`) di browser; `sk.*` ditolak oleh `getMapboxConfig` | Diterapkan + test |
| Token dari `NEXT_PUBLIC_MAPBOX_TOKEN`, tidak di-hardcode; `.env*` di-gitignore | Diterapkan |
| Token berbeda untuk Preview dan Production, masing-masing dengan URL restriction | Didokumentasikan (dilakukan pemilik akun) |
| Scope minimum: `styles:read`, `styles:tiles`, `fonts:read` (Isochrone tidak butuh scope tambahan) | Didokumentasikan |
| gitleaks di setiap PR/push; CI memeriksa bundle tidak mengandung `sk.` | Diterapkan |

Token `pk.*` memang terlihat di DevTools; itu desain Mapbox. Pertahanannya adalah URL restriction dan scope minimum.

### 5.2 Pemakaian API (biaya dan penyalahgunaan)

| Risiko | Mitigasi |
|---|---|
| Klik beruntun memicu banyak panggilan Isochrone | Debounce 250 ms; respons di-cache per (koordinat 4 desimal, menit), maks 50 entri |
| Kegagalan (mis. 429) ikut ter-cache | Tidak: entri yang gagal dihapus dari cache (ada test) |
| Respons API tak terduga | Divalidasi zod sebelum dipakai |

### 5.3 Aplikasi

| Risiko | Mitigasi |
|---|---|
| XSS dari data | Tidak ada `innerHTML`/`Popup.setHTML`; semua teks lewat React |
| Data rusak | Schema zod: rentang koordinat Jakarta, enum jenis/lokasi/status, id unik, batas jumlah fitur |
| URL state dimanipulasi | Setiap parameter divalidasi terhadap daftar nilai yang diizinkan; nilai asing dibuang (ada test) |
| Header | CSP (`worker-src blob:`, `connect-src *.mapbox.com`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` |
| Dependensi | Dependabot mingguan; `npm audit --audit-level=high` di CI |
| GitHub Actions | `permissions: contents: read` default; hanya job preview yang menulis komentar PR; production terkunci di environment `production` |

## 6. CI/CD

```
PR ke main
  └─ pipeline.yml → ci.yml
       ├─ quality: install → data reproducible → lint → typecheck → test → build → cek bundle → audit
       └─ secret-scan: gitleaks
     └─ preview: vercel pull/build/deploy --prebuilt → URL dikomentari di PR

Push ke main
  └─ pipeline.yml → ci.yml (sama)
     └─ production (environment "production"): vercel pull/build --prod/deploy --prebuilt --prod
```

- Deploy lewat Actions, bukan Git integration Vercel (`vercel.json`: `git.deploymentEnabled: false`), jadi tidak ada deploy tanpa CI hijau dan tidak ada deploy ganda.
- `vercel build` + `deploy --prebuilt`: artefak yang diuji sama dengan yang dideploy.
- Vercel CLI dijalankan dengan `npx vercel@69` (major dikunci), tidak masuk `devDependencies` karena membawa puluhan dependensi yang memicu audit.
- PR dari fork tidak mendapat secret, jadi berhenti setelah CI.

## 7. Aksesibilitas dan desain

Tema: **Gelap ala Mapbox**. Peta dasar vektor `dark-v11` penuh layar, panel slate gelap mengambang di kiri (desktop) atau di bawah peta (mobile), aksen biru Mapbox `#4264FB` untuk interaksi.

| Token | Nilai | Catatan kontras |
|---|---|---|
| Panel | `#0F172A` (95% + blur tipis di desktop) | dasar semua pasangan di bawah |
| Teks utama / sekunder / muted | `#F1F5F9` / `#CBD5E1` / `#94A3B8` | 12,0:1 / 12,0:1 / 7,0:1 |
| Aksen (tombol aktif) | `#4264FB`, teks putih | 4,7:1; hover `#314CCD` (6,9:1) |
| Aksen sebagai teks | `#8DA2FD` | 7,4:1. `#4264FB` tidak dipakai untuk teks (3,8:1) |
| Border kontrol | `#64748B` | 3,75:1 (non-teks ≥ 3:1) |
| Rekomendasi | relokasi `#F7894A`, upgrade `#3BC9DB`, tambah unit `#B197FC`, pertahankan `#CBD5E1` | ≥ 7:1 terhadap panel |

- Di peta, titik memakai outline gelap `#0F172A` dan seleksi memakai outline putih, sehingga tetap terbaca di peta dasar gelap maupun citra satelit. Warna tidak pernah jadi satu-satunya sinyal: setiap rekomendasi punya label di legenda, daftar, dan detail.
- Heksagon permintaan memakai kuning `#FACC15` agar tidak tertukar dengan oranye relokasi; kandidat whitespace biru aksen dengan nomor putih.
- Kamera peta diberi padding kiri 440 px di desktop, jadi titik yang dipilih tidak tersembunyi di balik panel.
- Peta (canvas WebGL) tidak bisa dinavigasi titik per titik dengan keyboard; daftar di panel adalah jalur keyboard yang setara.
- Tekstur grain (≤ 5% putih) hanya di header dan panel.
- `prefers-reduced-motion` dihormati untuk pergerakan kamera.
- Nama aplikasi tetap ATMScope dan logo Mapbox tidak dipakai di UI aplikasi; logo dan atribusi Mapbox hanya ada di peta, sesuai ketentuan.

## 8. Temuan dan trade-off yang diterima

| # | Temuan | Keputusan |
|---|---|---|
| 1 | `script-src 'unsafe-inline'` di CSP | Diterima untuk v1; upgrade ke nonce lewat middleware |
| 2 | Actions di-pin ke major tag, belum commit SHA | Dependabot memperbarui; pin SHA sebelum dipakai tim |
| 3 | Ambang `RULES` dipilih untuk data contoh | Harus dikalibrasi dengan data asli dan disetujui tim bisnis |
| 4 | Outline Jakarta di generator kasar | Hanya untuk menjaga titik contoh di daratan, bukan batas administrasi |
| 5 | Overlap/whitespace O(n²) di browser | Cukup untuk ratusan mesin; jalur upgrade di §4.3 |
| 6 | Tanpa token, peta tidak tampil | Ditangani: pesan jelas, daftar dan analisis tetap berjalan |
| 7 | Akun Mapbox yang dipakai deploy menjawab semua tile raster (satelit, terrain) dengan HTTP 429; tile vektor normal | Peta dasar dipindah ke `dark-v11` (vektor). Satelit bisa diaktifkan lagi dengan mengganti `MAP_DEFAULTS.style` setelah masalah akun selesai |
| 8 | PR Dependabot tidak mendapat secret repo, jadi job preview selalu gagal | Job preview dilewati untuk PR Dependabot; upgrade versi mayor npm diabaikan Dependabot dan dikerjakan manual |

## 9. Checklist PR

- [ ] Tidak ada token, `.env`, atau kredensial di diff (gitleaks lulus)
- [ ] `npm run check` lulus
- [ ] `src/components/planner/` tidak import `mapbox-gl`
- [ ] Data contoh diubah lewat generator, bukan manual
- [ ] Tidak ada field kas/pengisian/rute CIT di data publik
- [ ] Teks UI baru ada di `en.ts` dan `id.ts`
- [ ] Tidak ada teks dari data yang dirender lewat `innerHTML`/`setHTML`
- [ ] Perubahan UI: screenshot sebelum/sesudah dilampirkan

## 10. Hasil verifikasi lokal

- lint, typecheck, 27 test, build: lulus
- `npm audit`: 0 kerentanan
- `actionlint`: lulus
- UI dicek di 1440 px dan 390 px (EN dan ID), tanpa scroll horizontal, tanpa error console
- Peta dicek di deploy preview dan production Vercel: titik, heksagon, kandidat, cincin 500 m, dan jangkauan jalan kaki (Isochrone API) tampil
