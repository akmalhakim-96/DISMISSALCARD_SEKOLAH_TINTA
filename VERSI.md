# Versi portal

| Versi | Commit | Isi |
|---|---|---|
| **v2** | `a5da866` | Portal + kad PDF 1 halaman A4 + T&C di portal + laman admin (sebelum Kad Digital) |
| **v3** | (commit selepas v2) | v2 + **Kad Digital**: "Kad Saya" dalam phone, "+ Tambah anak", kad langsung (jam berjalan, cop bergerak, warna ikut hari), boleh dipasang di skrin utama |

## Kembali ke v2

Minta Claude "buat v2 balik", atau jalankan:

```
git checkout a5da866 -- index.html admin.html assets/i18n.js apps-script/Code.gs README.md
git rm -q --ignore-unmatch sw.js manifest.webmanifest assets/icon-192.png assets/icon-512.png VERSI.md
git commit -m "Kembali ke v2" && git push
```

> Jika service worker v3 sudah dipasang di phone parent, v2 masih berfungsi kerana strategi rangkaian-dahulu: halaman baharu dimuat setiap kali ada internet.
