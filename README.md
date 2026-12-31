# Portal Dismissal Card 2027 — Sekolah Tinta

Ibu bapa masukkan **No. IC murid + Kod Khas**, kemudian cetak **Dismissal Card rasmi bercop sekolah** untuk diletakkan di dashboard kereta semasa mengambil anak.

- **Paparan:** `index.html` di GitHub Pages
- **Enjin:** `apps-script/Code.gs` di Google Apps Script. Ia membaca Google Sheet (dan Drive jika digunakan). Sheet dan Drive kekal private.

## Bagaimana ia berfungsi

1. Parent taip No. IC (atau No. Pasport) murid dan Kod Khas.
2. Enjin semak dengan Google Sheet. IC **dan** kod mesti sepadan pada baris yang sama.
3. Jika betul, portal jana kad PDF 1 halaman A4 melintang (logo, nama besar, kelas, **chop rasmi** SEKOLAH TINTA · BDAH006 · BGAH009).
4. Parent tekan **Cetak Kad** atau **Muat Turun**.

**Chop rasmi tidak disimpan dalam laman web.** Ia disimpan dalam Drive dan hanya dihantar oleh enjin selepas IC + Kod Khas betul. Jadi kad bercop hanya boleh didapati melalui portal ini.

Kod Khas dibaca terus dari Sheet setiap kali carian. **Jika sekolah tukar kod dalam Sheet, portal terus guna kod baharu.** Kod lama tidak boleh digunakan lagi.

Keselamatan: 5 cubaan salah → disekat 10 minit (di peranti parent). Enjin juga berehat jika terlalu banyak cubaan salah dari semua pengguna. Mesej ralat tidak memberitahu sama ada IC atau kod yang salah.

## Google Sheet

Baris pertama ialah tajuk lajur. Susunan lajur bebas, dan huruf besar/kecil tidak penting.

| NO IC | NAMA | KELAS | KOD KHAS | NAMA KAD *(pilihan)* | TARIKH CETAK *(pilihan)* |
|---|---|---|---|---|---|
| 200312101234 | ALI AMSYAR BIN AHMAD | YEAR 2 DISCOVERER | K7Q2MX | ALI AMSYAR | |

- **NO IC:** 12 digit, dengan atau tanpa sengkang. No. pasport juga diterima (contoh `A12345678`).
- **KELAS:** kelas semasa. Dicetak di bawah nama pada kad (contoh `YEAR 2 DISCOVERER`).
- **KOD KHAS:** biarkan kosong dahulu, kemudian jana secara rawak (lihat di bawah). Sekolah boleh ubah kod bila-bila masa.
- **NAMA KAD:** nama pendek yang dicetak besar pada kad. Jika kosong, NAMA penuh digunakan (saiz huruf dikecilkan automatik supaya muat).
- **TARIKH CETAK:** jika lajur ini ada, enjin catat bila parent kali terakhir ambil kad. Senang untuk tahu siapa belum ambil.

Templat: `_templat/templat-google-sheet.csv` (File → Import dalam Google Sheets).

### Jana Kod Khas
- Menu dalam Sheet **🚗 Dismissal Card → Jana kod khas (yang kosong sahaja)**. Kod sedia ada tidak diubah.
- **Jana semula SEMUA kod…** menggantikan semua kod. Kod lama terus tidak sah.
- Kod 6 aksara, tanpa huruf/nombor yang mengelirukan (O/0, I/1/L).

## Langkah setup

### A. Chop rasmi ke Drive
1. Muat naik `_chop/chop-rasmi.png` ke Google Drive anda. **Jangan kongsi** fail ini (biarkan private).
2. Salin link fail tersebut.

### B. Apps Script (dari Google Sheet)
1. Buka Google Sheet murid, kemudian **Extensions → Apps Script**.
2. Padam kod contoh, lalu tampal isi `apps-script/Code.gs`.
3. Isi tetapan di atas fail:
   - `SHEET_ID`: link Google Sheet (atau biarkan sahaja jika skrip dibuka dari Sheet itu sendiri).
   - `CHOP_FILE_ID`: link fail chop dari langkah A.
   - `ROOT_FOLDER_ID`: *pilihan*, lihat bahagian Drive di bawah.
4. Simpan. Pilih fungsi `ujiSistem` dan tekan **Run**. Benarkan akses Sheet & Drive apabila diminta. Semak **Execution log**.
5. Pilih fungsi `janaKodKhas` dan tekan **Run** untuk isi semua Kod Khas yang kosong.
6. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Salin **Web app URL** (yang berakhir dengan `/exec`).

> Selepas ubah `Code.gs`, buat **Deploy → Manage deployments → Edit → Version: New version** supaya link `/exec` yang sama dikemas kini. Ubah data dalam Sheet **tidak** perlu deploy semula.

