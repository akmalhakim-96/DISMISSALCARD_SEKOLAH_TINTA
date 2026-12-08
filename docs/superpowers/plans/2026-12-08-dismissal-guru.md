# App Dismissal Guru — Pelan Pelaksanaan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman guru `/guru/` (snap/taip plat → Group N → WhatsApp) yang membaca plat yang diisi ibu bapa dalam portal Dismissal Card.

**Architecture:**
- Laman statik GitHub Pages.
- Semua data melalui Apps Script web app sedia ada (`Code.gs`):
  - Lajur PLAT dalam tab MURID.
  - Tab baru PLAT GURU dan LOG DISMISSAL.
- Gemini dipanggil dari Apps Script; kuncinya dalam Script Properties.
- Halaman guru dikawal oleh kunci rahsia dalam hash link (`#k=`).

**Tech Stack:** HTML/CSS/JS biasa (tiada build), Google Apps Script, Gemini API (`generateContent`), Playwright + mock Node untuk ujian.

**Spec:** `docs/superpowers/specs/2026-12-08-dismissal-guru-design.md`

## Global Constraints
- Tiada nama murid sebenar, kunci, atau PDF murid dalam repo. Fixture menggunakan nama/plat palsu.
- `GURU_KEY` dan `GEMINI_KEY` hanya dalam Script Properties.
- Model Gemini lalai ialah `gemini-2.5-flash`, boleh ditukar melalui Script Property `GEMINI_MODEL`.
- Plat: normal = huruf besar A–Z0–9 sahaja, 2–12 aksara, mesti ada sekurang-kurangnya satu digit. Maksimum 5 plat per murid.
- Saiz group: 5–20, lalai 10 (`CONFIG.groupSize`).
- Teks portal dalam en/ms/ar. Teks halaman guru dalam BM sahaja (seperti prototaip).
- POST ke Apps Script tanpa header Content-Type (elak preflight CORS), seperti `admin.html`.

## Review Focus
1. Plat ditaip dengan ruang/sengkang/huruf kecil (`vlh-522`) mesti sepadan dengan `VLH522`. Diuji dalam Task 1 (normPlat) dan Task 3 (padanan).
2. Ibu bapa yang sudah simpan kad sebelum ciri ini (wallet tanpa `plat`): Kad Saya mesti menunjukkan "belum ada plat" dan boleh menambahnya. Diuji dalam Task 2.
3. Link guru tanpa kunci atau dengan kunci lama: skrin "Buka link melalui OSC", tanpa data. Diuji dalam Task 3.
4. Gemini tiada kunci atau ralat 429: mesej "Sila taip plat" dan app tidak tergantung. Diuji dalam Task 1 (mock UrlFetch) dan Task 3.
5. Plat yang sama dalam MURID dan PLAT GURU: data ibu bapa diutamakan. Diuji dalam Task 3.

---

### Task 1: Apps Script backend

**Files:** Modify `apps-script/Code.gs`. Test: `scratchpad/gs-guru.js` (mock Node, tidak dikomit).

**Interfaces — Produces:**
- `normPlat(s) -> string` (key) dan `cantikPlat(key) -> string` (`VLH 522`).
- `doGet` lookup dan `semak=1` → tambah `plat: [pretty…]` pada murid utama dan setiap `adik`.
- `doPost` tindakan awam, dijalankan **sebelum** semakan kata laluan admin:
  - `{action:'plat', ic, kod, plat?:string[]}` → `{ok, plat:[pretty]}`.
    - Tulis ke semua baris dengan kod yang sama.
    - Lajur PLAT dicipta jika tiada.
    - Ralat: `notfound`, `busy`, `bad` (plat tidak sah), `max`.
