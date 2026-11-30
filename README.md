# Queue V2 • Playwright

Regresi UI untuk Queue V2, dengan struktur TypeScript, Playwright Test, HTML report dan katalog skenario seperti proyek ALIMS. Katalog berisi 72 kasus dari sheet **Skenario** dalam workbook *Skenario Pengujian Queue V2* tanggal 30 November 2026. Setiap kasus memuat ID, referensi PBI, peran, prasyarat, langkah, hasil yang diharapkan dan bukti.

## Mulai di Windows

Gunakan Node.js 22.9+ dan Google Chrome. Instal dependency dengan lockfile proyek.

```powershell
Set-Location C:\Tirto\playwright\queue-test-playwright
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path fixtures.local.json)) { Copy-Item fixtures.example.json fixtures.local.json }
npm run check
npm run coverage
npm run smoke
```

Isi akun di `.env` untuk suite petugas/admin. Git mengabaikan file tersebut. Default target adalah `https://queue-v2.dev.apu`. Bila Chrome menolak sertifikat pada host DEV yang benar, tetapkan `QUEUE_IGNORE_HTTPS_ERRORS=true` khusus run DEV tersebut. Dengan `QUEUE_CHANNEL=chrome`, Playwright memakai instalasi Chrome lokal.

## Perintah

| Perintah | Kegunaan |
|---|---|
| `npm test` | Jalankan pemeriksaan otomatis yang prasyaratnya tersedia. Default satu worker. |
| `npm run smoke` | Monitor, kios belum paired dan satu percobaan login invalid terkontrol. |
| `npm run plan` | Daftar tes Playwright tanpa membuka browser. |
| `npm run coverage` | Cocokkan semua ID katalog dengan judul tes yang terdaftar dan tampilkan kasus terpandu. |
| `npm run journey` | Satu batch transaksi lima loket dengan profil browser independen. |
| `npm run test:ui` | Pilih dan debug tes melalui Playwright UI. |
| `npm test -- --grep QV2-040` | Jalankan tes yang memuat kasus tersebut. Untuk kasus lintas loket, seluruh batch dijalankan agar data prasyarat tersedia. |
| `npm test -- --grep @target` | Kriteria PBI-1001 dan PBI-1002 pada build target. |
| `npm test -- --grep @printer --headed` | Verifikasi penyimpanan printer dan konfirmasi pengiriman Test Print melalui QZ Tray. |
| `npm run guided -- QV2-059` | Tampilkan instruksi uji dengar dan rekam keputusan penguji dengan bukti. Tanpa ID, tampilkan seluruh katalog. |
| `npm run report` | Buka laporan HTML dari run Playwright terakhir. |

## Lima loket dan data transaksi

| Loket | Akun contoh | Kategori awal |
|---|---|---|
| 1 | tirto1 | Academic |
| 2 | tirtoyopmail | Academic |
| 3 | playwright1 | Finance |
| 4 | playwright2 | Student Affairs |
| 5 | playwright3 | Academic, lalu Finance dan Student Affairs |

Untuk `@journey`, isi `QUEUE_USER_1..5`, `QUEUE_PASSWORD_1..5`, kredensial admin dan nama station pada `fixtures.local.json`. Nilai `QUEUE_STATION` di environment dapat menggantikan nama station fixture. Nama station harus sama persis dengan station QA terdaftar. Jalankan pada batch QA tersendiri, dengan kelima loket Available, antrean tiga kategori kosong, dan station tersebut berstatus Device not paired serta tanpa token aktif. Set `QUEUE_RUN_TRANSACTIONS=true`. Tanda ini juga mengaktifkan pengujian pairing dan edit terjemahan sementara jika menjalankan seluruh suite. Project menggunakan satu worker dan tidak mendukung dua batch transaksi dalam waktu bersamaan.

Batch menerbitkan tiket melalui kios, mengambil nomor aktual, menguji FIFO, dua petugas memperebutkan tiket terakhir, recall, no-show, Complete biasa, pindah kategori, pindah loket dan mencocokkan riwayat. Expected result mengacu ke nomor batch, sehingga pengujian tidak memerlukan reset sequence. Cleanup menutup sesi yang dibuka, melepas perangkat, dan mencabut token station QA. Jika terjadi kegagalan, periksa lampiran `rekonsiliasi-run` dan status Operations sebelum mengulang. Tiket yang sudah terbit tetap tercatat di riwayat.

Untuk perubahan target, aktifkan juga `QUEUE_RUN_TARGETS=true`. PBI-1001 menghapus tombol reprint di kios. PBI-1002 menambahkan Complete and call next di samping Complete biasa.

## Perangkat dan pengujian terpandu