### C. GitHub Pages
1. Dalam `index.html`, tukar `TAMPAL_LINK_APPS_SCRIPT_DI_SINI` kepada URL `/exec` tadi.
2. Tukar `TAHUN_KAD` jika perlu (tajuk kad: "DISMISSAL CARD 2027").
3. **Settings → Pages → Branch: main / root → Save**.
4. Link portal: `https://dismissal.sekolahtinta.my/` (fail `CNAME`). DNS (pembekal domain sekolahtinta.my): rekod CNAME `dismissal` → `akmalhakim-96.github.io`.

> Repo ini **private**. GitHub Pages untuk repo private perlukan pelan GitHub Pro/Team. Jika tiada, jadikan repo public. Itu selamat kerana tiada data murid atau chop dalam laman web (folder `_chop`, `_templat` dan `apps-script` tidak diterbitkan oleh Pages).

## Laman admin (`/admin.html`)

Buka `https://dismissal.sekolahtinta.my/admin` (atau `/admin.html`). Admin boleh ubah:

- **Maklumat kad:** tajuk kad (contoh `DISMISSAL CARD`) dan tahun.
- **Logo:** muat naik logo baharu. Pilih **Bulat** untuk logo bulat: logo dipotong jadi bulatan tanpa latar petak, di portal dan pada kad.
- **Teks portal:** tajuk, penerangan, notis biru (atas borang) dan **notis kuning** (selepas kad dijana).
- **Popup ibu bapa:** Hidup / Ikut tarikh / Mati (lihat *Popup ibu bapa* di bawah).
- **Terma & Syarat kad:** tajuk, senarai perkara (maksimum 10), label dan alamat pemulangan, dan amaran merah. T&C dipaparkan di portal untuk parent baca (tidak dicetak pada kad).

Setiap teks ada 3 bahasa (English, BM, Arab). Tulis dalam English, kemudian tekan **🌐 Terjemah EN → BM & AR**. Medan kosong guna teks asal.

Tetapan disimpan dalam Apps Script (Script Properties), bukan dalam repo. Portal kemas kini dalam ±1 minit selepas Simpan.

**Kata laluan admin:** dalam Google Sheet, menu **🚗 Dismissal Card → Tetapkan kata laluan admin…** (sekurang-kurangnya 8 aksara). 8 cubaan salah → dikunci 15 minit.

## Kad Digital (Kad Saya)

Parent yang tidak mahu cetak boleh **tunjuk kad di phone**:

1. Selepas kad dijana, tekan **Simpan ke Kad Saya**. Untuk adik-beradik, tekan **+ Tambah anak** dan isi IC + Kod Khas anak tersebut (sekali sahaja).
2. Di pagar, buka portal (atau ikon di skrin utama) dan tekan **Tunjuk Semua Kad**. Semua anak dipaparkan dalam satu kad bercop. Leret untuk kad setiap anak.
3. Kad langsung mempunyai **tarikh hari ini, jam yang berjalan setiap saat, cop yang berputar perlahan** dan **warna latar ikut hari**. Screenshot tidak akan bergerak dan tarikhnya akan salah.

### Kod keluarga (adik-beradik)

Beri **Kod Khas yang sama** kepada adik-beradik. Parent masukkan **IC mana-mana seorang anak + kod keluarga**, dan semua kad adik-beradik keluar sekali gus:
- PDF mengandungi 1 halaman untuk setiap anak.
- **Simpan ke Kad Saya** menyimpan semua anak, dan **Tunjuk Semua Kad** memaparkan semua nama.
- Anak baharu yang diberi kod keluarga yang sama akan **muncul sendiri** dalam Kad Saya parent pada semakan seterusnya.
- Peraturan telefon utama / sementara (di bawah) terpakai kepada **semua** adik-beradik sekali gus.

Menu dalam Sheet:
- **👨‍👩‍👧 Satukan kod adik-beradik (baris dipilih):** pilih baris adik-beradik (Ctrl/⌘ + klik), tekan menu. Mereka diberi satu kod rawak baharu yang sama.
- **👨‍👩‍👧 Semak kod keluarga / bertindih:** senarai semua kod yang dikongsi. Pastikan setiap kumpulan memang adik-beradik.
- **Jana semula SEMUA kod…** mengekalkan kumpulan keluarga (adik-beradik dapat kod baharu yang sama).

