# OPENCODE MOBILE MOD

Aplikasi klien Android sumber terbuka untuk agen pengkodean AI opencode. Pengkodean berbantuan AI dari ponsel Anda — Android.

> **Tidak berafiliasi dengan opencode.** OpenCode Mobile Mod adalah klien independen yang dibangun oleh komunitas dan tidak dibuat oleh, didukung oleh, atau berafiliasi dengan tim opencode/Anomaly. Aplikasi ini berkomunikasi dengan server opencode yang Anda jalankan sendiri, menggunakan API HTTP terbuka milik opencode.

**Baru:** ketuk **"Coba Demo"** di aplikasi untuk melihat agen memperbaiki bug sungguhan — penalaran, pencarian (grep), perbandingan (diff), permintaan izin — dalam waktu sekitar 30 detik, tanpa memerlukan server.

## Instal (Android)
Saat ini ada satu cara yang berfungsi untuk menginstal OpenCode Mobile Mod (Android):
1. **APK yang ditandatangani langsung** — unduh rilis terbaru dan instal secara manual: [https://github.com/ryhardiyan/opencode/releases/](https://github.com/ryhardiyan/opencode/releases/)

## Persyaratan Perangkat
- **Android 7.0 (API 24) atau yang lebih baru.** SDK minimum ditetapkan pada 24, sehingga perangkat Android 11 (API 30) dan Android 12 (API 31) sepenuhnya didukung, termasuk ponsel yang tidak pernah menerima pembaruan setelah Android 12.
- **Server opencode** yang dihosting sendiri dan dapat diakses oleh ponsel (lihat Mulai Cepat).

OpenCode Mobile Mod adalah aplikasi React Native/Expo yang menghadirkan kekuatan agen pengkodean AI OpenCode ke ponsel Anda. Hubungkan ke server OpenCode yang Anda host sendiri melalui jaringan lokal Anda, Cloudflare Tunnel, ngrok, atau Tailscale — dan tulis, tinjau, serta kirim kode dari mana saja. Klien seluler ini gratis dan open-source di bawah lisensi MIT. Tidak ada pembatasan fitur, tidak ada telemetri yang tidak Anda setujui, dan tidak ada jaringan iklan.

## Fitur
- **Mode demo offline** — ketuk "Coba Demo" untuk melihat panduan perbaikan bug lengkap (penalaran → grep → diff → permintaan izin) tanpa pengaturan apa pun, langsung dari keadaan kosong.
- **Koneksi ganda** — mengelola beberapa server opencode (jaringan lokal, Cloudflare Tunnel, ngrok, atau Tailscale).
- **Pembukaan kunci biometrik** — Face ID, Touch ID, atau sidik jari Android melindungi aplikasi dan pengiriman pesan individual.
- **Streaming chat** — respons streaming token demi token langsung dari server opencode Anda.
- **Penampil perbedaan** — tampilan perbedaan berdampingan langsung dari setiap perubahan file yang dilakukan agen.
- **Persetujuan panggilan alat** — meninjau dan menyetujui (atau menolak) panggilan alat sebelum agen mengeksekusinya.
- **Penyimpanan kredensial yang aman** — kredensial server disimpan di Android Keystore melalui `expo-secure-store`.
- **Manajemen sesi** — menelusuri, membuat, dan melanjutkan sesi pengkodean.

## Mulai Cepat
Belum punya server? Instal aplikasinya dan ketuk **Coba Demo** di layar Sesi terlebih dahulu — tidak perlu pengaturan. Aplikasi ini akan memutar ulang sesi perbaikan bug yang telah diprogram melalui UI obrolan, perbedaan, dan persetujuan izin aplikasi yang sebenarnya, secara offline, dalam waktu sekitar 30 detik.

### Langkah 1 — Jalankan opencode di komputer Anda
```bash
# Install opencode (if you haven't already)
npm install -g opencode-ai

# Run opencode in server mode
OPENCODE_SERVER_PASSWORD=yourpassword opencode serve --hostname 0.0.0.0 --port 4096
```

### Langkah 2 — Instal Opencode Mobile Mod
Unduh APK langsung dari halaman Releases (atau buat dari kode sumber — lihat CONTRIBUTING.md).

### Langkah 3 — Tambahkan koneksi di aplikasi
Buka aplikasi, ketuk Tambah Koneksi, dan pilih jenis koneksi Anda:
- **Jaringan lokal** — IP LAN mesin Anda, misalnya `http://192.168.1.100:4096`
- **Terowongan** — URL Terowongan Cloudflare atau ngrok, misalnya `https://my-opencode.trycloudflare.com`
- **Tailscale** — IP Tailscale mesin Anda, misalnya `http://100.x.x.x:4096`
- **opencode Cloud (direncanakan — belum diluncurkan)** — hosting terkelola sekali sentuh, tanpa perlu menjalankan server.

Masukkan kata sandi yang Anda atur di Langkah 1, ketuk Hubungkan, dan Anda berhasil masuk.

## Cara Kerjanya
OpenCode Mobile Mod adalah aplikasi klien ringan. Aplikasi ini menggunakan API HTTP + SSE OpenCode: mendaftarkan sesi, mengirim pesan, melakukan streaming respons, dan berlangganan peristiwa perubahan file. Semua panggilan model AI ditangani oleh server OpenCode Anda — Anda menggunakan kunci API Anda sendiri (OpenAI, Anthropic, dll.) dan aplikasi tidak pernah menyentuhnya. Aplikasi ini tidak pernah memproksikan kode atau percakapan Anda melalui server kami.

```
┌─────────────────────────────────────┐
│       Opencode Mobile Mod           │
│  (React Native / Expo, this repo)   │
└──────────────┬──────────────────────┘
               │  HTTP + SSE
               │  (local network / tunnel)
               ▼
┌─────────────────────────────────────┐
│       opencode server               │
│  (github.com/sst/opencode, MIT)     │
│  Running on your laptop / VPS       │
└──────────────┬──────────────────────┘
               │  API calls
               ▼
┌─────────────────────────────────────┐
│   Your AI provider                  │
│  (OpenAI / Anthropic / Gemini / …)  │
│  Your keys, your bill               │
└─────────────────────────────────────┘
```

## Ucapan Terima Kasih
Terima kasih kepada proyek asli dzianisv/opencode-mobile dan komunitas open-source.

## Lisensi
Lisensi MIT