- **Printer Windows.** Gunakan QZ Tray yang telah dikonfigurasi untuk Queue DEV. Tetapkan `QUEUE_RUN_PDF=true` untuk QV2-033. Tes memeriksa printer yang tersimpan setelah reload dan pesan konfirmasi pengiriman setelah Test Print. Isi struk dan file keluaran dapat diperiksa terpisah melalui QV2-034/035.
- **Pembatasan role.** Isi `QUEUE_NONADMIN_INDEX` dengan indeks 1–5 untuk akun yang telah dipastikan petugas tanpa akses admin. Tes recovery layout membutuhkan minimal dua baris recovery di Operations.
- **Cakupan.** Sebuah ID yang memiliki pemeriksaan otomatis dapat tetap memerlukan inspeksi manual pada sebagian AC, misalnya ukuran logo terhadap referensi, audio, penilaian UAT dan bukti perangkat. Jalankan `npm run guided -- <ID>` untuk merekam hasil lengkap, termasuk untuk kasus yang belum memiliki implementasi Playwright. Hasil terpandu tersimpan di `test-results/guided/results.jsonl` dan dipisahkan dari laporan otomatis. Masukkan build, nama penguji, hasil aktual, serta lokasi bukti atau blocker.
- **Skenario berjadwal dan operasional.** Gunakan hari layanan yang tepat untuk reset harian, data salinan untuk migrasi/pemulihan, dan perangkat Android untuk RawBT. Instruksi dan expected result per ID tersedia di katalog. Status backlog bukan hasil tes.
- **Bukti.** Laporan ada di `playwright-report/queue`; output dan screenshot kegagalan di `test-results/queue`. Hasil terakhir ditimpa oleh run selanjutnya. Periksa dan samarkan data petugas atau kode pairing pada screenshot sebelum membagikannya. Kredensial dan cookie tidak disimpan sebagai fixture. Trace dinonaktifkan agar nilai form autentikasi tidak terekam.

## Struktur

- `e2e-tests/data/cases.json` — katalog workbook untuk 72 skenario.
- `e2e-tests/support/queue.ts` — login, pemilihan loket, penerbitan tiket dan assertion status.
- `e2e-tests/*.spec.ts` — tes akses, admin, master, pairing, pelayanan, monitor, simulator layout, operasi dan printer.
- `scripts/` — pemeriksaan pemetaan ID dan pencatatan pengujian terpandu.

## GitHub Actions

Jalankan dari **Actions → pilih workflow → Run workflow** setelah workflow berada di default branch repository.

| Workflow | Pilihan | Hasil |
|---|---|---|
| Queue QA - Semua grup | Semua file `e2e-tests/*.spec.ts`, satu per satu | Artifact per spec dan satu ZIP seluruh grup dengan `ringkasan.md` serta HTML per grup. Grup selanjutnya tetap berjalan jika satu grup gagal. |
| Queue QA - Satu grup | Satu file `.spec.ts` dari dropdown | Artifact berisi laporan dan bukti dari spec terpilih. |
| Queue QA - Satu skenario | Satu tes Playwright dari dropdown | Artifact untuk satu tes. Pilihan `@journey` atau `@target` menjalankan batch terkait dengan seluruh prasyarat dan cleanup-nya. |

**Konfigurasi repository**

1. Sediakan runner Windows X64 yang terdaftar untuk repository Queue, memiliki Chrome, dan dapat mengakses Queue DEV. Label default untuk Queue adalah `queue-dev`. Untuk runner berbeda, isi repository variable `QUEUE_RUNNER_LABEL`. Untuk tes printer, QZ Tray dan printer harus dapat diakses oleh akun Windows yang menjalankan runner.
2. Di **Settings → Secrets and variables → Actions**, buat secret `QUEUE_QA_ENV` dengan isi dotenv mengikuti `.env.example`. Untuk run lengkap, isi kredensial, gunakan `QUEUE_NONADMIN_INDEX=5` untuk playwright3, serta atur `QUEUE_RUN_TRANSACTIONS`, `QUEUE_RUN_TARGETS`, dan `QUEUE_RUN_PDF` sesuai fitur yang akan dijalankan. Flag yang dinonaktifkan menghasilkan skip dengan alasan dari Playwright.
3. Untuk override pemetaan station atau counter, masukkan isi `fixtures.local.json` sebagai secret opsional `QUEUE_QA_FIXTURES`. Tanpa override, checkout bersih memakai `fixtures.example.json`. Konfigurasi CI diteruskan ke proses tes. Direktori upload hanya memuat hasil tes.
4. Aktifkan **Issues** pada repository dan izinkan workflow menggunakan `issues: write`. Job pelaporan menggunakan `GITHUB_TOKEN`. Job perencanaan dan pelaporan berjalan di Ubuntu GitHub-hosted; eksekusi browser berjalan di runner Windows internal.

Pada mode **Semua grup**, setiap `spec.ts` memublikasikan satu issue per skenario gagal sesudah artifact grup diunggah. Setelah seluruh grup selesai, hanya skenario gagal yang diuji ulang satu per satu. Hasil uji ulang dan tautan artifact masuk sebagai komentar. Issue ditutup hanya jika skenario yang sama benar-benar lulus. Skenario yang dilewati tidak menghasilkan issue. Ringkasan awal tersedia di Actions. Status workflow menjadi sukses jika semua skenario yang awalnya gagal lulus saat uji ulang dan seluruh tahap CI berhasil. Kegagalan awal tetap tercatat di issue dan artifact. Mode satu spec dan satu skenario tetap memakai issue ringkasan per run. Artifact HTML dan lampiran tersedia selama 14 hari.

Ketiga mode menggunakan grup concurrency yang sama agar dua workflow Queue tidak menggunakan loket yang sama secara bersamaan. Saat menambah atau mengganti nama tes, perbarui dropdown single/spec agar sesuai dengan `npm run plan`; mode semua grup menemukan file spec secara otomatis.


