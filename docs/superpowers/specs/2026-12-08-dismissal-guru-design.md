# Reka bentuk: App Dismissal Guru (WhatsApp) bersambung dengan Dismissal Card

Tarikh: 8 Dis 2026 · Status: **draf, menunggu kelulusan**

## 1. Tujuan dan sebab

Sekolah Tinta menggunakan group WhatsApp semasa dismissal. Cikgu mengumpul nama murid
mengikut kereta yang sampai (Group 1 ≈ 10 nama, Group 2, …) dan menghantarnya ke group WhatsApp.
Prototaip app "Dismissal" sudah wujud sebagai artifact Claude
(claude.ai/code/artifact/9bc5ae2a-…). Ia membenarkan cikgu taip plat atau snap gambar plat,
memaparkan nama murid, dan membuka WhatsApp dengan mesej siap.

Masalah prototaip itu:
- Data plat → murid disimpan dalam cloud Claude dan diisi oleh admin/cikgu sendiri.
- Ia tidak bersambung dengan Dismissal Card.

Pemilik mahu:
- **WhatsApp kekal** sebagai saluran hantar, kerana pemilik suka cara group WhatsApp.
- App dipindah ke **GitHub** (repo dan domain yang sama dengan Dismissal Card).
- **Ibu bapa sendiri mengisi nombor plat** dalam portal Dismissal Card, dan boleh menambah atau
  menukarnya bila-bila masa (cth kereta mak saudara hari ini), supaya bila cikgu taip/snap plat,
  nama murid terus keluar.
- Cikgu buka app melalui **OSC** (portal khas guru) dan terus guna, **tanpa PIN**.

Kejayaan: semasa dismissal, cikgu snap/taip plat → nama keluar → tekan hantar → WhatsApp terbuka
dengan mesej "*Group N*" siap. Cikgu tidak perlu menaip nama murid lagi, kerana plat datang
daripada ibu bapa.

## 2. Matlamat / bukan matlamat / anti-matlamat

**Matlamat**
- Halaman guru `dismissal.sekolahtinta.my/guru/` yang meniru aliran prototaip:
  - Tab Imbas, Sejarah dan Data.
  - Taip plat, ambil satu gambar, pilih banyak gambar.
  - Slot group (saiz ditetapkan admin) dan baris giliran untuk group seterusnya.
  - Pratonton mesej, butang hijau WhatsApp (`wa.me/?text=`), salin mesej, kosongkan group.
  - Sejarah group yang dihantar hari ini, dengan butang "Hantar semula".
- Portal ibu bapa: langkah isi plat sebelum "Simpan ke Kad Saya", serta urus plat (tambah/buang)
  dalam Kad Saya.
- Plat disimpan dalam Google Sheet MURID melalui Apps Script yang sama.
- Baca gambar plat dengan Gemini (AI Google). Kunci API disimpan dalam Script Properties,
  bukan dalam repo.

**Bukan matlamat**
- Bukan pengganti WhatsApp. Tiada skrin penerima, tiada notifikasi dalam app.
- Plat tidak dicetak pada kad, kerana plat boleh berubah dan kad tidak perlu dicetak semula.
- Tiada scan QR pada kad (cadangan lama ditangguhkan).
- "Urus admin" (lulus permintaan admin) prototaip tidak dibawa, kerana akses dikawal oleh link
  rahsia. Tetapan sekolah/saiz group dipindah ke admin.html.

**Anti-matlamat** (gagal walaupun "berfungsi")
- Kunci Gemini atau data murid masuk ke repo awam.
- Senarai nama murid boleh dicapai oleh sesiapa yang meneka URL.
- Ibu bapa boleh mengubah plat anak orang lain.
- Cikgu terpaksa log masuk / masukkan PIN setiap kali.

## 3. Kekangan

