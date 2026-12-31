# Versi portal

| Versi | Commit | Isi |
|---|---|---|
| **v2** | `a5da866` | Portal + kad PDF 1 halaman A4 + T&C di portal + laman admin (sebelum Kad Digital) |
| **v3** | `ce0d915` | v2 + **Kad Digital**: "Kad Saya" dalam phone, "+ Tambah anak", kad langsung (jam berjalan, cop bergerak, warna ikut hari), boleh dipasang di skrin utama |
| **v4** | `f67213d` | v3 + **satu phone untuk satu murid**: phone lain auto log keluar, butang Log masuk semula, kad perlu disahkan dalam 24 jam |
| **v5** | `2d773b6` | v4 + **kod keluarga**: Kod Khas sama untuk adik-beradik, semua kad sekali gus, menu satukan & semak kod |
| **v6** | `70f972c` | v5 + **app PWA** dengan logo baharu, butang Pasang app, panduan iPhone, pintasan Tunjuk Kad |
| **v7** | `903da89` | v6 + logo bulat di portal + **emel Kod Khas kepada ibu bapa** (lajur EMAIL, templat di admin, menu hantar emel di Sheet, amaran bila kod berubah, lajur STATUS EMEL) + halaman keputusan hanya butang Simpan ke Kad Saya |
| **v8** | (commit selepas v7) | v7 + **app Dismissal guru** (`/guru/`: snap/taip plat → Group → WhatsApp) + ibu bapa isi **nombor plat kereta** dalam portal & Kad Saya (lajur PLAT) + tab PLAT GURU & LOG DISMISSAL + Gemini baca gambar plat |
| **v9** | (commit selepas v8) | v8 + pratonton langsung di laman admin + **PIN plat** (hanya ibu bapa utama boleh ubah plat, lajur PIN PLAT, menu Reset PIN plat) + log masuk kali kedua terus ke Kad Digital |
| **v10** | (commit selepas v9) | v9 + **QR keluarga harian** pada Kad Digital + app guru imbas QR bila plat tiada (plat tidak disimpan, log rekod `PLAT (QR)`) |
| **v11** | (commit selepas v10) | v10 + **video panduan ibu bapa** (3 minit, suara BM + sari kata: pengenalan, kelebihan, 9 langkah) pop up kali pertama buka portal, butang Langkau, pautan tonton semula |
| **v12** | (commit selepas v11) | v11 + **anak tidak hadir hari ini**: ibu bapa tanda dalam Kad Saya (hari itu sahaja, lajur TIDAK HADIR), Kad Digital tunjuk tag, app guru tidak panggil anak itu + cikgu boleh tekan nama untuk keluarkan/masukkan semula |
| **v13** | (commit selepas v12) | v12 + **sedia 500 pengguna**: semakan kad sekali sejam & satu permintaan setiap keluarga, cache Sheet 60 s, had cubaan salah ikut No. IC |
| **v14** | (commit selepas v13) | v13 + video panduan dikemas kini (3 min 19 s): **Langkah 8 — anak tidak hadir hari ini**, langkah kini 10 |
| **v15** | (commit selepas v14) | v14 + **telefon utama PIN** (butang Cipta PIN, hanya phone pencipta nampak Tambah) + nama pendek dalam mesej WhatsApp guru + **popup pasang app** selepas video, dikawal admin (Hidup / Ikut tarikh / Mati) + gambar Langkah 2 video dikemas kini + butang **Tidak hadir / Hadir semula terus pada Kad Digital** |
| **v16** | (commit selepas v15) | v15 + **ibu bapa tukar Kod Khas sendiri** (telefon utama + PIN, kod unik, tidak disimpan dalam Sheet, lajur KOD IBU BAPA kuning untuk admin, menu Reset Kod Khas ibu bapa) |
| **v17** | (commit selepas v16) | v16 + **notifikasi waktu balik** (Web Push tanpa Firebase, app dipasang sahaja, Isnin–Jumaat 3:15 PTG, nama anak & langkau yang tidak hadir, tetapan admin: masa/hari/tarikh cuti/teks/Hantar sekarang) |
| **v18** | (commit selepas v17) | v17 + **cuti umum Selangor automatik** (kalendar cuti Malaysia Google, cuti ganti hari Ahad dianggarkan, boleh dimatikan) + **Jadual 30 hari** di admin (setiap hari: ✓ dihantar / ✕ cuti + sebab) |
| **v19** | (commit selepas v18) | v18 + **jalur Pasang app sentiasa ada** di atas Kad Saya bila dibuka dalam browser (Nanti = hari ini sahaja) + panduan pasang ikut phone: Chrome Android, Samsung Internet, iPhone, dan browser dalam WhatsApp/Facebook (butang Salin link) |
| **v20** | (commit selepas v19) | v19 + kad **🔔 Peringatan waktu balik** juga dipaparkan dalam browser dengan mesej "hanya berfungsi dalam app yang dipasang" + butang **📲 Pasang app** |
| **v21** | (commit selepas v20) | v20 + **popup automatik "Hidupkan peringatan"** bila app dibuka dan peringatan belum hidup (Nanti = esok semula; jika disekat: panduan Settings phone, 3 hari sekali; dikesan semula bila dimatikan) |
| **v22** | (commit selepas v21) | v21 tetapi **notifikasi harian 3:15 dibuang** dan diganti **pengumuman manual**: admin tulis tajuk + mesej → Hantar; ibu bapa nampak popup sekali dalam portal/app (sehingga tarikh dipilih) + notifikasi phone bagi yang hidupkan 🔔. Popup paksa "Hidupkan peringatan", cuti, Jadual 30 hari dibuang |
| **v23** | (commit selepas v22) | v22 + pengumuman **3 bahasa** (bahasa utama + butang Terjemah; ibu bapa nampak ikut bahasa portal, notifikasi ikut bahasa phone) + **7 templat siap** (Balik awal, Hujan lebat, Tukar pintu, Lewat balik, Cuti, Kesesakan, Peringatan kad) + amaran `[ ... ]` belum diganti |
| **v24** | (commit selepas v23) | v23 + **butang Hantar emel di laman admin** (belum dihantar / kod berubah): emel keluar dari akaun yang deploy Web App, cikgu tidak perlu Allow sendiri, status baki & kuota, sambung bila tekan semula |
| **v25** | (commit selepas v24) | v24 + **ibu bapa tidak lagi boleh tukar Kod Khas** (butang dibuang, server tolak; kod yang sudah ditukar kekal sah sehingga admin reset) + **penerangan PIN nombor kereta** ("Apa itu PIN ini?" / "Kenapa terkunci?") dalam 3 bahasa |
| **v26** | (commit selepas v25) | v25 + **video panduan English** (3 min, suara ElevenLabs Alice, sari kata & gambar skrin English): portal mainkan video ikut bahasa (BM = video BM; English & Arab = video English) |
| **v27** | (commit selepas v26) | v26 + **video English menggantikan video BM** untuk semua bahasa (fail BM lama masih disimpan) |
| **v28** | (commit selepas v27) | v27 + **Mod Jalan** di app guru (kamera kekal hidup: QR dibaca automatik, butang Tangkap plat, hantar bila group penuh) + **QR keluarga pada kad bercetak** (perlu deploy Code.gs terkini; ibu bapa cetak semula) |
| **v29** | (commit selepas v28) | v28 + **teks kad bercetak sentiasa English** + **cetak kad dari laman admin** (seorang murid, atau semua: poster kelas → kad tanpa adik-beradik → poster SIBLING → kad ikut keluarga). Perlu deploy Code.gs terkini |
| **v30** | (commit selepas v29) | v29 + video panduan English dikemas kini: kod QR untuk cikgu, dan kad bercetak kini ada QR |
| **v31** | (commit selepas v30) | v30 + **telefon utama kekal log masuk**; telefon lain sementara (sah sehingga 12 malam, satu pada satu masa); butang Keluarkan telefon lain dan Jadikan telefon utama. Video panduan English dikemas kini. Perlu deploy Code.gs |
| **v32** | (commit selepas v31) | v31 + buang ayat berulang "Telefon utama — tidak perlu PIN lagi" selepas masukkan PIN |
| **v33** | (commit selepas v32) | v32 + **kad bercetak hilang**: cetak kali kedua ditanya "Is your old card lost?"; Yes = QR baharu + "Card No. 2", QR lama terus tidak sah (seluruh keluarga, telefon utama sahaja); skrin cikgu beri amaran merah KAD LAMA; admin ada butang **Kad hilang**; lajur CETAKAN KAD. **Perlu deploy Code.gs** |
| **v34** | (commit selepas v33) | v33 + **video panduan ibu bapa versi 3D** (English, 3 min 54 s) menggantikan video English lama; gambar muka video baharu. Tidak perlu deploy Code.gs |
| **v35** | (commit selepas v34) | v34 + **laporan harian PDF** melalui emel (menu 📄 dalam Sheet, lebih kurang 9:50 malam, tiada emel jika tiada group) dari tab LOG DISMISSAL + lajur BUTIRAN (murid bagi setiap kereta). |
| **v36** | (commit selepas v35) | v35 + laporan harian PDF juga dihantar ke **Telegram** (menu ✈ Sambung Telegram dalam Sheet). |
| **v37** | (commit selepas v36) | v36 + **panggilan kali ke-2**: murid yang diimbas semula selepas group dihantar tetap masuk group, dengan makluman oren di skrin cikgu dan tanda 🔁 *Panggilan ke-2* (ke-3 …) dalam mesej WhatsApp. Murid yang sama dalam group yang belum dihantar disebut sekali sahaja. Tidak perlu deploy Code.gs |
| **v38** | (commit selepas v37) | v37 + **panduan satu persatu** untuk ibu bapa: sorotan langkah demi langkah pada borang, daftar kereta/PIN, Kad Saya dan Kad Digital (EN/BM/AR), sekali sahaja setiap skrin, ada Langkau dan butang ❓ untuk ulang. Tidak perlu deploy Code.gs |