Pengawal keselamatan:
- Kod rawak yang dijana sentiasa unik; kod sama hanya wujud jika admin sengaja satukan.
- Admin bebas guna kod apa-apa (walaupun 1 aksara). Kod pendek lebih mudah diteka, jadi gunakan menu **Semak kod keluarga / bertindih** untuk pastikan tiada keluarga berbeza tersilap berkongsi kod.
- Lebih **6 murid** berkongsi satu kod dianggap kesilapan: parent hanya dapat kad murid IC yang dimasukkan.
- Untuk batalkan kad satu keluarga (contoh kad hilang), satukan semula kod mereka (kod baharu untuk semua adik-beradik).

Warna kad ikut hari (boleh dimaklumkan kepada guard):

| Ahad | Isnin | Selasa | Rabu | Khamis | Jumaat | Sabtu |
|---|---|---|---|---|---|---|
| Merah | Biru | Hijau | Ungu | Oren | Biru kehijauan | Merah jambu |

- **Satu telefon utama + satu telefon sementara.**
  - **Telefon utama** ialah telefon pertama yang log masuk, atau telefon yang cipta PIN. Ia **kekal log masuk** walaupun orang lain log masuk.
  - **Telefon lain** (contoh: saudara) boleh log masuk dengan IC + Kod Khas. Ia sah **sehingga 12 malam** hari itu, walaupun tanpa internet.
  - **Satu telefon sementara sahaja pada satu masa.** Bila telefon ketiga log masuk, telefon kedua log keluar (dalam masa kira-kira 5 minit jika app dibuka).
  - Telefon utama nampak notis **Dibuka juga di telefon lain** dengan butang **Keluarkan telefon lain**. Orang yang masih tahu IC + Kod Khas boleh log masuk semula; untuk sekat terus, tukar Kod Khas.
  - **Tukar telefon:** log masuk di telefon baharu → masukkan PIN dalam kotak **Telefon sementara** → **Jadikan telefon utama**. Telefon lama menjadi sementara.
  - **Lupa PIN:** menu 🔓 Reset PIN turut mereset telefon utama. Telefon yang cipta PIN baharu menjadi utama.
- Kad disemak dengan enjin **paling kerap sekali sejam** (dan pada hari baharu untuk QR baharu), **satu semakan untuk satu keluarga**. **Jika sekolah tukar Kod Khas, kad dalam phone jadi "Tidak sah" dalam masa sehingga 1 jam.** Jika server sibuk atau tiada internet, kad tetap ditunjuk dari phone.

### Pengumuman kepada ibu bapa

**Laman admin → 7. Pengumuman kepada ibu bapa:** pilih **templat** (pilihan: Balik awal, Hujan lebat, Tukar pintu pengambilan, Lewat balik / aktiviti, Cuti / tiada sekolah, Kesesakan / laluan ditutup, Peringatan Dismissal Card — siap dalam BM, English & Arab; ganti semua `[ ... ]`), pilih **bahasa utama** (BM / English / عربي), tulis **Tajuk** dan **Mesej** (butang **🌐 Terjemah** mengisi dua bahasa lagi; bahasa kosong guna bahasa utama) (contoh: balik awal, hujan lebat, tukar pintu pengambilan), pilih **Popup dipaparkan sehingga** (asal: hari ini, maksimum 60 hari) dan tekan **📣 Hantar pengumuman**. Tiada jadual, tiada suis Hidup/Mati, dan tidak perlu tekan Simpan.

Ibu bapa menerimanya dalam dua cara:
1. **Popup dalam portal / app** — dalam bahasa portal ibu bapa (ada butang EN / BM / عربي dalam popup), keluar **sekali** pada setiap phone (atau komputer) yang membuka portal sehingga tarikh itu. Tekan **Faham** → tidak keluar lagi. Pengumuman baharu keluar semula. Jika ibu bapa baharu, pengumuman keluar dahulu, kemudian video panduan.
2. **Notifikasi phone** — dalam bahasa portal phone itu (disimpan dalam lajur BAHASA tab LANGGANAN NOTIFIKASI; phone lama tanpa bahasa terima bahasa utama), serta-merta kepada ibu bapa yang **pasang app** dan tekan **🔔 Hidupkan** dalam kad **Pengumuman sekolah** (Kad Saya). Tekan notifikasi → app dibuka dan pengumuman dipaparkan. Butang **Uji** dan **Matikan** juga ada. Dalam browser biasa, kad itu menunjukkan butang **📲 Pasang app**.

- Butang **Hentikan popup** di admin menamatkan popup pengumuman semasa lebih awal.
- Tanpa Firebase / akaun luar: Apps Script sendiri menghantar Web Push. Kunci dijana sendiri dalam Script Properties (`VAPID_PRIVATE`, `VAPID_PUBLIC`); pengumuman disimpan dalam `UMUM`. Phone berdaftar dalam tab **LANGGANAN NOTIFIKASI**.
- iPhone: perlu iOS 16.4 ke atas dan app dipasang di skrin utama. Android: Chrome.
- Notifikasi harian waktu balik 3:15 (v17–v21) telah dibuang. Jam lama dalam Apps Script membuang dirinya sendiri; menu "Sediakan notifikasi waktu balik" tiada lagi.