- Tindakan guru `{action, k, …}`; kunci salah → `{ok:false,error:'nokey'}` (had 30 salah / 10 min → `locked`):
  - `guruData` → `{ok, size, murid:[{id:'m'+row, plat:[key], nama, kelas}], guru:[{id, plat:key, nama, kelas, tarikh}]}`.
    `nama` = NAMA KAD jika ada, jika tidak NAMA.
  - `guruPlat {op:'add', rows:[{plat,nama,kelas}]} | {op:'update', id, plat, nama, kelas} | {op:'del', id}` → `{ok, guru:[…]}`.
  - `bacaPlat {images:[base64 jpeg ≤5]}` → `{ok, plates:[key|'']}`; ralat `nokeyai`, `rate`, `ai`.
  - `groupSave {group:{id, number, text, plat:[pretty]}}` → `{ok, groups}`.
    - Disimpan dengan nombor yang diberi; `id` sama diabaikan (idempotent).
  - `groupHariIni` → `{ok, groups:[{id, number, sentAt, text, plat}]}`.
- Tab baru (dicipta jika tiada):
  - `PLAT GURU`: `PLAT | NAMA | KELAS | DITAMBAH | ID`.
  - `LOG DISMISSAL`: `TARIKH | MASA | GROUP | KERETA | PLAT | MESEJ | ID`.
    Baris > 30 hari dipadam (sekali sehari).
- `simpanConfig` simpan `groupSize` (clamp 5–20, lalai 10).
- Menu: `🔑 Jana link guru baru…`, `🤖 Tetapkan kunci Gemini…`, `🚗 Semak plat`.

**Langkah:**
- [ ] Tulis mock `gs-guru.js` (SpreadsheetApp, Properties, Cache, Lock, UrlFetchApp palsu) dengan ujian:
  - `normPlat(' vlh-522 ')==='VLH522'`, `normPlat('ABC')===''`.
  - `plat` dengan IC+kod betul menulis `VLH 522, JUE 8284` pada 2 baris sekod, dan tidak menyentuh baris lain.
  - `plat` dengan kod salah → `notfound`.
  - `guruData` dengan kunci salah → `nokey`; dengan kunci betul → tiada medan `ic`/`kod` dalam output.
  - `guruPlat add/update/del` berfungsi.
  - `bacaPlat` mock UrlFetch 200 → `plates`; 429 → `rate`; tiada kunci → `nokeyai`.
  - `groupSave` dua kali dengan id sama → 1 baris.
- [ ] Jalankan dan pastikan ujian gagal.
- [ ] Laksanakan dalam `Code.gs`.
- [ ] Jalankan `node gs-guru.js apps-script/Code.gs` dan pastikan semua PASS.
- [ ] Commit `feat(gs): plat ibu bapa + API guru + Gemini`.

### Task 2: Portal ibu bapa — isi & urus plat

**Files:** Modify `index.html`, `assets/i18n.js`. Test: `scratchpad/test15.js` (Playwright, mock API).

**Interfaces — Consumes:** `plat` dalam respons lookup/semak; POST `plat`.

- Paparan found:
  - Kotak `#platBox` sebelum `#mustF`, mengandungi cip plat dengan ×, input `#platIn` dan butang `#platAdd`.
  - Setiap tambah/buang terus POST `plat` dan memaparkan status Disimpan/Gagal.
  - `#btnSaveW` dikunci jika 0 plat, dengan petunjuk `platNeed`.
- Kad Saya:
  - Setiap kad ada butang mini `🚗 n`.
  - Kad tanpa plat menunjukkan amaran `wPlatNone`.
  - Butang membuka `<dialog id="platDlg">` dengan editor yang sama; plat dikongsi untuk semua kad sekod.
- `simpanKad` simpan `plat`. `semak` mengemas kini `plat`.
- Kunci i18n (en/ms/ar): `platTitle, platHint, platPh, platAdd, platNeed, platSaving, platSaved, platErr, platBad, platMax, platDup, wPlatNone, platDlgTitle, platDone`.