## Kembali ke v7

```
git checkout 903da89 -- index.html admin.html sw.js assets/i18n.js apps-script/Code.gs README.md
git rm -r -q guru
git commit -m "Kembali ke v7" && git push
```

Selepas itu tampal Code.gs v7 ke Apps Script dan Deploy → New version.

## Kembali ke v6

```
git checkout 70f972c -- index.html admin.html sw.js apps-script/Code.gs README.md
git commit -m "Kembali ke v6" && git push
```

## Kembali ke v4

```
git checkout f67213d -- index.html assets/i18n.js apps-script/Code.gs README.md
git commit -m "Kembali ke v4" && git push
```

## Kembali ke v3

```
git checkout ce0d915 -- index.html assets/i18n.js apps-script/Code.gs README.md
git commit -m "Kembali ke v3" && git push
```

## Kembali ke v2

Minta Claude "buat v2 balik", atau jalankan:

```
git checkout a5da866 -- index.html admin.html assets/i18n.js apps-script/Code.gs README.md
git rm -q --ignore-unmatch sw.js manifest.webmanifest assets/icon-192.png assets/icon-512.png VERSI.md
git commit -m "Kembali ke v2" && git push
```

> Jika service worker v3 sudah dipasang di phone parent, v2 masih berfungsi kerana strategi rangkaian-dahulu: halaman baharu dimuat setiap kali ada internet.