### Ibu bapa tukar Kod Khas sendiri

> **DITUTUP (v25):** ibu bapa tidak lagi boleh tukar Kod Khas. Butang *Tukar Kod Khas* tidak dipaparkan dan server menolak permintaan (`KOD_TUKAR_IB = false` dalam Code.gs, `KOD_TUKAR = false` dalam index.html). Kod yang sudah ditukar sebelum ini **kekal sah**; guna menu **Reset Kod Khas ibu bapa** untuk kembalikan kod sekolah, kemudian hantar emel semula. Penerangan di bawah untuk rujukan sahaja.

Sekolah beri Kod Khas pertama. Ibu bapa yang sudah **cipta PIN** (telefon utama) boleh tekan **🔑 Tukar Kod Khas** dalam Kad Saya (bawah *Kereta pengambil*):

- Kod baharu 6–20 huruf/nombor, ditaip 2 kali. Kod terlalu mudah (123456, AAAAAA) ditolak.
- **Kod yang sama dengan keluarga lain (atau mana-mana Kod Khas dalam Sheet) terus ditolak**, jadi tiada keluarga bercampur.
- Kod baharu berlaku untuk semua adik-beradik. **Kod sekolah (lajur KOD) tidak aktif lagi** untuk keluarga itu. Phone lain jadi "Tidak sah" dan perlu log masuk dengan kod baharu.
- **Kod baharu TIDAK disimpan dalam Sheet** (hanya cincang dalam Script Properties), kerana ibu bapa mungkin guna kata laluan peribadi. Ada amaran supaya tidak guna PIN bank/ATM.
- Dalam Sheet, lajur **KOD IBU BAPA** (dicipta sendiri) menunjukkan *✔ Ditukar oleh ibu bapa dd/MM/yyyy HH:mm* dengan latar **kuning**, untuk makluman admin.
- PIN, nombor pendaftaran kereta, QR dan app guru tidak terjejas.

Reset (contoh ibu bapa lupa kod, atau hujung tahun):
- **🚗 Dismissal Card → 🔑 Reset Kod Khas ibu bapa (baris dipilih)**: kod dalam lajur KOD aktif semula untuk keluarga itu. Berikan kod itu kepada ibu bapa.
- **🔑 Reset SEMUA Kod Khas ibu bapa…**: semua keluarga kembali guna kod dalam lajur KOD.
- **Jana semula SEMUA kod…** dan **Satukan kod adik-beradik** juga menamatkan kod ciptaan ibu bapa. Jika admin ubah kod dalam lajur KOD dengan tangan, kod baharu itu terus aktif dan tanda kuning dibuang.
- Emel Kod Khas tidak dihantar kepada keluarga yang sudah tukar kod sendiri (kod sekolah sudah tidak aktif).

### Kapasiti (±500 ibu bapa serentak)

- Portal dan Kad Digital dihos di GitHub Pages; kad dipaparkan dari phone, tidak bergantung pada server.
- Semakan dengan Apps Script: sekali sejam bagi setiap keluarga → beban kecil walaupun ramai buka kad pada waktu balik.
- Bacaan Sheet disimpan dalam cache 60 saat (semakan kad & app guru). Cache dibuang serta-merta bila ibu bapa simpan no. pendaftaran / tidak hadir, atau bila Sheet disunting dengan tangan. Perubahan melalui menu Sheet mungkin ambil sehingga 1 minit.
- Cubaan salah (IC/Kod Khas) dihadkan **10 kali / 10 minit bagi setiap No. IC** — seorang tersilap taip tidak menyekat ibu bapa lain. Had keseluruhan 1500 / 10 minit sebagai perlindungan serangan.
- Tanpa internet, kad masih boleh dibuka jika disahkan dalam 24 jam lepas. Selepas 24 jam tanpa internet, kad tidak boleh ditunjuk sehingga phone disambung semula.
- Kad kertas (PDF) yang sudah dicetak tidak boleh dilog keluar. Untuk batalkan semua, tukar Kod Khas murid.
- Menu Sheet **🚗 Dismissal Card → Log keluar semua phone parent…** memadam semua rekod phone (contoh: awal tahun baharu).
- No. IC dan Kod Khas disimpan dalam phone parent sahaja (localStorage), bukan di server.
- Skrin tidak akan malap semasa kad ditunjuk (jika pelayar menyokong).
- **Pasang app:** jalur **Pasang app Dismissal Card** sentiasa ada di atas Kad Saya bila portal dibuka dalam browser (hilang bila dibuka dari app; **Nanti** sembunyi untuk hari itu sahaja). Butang Pasang: tetingkap pasang Chrome jika tersedia; jika tidak, panduan ikut phone — Chrome Android (⋮ → Pasang aplikasi), Samsung Internet (☰ → Tambah halaman ke → Skrin utama), iPhone (Share → Add to Home Screen → Add), atau browser dalam WhatsApp/Facebook (buka dalam Chrome/Safari + butang Salin link). Ikon app ialah logo bulat Dismissal Sekolah Tinta. Tekan lama ikon (Android) untuk pintasan **Tunjuk Kad**.