- Laman statik GitHub Pages. Semua data melalui Apps Script web app sedia ada (`doGet`/`doPost`).
- Repo awam: tiada nama murid sebenar, tiada kunci, tiada PDF murid.
- Apps Script mempunyai kuota (UrlFetch ~20k/hari) dan latency 1–3 s.
- Gemini percuma mempunyai had kadar. Gambar kereta dihantar ke Google untuk dibaca.
- Cikgu guna phone (Android/iPhone) di kawasan menunggu, mungkin dengan internet perlahan.

## 4. Pendekatan yang dipertimbang

| | Pendekatan | Kebaikan | Kelemahan |
|---|---|---|---|
| **1 ✅ dipilih** | GitHub + Sheet + Gemini (melalui Apps Script) | Bersambung dengan portal; ketepatan baca plat setara prototaip; kunci rahsia | Gambar dihantar ke Google; pemilik perlu buat kunci Gemini sekali |
| 2 | GitHub + OCR dalam phone (Tesseract) | Tiada kunci, gambar tidak keluar phone | Selalu salah baca (silau, condong); cikgu banyak betulkan |
| 3 | Kekal artifact Claude | Baca gambar kekal | Tidak pasti boleh sambung ke Sheet sekolah; plat ibu bapa mungkin tak sampai |

Pemilik memilih **1**.

## 5. Reka bentuk

### 5.1 Akses tanpa PIN (keputusan pemilik + cadangan saya)
Pemilik tidak mahu PIN. Halaman guru ialah fail awam, jadi tanpa apa-apa kunci sesiapa yang
tahu URL boleh menarik senarai nama + plat.

**Cadangan saya:** pautan rahsia, di mana link dalam OSC mengandungi kunci panjang,
cth `dismissal.sekolahtinta.my/guru/#k=8f3K…` (≥ 24 aksara rawak).
- Cikgu hanya tekan link dalam OSC, tanpa menaip apa-apa.
- Kunci disimpan dalam Script Properties `GURU_KEY`. Apps Script menolak semua panggilan guru
  tanpa kunci yang betul.
- Kunci disimpan dalam `localStorage` phone selepas kali pertama, jadi ikon "Add to Home Screen"
  juga berfungsi.
- Menu Sheet: "🔑 Jana link guru baru…" menukar kunci dan memaparkan link baru untuk ditampal ke
  OSC. Link lama terus mati, berguna jika link bocor.
- `#` (hash) digunakan supaya kunci tidak dihantar ke GitHub/log pelayan.

### 5.2 Data dalam Sheet MURID
- Lajur baru **PLAT** dalam tab MURID, dikesan dengan regex
  `/^(PLAT|NO\.? PLAT|NOMBOR PLAT|PLATE|CAR PLATE)$/`. Ia dicipta automatik jika tiada.
- Format: senarai plat dipisah koma, dinormalkan sebagai huruf besar tanpa ruang untuk padanan
  (`keyOf`), dan dipaparkan cantik (`VLH 522`).
- Maksimum 5 plat per murid.
- Plat ialah milik **keluarga**. Bila ibu bapa mengubah plat pada satu kad, semua murid
  dengan Kod Khas yang sama (adik-beradik yang sudah disatukan) dikemas kini serentak.
- Admin juga boleh menaip/mengubah lajur PLAT terus dalam Sheet.

### 5.3 Portal ibu bapa (`index.html`)
- Dalam paparan "found", **sebelum** butang "Simpan ke Kad Saya":
  - Kotak "Nombor plat kereta yang mengambil murid" dengan senarai plat sedia ada (cip ×) dan
    input + butang Tambah.
  - Butang Simpan dikunci sehingga ada ≥ 1 plat.
  - Plat yang sudah ada dalam Sheet dimuat dan dipaparkan.
- Kad Saya: setiap kad ada "🚗 Plat kereta (n)", yang dibuka untuk tambah/buang.
  - Nota: "Orang lain akan ambil hari ini? Tambah plat kereta mereka di sini."
  - Tiada tamat tempoh automatik; ibu bapa buang sendiri. *(keputusan saya; boleh tambah
    "sementara/hari ini sahaja" kemudian jika diminta)*