**Langkah:**
- [ ] Tulis ujian Playwright:
  - Selepas lookup tanpa plat, Simpan dikunci.
  - Tambah `vlh 522` memaparkan cip `VLH 522`, POST dihantar dengan `plat:['VLH 522']`, dan Simpan aktif.
  - Plat `ABC` ditolak (`platBad`).
  - Wallet lama tanpa plat menunjukkan `wPlatNone`, dan dialog boleh tambah plat.
  - Paparan `ar` tidak memaparkan kunci mentah.
- [ ] Jalankan dan pastikan ujian gagal.
- [ ] Laksanakan.
- [ ] Jalankan dan pastikan ujian PASS.
- [ ] Commit `feat(portal): ibu bapa isi & urus nombor plat`.

### Task 3: Halaman guru `/guru/`

**Files:** Create `guru/index.html`, `guru/manifest.webmanifest`. Test: `scratchpad/test16.js`.

**Interfaces — Consumes:** tindakan guru Task 1.

- Port UI prototaip (tab Imbas/Sejarah, dok input, slot, helaian Plat baru dengan adik-beradik, multi-gambar dan giliran, WhatsApp, salin, kosongkan).
- Tab Admin diganti dengan **Data**: Tambah pelajar, Import banyak (parser prototaip), senarai + cari.
  - Entri ibu bapa: baca sahaja, label "Ibu bapa".
  - Entri guru: Ubah/Padam.
  - Muat turun CSV.
- Kunci daripada `#k=` → `localStorage dg_key`. Tiada kunci atau `nokey` → skrin `#noKey`.
- Data: cache `localStorage dg_data`; dimuat semula setiap 2 min dan pada `visibilitychange`.
  Group hari ini dimuat semula setiap 20 s semasa tab Imbas aktif.
- Padanan: `kidsFor(key)` = murid ibu bapa yang `plat` mengandungi key; jika tiada, entri guru.
- Cari nama: input dengan ≥ 3 huruf dan tiada digit → cadangan (maks 6).
  Pilih → tambah ikut plat murid itu (semua adik-beradik), atau item nama sahaja jika tiada plat.
- Hantar: `wa.me` dibuka oleh pautan. `groupSave` dihantar di latar; jika gagal, simpan dalam `dg_pending` dan cuba semula semasa muat semula.

**Langkah:**
- [ ] Tulis ujian Playwright (mock API):
  - Tanpa kunci → `#noKey` kelihatan.
  - Taip `vlh-522` → 2 nama adik-beradik dalam senarai dan mesej `*Group 1*` dengan `1. …`, `2. …`.
  - Plat dalam MURID dan PLAT GURU → nama ibu bapa sahaja.
  - Plat tiada → helaian Plat baru → Simpan → POST `guruPlat add`.
  - Gambar (mock `bacaPlat` → `['VLH522']`) → ditambah.
  - `bacaPlat` error `rate` → status "taip plat".
  - Klik WhatsApp → POST `groupSave`, group seterusnya menjadi `Group 2`.
  - Cari "zey" → cadangan → tambah.
  - Tab Data: entri ibu bapa tiada butang Padam.
- [ ] Jalankan dan pastikan ujian gagal.
- [ ] Laksanakan.
- [ ] Jalankan dan pastikan ujian PASS.
- [ ] Commit `feat(guru): app Dismissal guru bersambung dengan plat ibu bapa`.

### Task 4: Admin, SW, dokumentasi

**Files:** Modify `admin.html` (select "Kereta setiap group"), `sw.js` (CACHE `dc-v11`; navigasi luar talian di bawah `/guru/` jatuh ke `guru/index.html`), `README.md` (bahagian Dismissal Guru + langkah pemilik), `VERSI.md` (v8).

- [ ] Ujian Playwright admin: nilai `groupSize` dihantar dalam `save`.
- [ ] Laksanakan.
- [ ] Jalankan semua ujian (`test15`, `test16`, `gs-guru`) dan pastikan semua PASS.
- [ ] Commit dan push.