## Video panduan ibu bapa

Ibu bapa yang buka portal kali pertama (tiada kad dalam phone) akan nampak **video panduan** (`assets/panduan-en.mp4`, 3D, ~4 minit, suara latar + sari kata English) dahulu: pengenalan Kad Digital (kali pertama menggantikan kad bercetak), kelebihannya (lebih selamat, lebih mudah, lebih senang untuk semua) dan 10 langkah penggunaan (termasuk tanda anak tidak hadir hari ini). Mereka boleh tekan **Langkau**. Selepas langkau atau tamat, video tidak keluar lagi pada phone itu. Pautan **▶ Tonton video panduan ibu bapa** di bahagian atas portal untuk tonton semula.

**Panduan satu persatu**: selepas video/popup ditutup, setiap skrin (borang, daftar kereta, Kad Saya, Kad Digital) menyorot
bahagian penting satu demi satu. Keluar sekali sahaja bagi setiap skrin (`dc_panduan` dalam phone); butang **❓** mainkan semula.
Teks: kunci `pg_*` dalam `assets/i18n.js` ("tajuk|isi"). Susunan langkah: `PG` dalam `index.html`.

- Video tidak disimpan oleh service worker (dimuat dari rangkaian apabila ditonton sahaja).
- Untuk tukar video: ganti `assets/panduan-en.mp4` (dan `assets/panduan-en-poster.jpg`) dengan fail baharu yang sama nama. Video BM lama kekal di `assets/panduan.mp4`.
- Suara latar dijana dengan ElevenLabs. Nama murid dan cop dalam video ialah contoh.

### Popup ibu bapa (video + pasang app)

Bila ibu bapa buka link portal, dua popup keluar berturut-turut:
1. **Video panduan** (hanya bagi phone yang belum pernah tonton/langkau).
2. **Pasang app Dismissal Card**: penerangan ringkas kenapa perlu pasang (buka kad 1 tekan dari skrin utama, terus ke Kad Saya, tak perlu cari link). Butang **Pasang sekarang** (tetingkap pasang Chrome, atau panduan ikut phone seperti di atas) atau **Nanti** (keluar semula selepas 3 hari). Tidak keluar di komputer, atau jika app sudah dipasang.

Admin kawal bila popup ini keluar di **laman admin → 6. Popup ibu bapa**:
- **Hidup** — sentiasa keluar.
- **Ikut tarikh** — keluar dari tarikh mula hingga tarikh tamat sahaja (waktu Malaysia), contohnya minggu pertama sesi baharu.
- **Mati** — tidak keluar langsung (pautan ▶ Tonton video panduan dan kad Pasang app dalam Kad Saya masih ada).

Status hari ini (AKTIF / TIDAK AKTIF) dipaparkan di bawah pilihan. Tekan **Simpan**; portal ikut tetapan baharu dalam ±1 minit.

## Anak tidak hadir hari ini

Untuk kereta yang ada 2 anak atau lebih, tetapi seorang tidak ke sekolah:

- **Ibu bapa (Kad Saya):** setiap anak ada butang **🏠 Tidak hadir hari ini?**. Tekan → nama anak dicoret dan Kad Digital tunjuk tag merah **TIDAK HADIR HARI INI**. Tekan **Batal** untuk tarik balik. Tidak perlu PIN.
- **Terus di Kad Digital:** bawah nama setiap anak ada butang kecil **🏠 Tidak hadir hari ini?** / **↩ Hadir semula**. Ibu bapa yang terus ke Kad Digital (selepas IC + Kod Khas, atau dari ikon app) boleh tanda tanpa pergi ke Kad Saya.
- **Untuk hari itu sahaja:** tarikh hari ini disimpan dalam lajur **TIDAK HADIR** (dicipta sendiri dalam Sheet). Esok tanda itu tamat sendiri dan anak kembali seperti biasa. Jika anak masih tidak hadir esoknya, ibu bapa perlu tekan sekali lagi.
- **App guru:** anak yang ditanda tidak hadir **tidak dipanggil** (tiada dalam mesej WhatsApp) dan dalam senarai group namanya dicoret dengan label *🏠 tidak hadir (ibu bapa)*. Cikgu juga boleh **tekan nama mana-mana murid** dalam senarai group untuk keluarkan (*✋ dikeluarkan*) atau masukkan semula, contohnya bila ibu bapa lupa menanda.
- App guru muat semula data setiap 2 minit, jadi tanda baharu dari ibu bapa muncul dalam masa itu.