- Simpan plat memanggil `doPost {action:'plat', ic, kod, plat:[...]}`.
  - Apps Script semak IC+Kod seperti lookup biasa (had cubaan sama), kemudian tulis ke semua
    baris dengan kod yang sama.
- Teks dalam 3 bahasa (en/ms/ar) melalui `i18n.js`.
- Plat tidak dicetak pada PDF.

### 5.4 Halaman guru (`guru/index.html`)
- Rupa dan aliran disalin daripada prototaip (header biru, tab pil, slot kuning, plat hitam,
  bar WhatsApp hijau, dok input di atas papan kekunci).
- Logo = logo PWA bulat sedia ada.
- Tab: **Imbas**, **Sejarah**, **Data**.
- Semasa dibuka:
  - `GET ?action=guruData&k=…` mengembalikan `{size, students:[{plat:[...], nama, kelas}]}`
    (tiada IC, tiada kod).
  - Data disimpan dalam memori + `localStorage`, dan dimuat semula setiap 2 minit dan bila
    tab kembali aktif, supaya plat baru ibu bapa cepat sampai.
- Padanan plat dibuat dalam phone (pantas, tanpa tunggu rangkaian).
- Nama murid dalam mesej menggunakan NAMA KAD (nama pendek) jika ada, jika tidak NAMA.
- **Plat tiada dalam data (masukkan manual, sama seperti sistem lama):**
  - **Taip plat yang tiada**: helaian "Plat baru" terus terbuka.
    - Isi Nama pelajar + Kelas.
    - "+ Tambah adik-beradik" untuk lebih seorang.
    - Tekan **Simpan & tambah**. Murid masuk ke group dan disimpan ke tab Sheet **PLAT GURU**
      (plat, nama, kelas, tarikh), supaya kali seterusnya plat itu terus dikenali oleh semua cikgu.
    - "Tambah tanpa nama" dan "Batal" dikekalkan.
  - **Dari gambar**: plat yang dibaca diisi ke kotak input untuk disemak, seperti sistem lama.
    - Jika AI tersalah baca, cikgu betulkan.
    - Jika plat memang tiada, tekan Tambah, dan helaian "Plat baru" terbuka.
  - **Pilih banyak gambar**: plat yang tiada ditanda oren dalam senarai, dengan butang
    "Isi nama & kelas".
  - **Cari nama**: kotak input juga menerima nama murid (≥ 3 huruf), dan cadangan nama keluar.
    Berguna bila kereta tiada plat berdaftar atau plat tidak jelas.
    *(tambahan saya)*
- **Tab Data** (ganti tab Admin lama; semua cikgu dengan link boleh guna):
  - **Tambah pelajar**: plat + nama + kelas, seperti borang lama.
  - **Import banyak sekaligus**: format sama seperti sistem lama, iaitu baris plat diikuti baris
    nama + kelas, atau Excel (Plat, Nama, Kelas), dengan pratonton sebelum import.
  - **Senarai data**: semua plat dengan carian.
    - Plat daripada ibu bapa (Sheet MURID) ditanda "Ibu bapa" dan hanya boleh dilihat.
    - Plat yang dimasukkan cikgu (PLAT GURU) boleh diubah/dipadam.
  - Muat turun CSV.
  - Jika plat yang sama kemudian diisi oleh ibu bapa, data ibu bapa diutamakan.
- **Gambar:**
  - Phone kecilkan ke ≤ 1400 px JPEG 0.85, kemudian
    `POST {action:'bacaPlat', k, images:[base64…]}` (≤ 5 per panggilan).
  - Apps Script memanggil Gemini (`gemini-2.5-flash` atau setara semasa) dengan prompt yang sama
    seperti prototaip dan mengembalikan `{plates:[…]}`.
  - Tiada kunci / gagal / had kadar: mesej "Sila taip plat", seperti prototaip.