## Emel Kod Khas kepada ibu bapa

1. Tambah lajur **EMAIL** dalam tab murid (boleh lebih dari satu emel dalam satu sel, pisahkan dengan `,` atau `;`).
2. Ubah templat di laman admin → **5. Emel Kod Khas kepada ibu bapa** (penanda `{MURID}` `{NAMA}` `{KELAS}` `{KOD}` `{LINK}` `{TAHUN}`), tekan **Hantar ujian**, kemudian **Simpan**.
3. Dalam Sheet: menu **🚗 Dismissal Card → 📧 Hantar emel…**
   - *baris dipilih*: hantar untuk murid yang dipilih sahaja;
   - *yang belum dihantar / kod berubah*: hantar kepada semua yang belum menerima emel, atau Kod Khasnya sudah ditukar;
   - *emel ujian kepada saya*: contoh ke emel admin.
4. Lajur **TARIKH EMEL** dicipta sendiri dan mencatat bila emel dihantar dan kod apa.
5. Adik-beradik yang sama emel & Kod Khas menerima **satu emel** sahaja.
6. **Kod berubah?** Emel TIDAK dihantar automatik. Lajur **STATUS EMEL** menunjukkan `⚠ KOD BERUBAH – PERLU HANTAR` dan baris jadi **oren**; mesej amaran muncul bila kod diubah, bila menu jana kod digunakan, dan bila Sheet dibuka. Hantar melalui menu *yang belum dihantar / kod berubah*.
7. Kuota Google: ±100 penerima sehari (Gmail biasa) atau ±1500 (Google Workspace). Baki dihantar esok dengan menu *yang belum dihantar*.
8. **Hantar dari laman admin (cara mudah untuk cikgu):** laman admin → 5. Emel → butang **📧 Hantar emel (belum dihantar / kod berubah)**. Status menunjukkan berapa emel belum dihantar dan baki kuota hari ini.
   - Emel dihantar dari **akaun yang deploy Web App**, jadi cikgu **tidak perlu** beri kebenaran Google (Allow) sendiri. Akses dikawal oleh kata laluan admin.
   - Satu tekan menghantar sehingga ±4.5 minit (had Google 6 minit). Jika masih ada baki, tekan butang sekali lagi; emel yang sudah dihantar tidak dihantar semula.
   - Simpan perubahan templat dahulu: butang ini guna templat yang sudah disimpan.

## App Dismissal guru (`/guru/`)

> **Kad bercetak hilang:** lajur `CETAKAN KAD` (dicipta sendiri) menyimpan nombor kad setiap keluarga: kosong = belum dicetak, 1 = kad pertama, 2+ = kad ganti.
> Bila nombor naik, QR baharu keluar dan QR kad lama tidak sah. Jangan kurangkan nombor ini: QR kad lama akan sah semula.

> Istilah di portal, app guru dan video: **nombor pendaftaran kereta** (lajur Sheet kekal bernama `PLAT`, `PIN PLAT`, tab `PLAT GURU`).

Ganti cara lama "taip nama dalam group WhatsApp". Cikgu snap atau taip **nombor plat kereta**, nama murid
keluar sendiri, kemudian app susun **Group 1, Group 2, …** (saiz group ditetapkan di laman admin) dan
membuka WhatsApp dengan mesej siap. Cikgu pilih group WhatsApp dan tekan Send.

**Dari mana nama murid datang?**
1. **Ibu bapa**: semasa ambil kad di portal, ibu bapa **wajib** isi sekurang-kurangnya satu nombor plat
   (maksimum 5). Mereka boleh tambah atau buang plat bila-bila masa dalam **Kad Saya → bahagian 🚗 Kereta pengambil** (sekurang-kurangnya satu plat mesti kekal),
   contohnya kereta mak saudara untuk hari ini. Plat disimpan dalam lajur **PLAT** (tab MURID) dan
   dikongsi oleh adik-beradik yang berkongsi Kod Khas.
   - **PIN plat (ibu bapa utama):** kali pertama isi plat, ibu bapa cipta **PIN 4 digit**. Hanya pemegang PIN
     boleh tambah / buang plat; orang lain yang tahu IC + Kod Khas hanya boleh lihat. PIN disimpan dalam lajur
     **PIN PLAT** sebagai kod cincang (bukan PIN asal). 5 kali salah → dikunci 15 minit.
     Lupa PIN: pilih baris murid → menu **🚗 Dismissal Card → 🔓 Reset PIN no. pendaftaran (baris dipilih)**.
   - **Telefon utama:** ibu bapa tekan **Cipta PIN** (keluar mesej PIN dicipta). Telefon yang mencipta PIN
     diingati; hanya telefon itu nampak butang **Tambah**. Telefon lain hanya nampak mesej kunci dan pautan kecil
     **Tahu PIN? Masukkan untuk ubah kereta**.
   - **Log masuk kali kedua** (keluarga sudah ada plat, contohnya di telefon lain): tiada popup plat,
     terus papar **Kad Digital** dengan butang **Simpan ke Kad Saya** di bawahnya.
2. **Cikgu**: plat yang tiada dalam data boleh diisi terus semasa imbas (nama + kelas, boleh tambah
   adik-beradik), atau dalam tab **Data** (tambah satu-satu / import banyak sekaligus / CSV dari app lama).
   Disimpan dalam tab **PLAT GURU**. Jika ibu bapa mengisi plat yang sama, data ibu bapa digunakan.
3. **Nama dalam mesej WhatsApp:** dipendekkan tanpa BIN/BINTI/BT/A/L/A/P/ANAK (contoh *ALI AMSYAR*). Jika ada
   murid lain dalam kelas yang sama dengan nama pendek yang sama, nama penuh digunakan. Senarai dalam app guru tetap nama penuh.
4. Plat tak jelas? Taip **nama murid** (3 huruf ke atas) dan pilih daripada senarai.
5. **QR ibu bapa:** Kad Digital ibu bapa ada QR keluarga di bawah nama anak. QR **bertukar setiap hari**
   (screenshot semalam tidak sah) dan tidak mengandungi IC atau Kod Khas. Bila plat tiada dalam data, app guru
   beri dua pilihan: **Imbas QR ibu bapa** atau **Taip nama murid**. Selepas imbas, semua anak keluarga itu terus
   masuk group. Plat **tidak disimpan**, tetapi log hari itu merekod `PLAT (QR)`. Butang **Imbas QR ibu bapa**
   juga ada di skrin Imbas (contoh: ibu bapa datang tanpa kereta). Rahsia QR disimpan automatik dalam Script
   Properties (`QR_SECRET`). Pustaka: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT),
   [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0).

**Mod Jalan (kamera sentiasa hidup)**: butang **🚶 Mod Jalan**. QR (Kad Digital atau kad bercetak) dibaca
automatik; kereta tanpa QR, tekan **Tangkap plat** sekali dan terus berjalan (gambar dibaca di belakang).
Bila group penuh, tekan **Hantar ke WhatsApp**; kamera sambung untuk group seterusnya.

**Panggilan kali ke-2**: jika murid yang sudah ada dalam group yang dihantar hari ini diimbas lagi (plat, QR, gambar atau
nama), namanya tetap masuk group baharu, cikgu nampak makluman oren (group dan masa panggilan terdahulu) dan mesej WhatsApp
ada tanda 🔁 *Panggilan ke-2*, *ke-3* dan seterusnya. Kiraan ikut group hari itu daripada semua telefon name taker (tab LOG
DISMISSAL). Dalam group yang belum dihantar, murid yang sama disebut sekali sahaja.

**QR pada kad bercetak**: PDF dari portal ada QR keluarga (tidak bertukar harian; tidak mengandungi IC atau
Kod Khas). QR lama tidak sah bila admin tukar Kod Khas keluarga itu. Salinan kad juga boleh diimbas,
tetapi kesannya hanya nama masuk senarai panggilan.

**Setup (sekali sahaja)**
1. Tampal `apps-script/Code.gs` terkini → **Deploy → Manage deployments → Edit → New version**.
2. Muat semula Sheet. Menu **🚗 Dismissal Card → 🔑 Jana link guru baru…** dan salin link
   (`https://dismissal.sekolahtinta.my/guru/#k=…`) ke butang Dismissal dalam **OSC**.
   Tiada PIN: link itulah kuncinya. Jangan kongsi kepada ibu bapa/umum. Jika bocor, jana link baru
   (link lama terus mati) dan tampal semula dalam OSC.
3. Baca gambar plat (pilihan tetapi disyorkan): buka **aistudio.google.com → Get API key → Create API key**,
   kemudian menu **🤖 Tetapkan kunci Gemini…**. Tanpa kunci, cikgu masih boleh taip plat.
   Gambar kereta dihantar ke Google (Gemini) untuk dibaca dan tidak disimpan oleh app.