- **Hantar:**
  - Butang hijau membuka `wa.me/?text=` (WhatsApp, pilih group, Send).
  - Pada masa yang sama `POST {action:'groupSave', k, group}` merekod ke tab **LOG DISMISSAL**
    (tarikh, masa, no. group, plat, nama).
  - Nombor group dikira daripada log hari ini (dikongsi semua cikgu), supaya dua cikgu tidak
    sama-sama menghantar "Group 3".
  - Jika rangkaian gagal: simpan dalam phone, cuba lagi kemudian, nombor dikira secara setempat.
- **Sejarah:** group hari ini daripada LOG DISMISSAL (semua cikgu), dengan "Hantar semula".
- PWA: diletak di bawah skop sw.js sedia ada; manifest berasingan bernama "Dismissal Guru"
  supaya ikon home screen terus ke `/guru/`.

### 5.5 Apps Script (`Code.gs`)
Tindakan baru:

| Tindakan | Akses | Fungsi |
|---|---|---|
| `plat` (POST) | IC + Kod | Baca/tulis lajur PLAT untuk keluarga |
| `guruData` (GET) | `GURU_KEY` | Senarai plat→nama/kelas + saiz group |
| `guruPlat` (POST) | `GURU_KEY` | Tambah / ubah / padam / import baris PLAT GURU |
| `bacaPlat` (POST) | `GURU_KEY` | Hantar gambar ke Gemini |
| `groupSave` / `groupHariIni` | `GURU_KEY` | Log dan sejarah hari ini |

- Lookup biasa ibu bapa juga mengembalikan `plat` sedia ada.
- Script Properties: `GURU_KEY`, `GEMINI_KEY`.
- Tetapan admin.html: **"Kereta setiap group"** (5–20, lalai 10) disimpan dalam CONFIG.
- Menu Sheet:
  - 🔑 Jana link guru baru…
  - 🤖 Tetapkan kunci Gemini…
  - 🚗 Semak plat (berapa murid belum ada plat)
- LOG DISMISSAL lebih 30 hari dipadam automatik semasa `groupSave`. *(keputusan saya)*

### 5.6 Pindah data prototaip
Data plat dalam cloud Claude boleh dieksport melalui butang "Muat turun CSV" dalam prototaip.
Menu "🚗 Import plat dari CSV…" akan memadankan baris CSV dengan nama dalam MURID (tanpa kira
huruf besar/ruang) dan mengisi PLAT jika kosong. Yang tidak sepadan dipaparkan untuk tindakan
manual. *(pilihan, boleh langkau jika ibu bapa akan isi sendiri)*

## 6. Ujian
- Playwright dengan mock API (seperti ujian sedia ada), meliputi:
  - Portal: isi plat sebelum simpan, urus plat dalam Kad Saya.
  - Guru: taip, padanan adik-beradik, plat tiada, gambar (mock Gemini), group penuh dan giliran,
    WhatsApp href, sejarah.
- Mock Node untuk Code.gs, meliputi:
  - `plat` menulis ke semua baris sekod.
  - Kunci salah ditolak.
  - Penomboran group dikongsi.
- Gambar fixture menggunakan plat dan nama palsu sahaja.

## 7. Langkah pemilik selepas bina
1. Tampal Code.gs baru → Deploy **New version**.
2. Buat kunci Gemini di aistudio.google.com, kemudian menu "🤖 Tetapkan kunci Gemini…".
3. Menu "🔑 Jana link guru baru…", kemudian tampal link ke OSC.
4. Maklumkan ibu bapa untuk masuk semula portal dan isi plat.

## 8. Diserahkan kepada pembina
Susun atur CSS terperinci, nama fungsi, saiz chunk gambar, teks mesej ralat. Semuanya ikut
gaya prototaip dan portal sedia ada.