4. Laman admin → **Maklumat kad → kereta setiap group** (lalai 10).
5. Maklumkan ibu bapa untuk buka portal semula dan isi nombor plat. Menu **🚗 Semak no. pendaftaran kereta** menunjukkan
   berapa murid belum ada plat.

Setiap group yang dihantar direkod dalam tab **LOG DISMISSAL** (disimpan 30 hari). Tab **Sejarah** dalam
app menunjukkan group hari ini daripada semua cikgu, dan nombor group dikongsi antara cikgu.

### Laporan harian PDF

Setiap malam (lebih kurang 9:50) laporan PDF group hari itu dihantar melalui emel: ringkasan, kemudian group, masa,
no. plat, nama dan kelas setiap murid. Hari tanpa group: tiada emel. Data dibaca dari tab **LOG DISMISSAL**
(lajur `BUTIRAN` menyimpan murid bagi setiap kereta; rekod lama tanpa lajur ini dibaca dari `MESEJ`).

1. Tampal `apps-script/Code.gs` terkini → **Deploy → Manage deployments → Edit → New version**, kemudian muat semula Sheet.
2. Menu **🚗 Dismissal Card → 📄 Hidupkan laporan harian PDF…** dan isi alamat emel. Alamat disimpan dalam Script
   Properties (`LAPORAN_EMEL`), bukan dalam repo ini.
3. **📄 Hantar laporan hari ini sekarang** untuk mencuba. **📄 Matikan laporan harian** untuk berhenti.

**Telegram (pilihan):** cipta bot dengan @BotFather, kemudian menu **✈ Sambung Telegram…** (token, masukkan bot ke group,
pilih group). PDF yang sama dihantar ke situ setiap malam bersama emel. Token disimpan dalam Script Properties, bukan dalam repo.

## Cetak kad dari laman admin

Laman admin → **8 Cetak kad (PDF)** → **Muat senarai murid**. Tekan **PDF** untuk seorang murid, atau
**Muat turun semua (bulk)**: poster kelas + kad murid yang tiada adik-beradik (ikut kelas), kemudian poster
**SIBLING** + kad adik-beradik ikut keluarga (Kod Khas sama). Kad dijana dalam pelayar admin; No. IC dan
Kod Khas tidak dihantar ke pelayar. Perlu Code.gs terkini.

## Bahasa portal

Portal guna **English** sebagai bahasa utama. Parent boleh tukar ke **BM** atau **عربي** (susun atur kanan-ke-kiri) di penjuru atas. Pilihan bahasa diingat dalam pelayar. Teks antara muka tetap ada dalam `assets/i18n.js`.

## Drive (pilihan)

Jika sekolah sudah ada PDF kad sendiri:

```
Dismissal Card 2027 (folder induk)  ← ROOT_FOLDER_ID
  ├── YEAR 2 DISCOVERER
  │     ├── 200312101234.pdf
  │     └── 200312-10-1234 ALI AMSYAR.pdf
  └── ...
```

Nama fail mesti mengandungi No. IC (atau No. pasport). Jika PDF murid dijumpai, PDF itu yang diberi, dan portal tambah chop rasmi di bahagian kanan bawah halaman 1 (ubah kedudukan melalui `CHOP_PDF_DRIVE` dalam `index.html`). Jika tiada PDF, portal jana kad sendiri dari data Sheet. **Kod Khas tetap wajib** dalam kedua-dua cara.

## Fail

| Fail | Kegunaan |
|---|---|
| `index.html` | Portal parent |
| `admin.html` | Laman admin |
| `assets/i18n.js` | Teks 3 bahasa dan teks asal |
| `apps-script/Code.gs` | Enjin Google Apps Script |
| `assets/logo.png` | Logo pada portal dan kad (ganti dengan versi resolusi tinggi untuk cetakan lebih tajam) |
| `assets/OpenSans-Bold.woff` | Fon pada kad |
| `assets/hero-bg.webp` | Gambar latar bahagian atas |
| `lib/` | pdf-lib (jana PDF) dan PDF.js (pratonton) |
| `sw.js`, `manifest.webmanifest` | App (PWA): pasang di skrin utama & buka tanpa internet |
| `assets/icon-*.png`, `assets/apple-touch-icon.png`, `assets/favicon.png` | Ikon app (logo bulat DISMISSAL · SEKOLAH TINTA) |
| `assets/screens/` | Gambar contoh untuk paparan pasang app Android (nama rekaan) |
| `VERSI.md` | Senarai versi & cara kembali ke versi lama |
| `_chop/chop-rasmi.png` | Chop rasmi untuk dimuat naik ke Drive (tidak diterbitkan di laman web) |
| `_chop/chop-rasmi.svg` | Sumber vektor chop |

> ⚠️ Jangan muat naik PDF atau data murid ke repo ini.
