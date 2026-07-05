# KasirKu Suite 🛒

**KasirKu Suite** adalah aplikasi Point of Sale (POS) kasir modern, serverless, dan full-stack yang menggunakan Google Workspace (Google Sheets & Google Drive) sebagai database tangguh (durable cloud ledger).

Aplikasi ini dibangun menggunakan **React 18**, **Vite**, **TypeScript**, dan **Tailwind CSS**, dengan autentikasi aman melalui **Firebase Authentication** yang terintegrasi langsung dengan Google POS API scopes.

---

## ✨ Fitur Utama

1. **Google Sheets Database**: Katalog produk, tingkat stok, dan transaksi harian kasir disimpan dengan aman di dalam baris spreadsheet standar milik Anda.
2. **Google Drive Receipts Log**: Setiap penjualan yang diselesaikan akan otomatis dikompilasi menjadi file HTML bukti pembayaran (receipt) web dan disimpan di dalam folder Google Drive Anda.
3. **Transaksi Kasir Real-time**: Pembayaran tunai dengan kalkulator kembalian otomatis, struk transaksi, dan update stok secara instan.
4. **Database Diagnostik**: Konsol sinkronisasi aktivitas real-time untuk memeriksa status koneksi ke Google Sheets dan Google Drive.

---

## 🛠️ Persyaratan Sistem

Sebelum menjalankan aplikasi secara lokal atau men-deploy-nya, pastikan Anda telah menginstal:
- [Node.js](https://nodejs.org/) (Versi 18 atau lebih tinggi)
- npm (bawaan dari Node.js)

---

## 🚀 Cara Menjalankan Secara Lokal

Ikuti langkah-langkah berikut untuk menjalankan proyek ini di komputer lokal Anda:

### 1. Kloning Repositori
Jika Anda telah mengekspor proyek ini ke GitHub, kloning repositori tersebut ke lokal Anda:
```bash
git clone <URL_REPOSITORI_ANDA>
cd <NAMA_FOLDER_PROYEK>
```

### 2. Instalasi Dependensi
Instal semua pustaka (library) yang diperlukan untuk menjalankan aplikasi:
```bash
npm install
```

### 3. Konfigurasi Firebase
Aplikasi ini membutuhkan file konfigurasi Firebase bernama `firebase-applet-config.json` di direktori root. File ini berisi kredensial Firebase milik Anda. Formatnya adalah sebagai berikut:

```json
{
  "apiKey": "AIzaSy...",
  "authDomain": "proyek-anda.firebaseapp.com",
  "projectId": "proyek-anda",
  "storageBucket": "proyek-anda.appspot.com",
  "messagingSenderId": "1234567890",
  "appId": "1:1234567890:web:abcdef..."
}
```

*Catatan: Jika Anda mengekspor file ini langsung dari Google AI Studio, file `firebase-applet-config.json` sudah disertakan secara otomatis.*

### 4. Jalankan Server Pengembangan
Mulai aplikasi dalam mode pengembangan lokal:
```bash
npm run dev
```

Aplikasi Anda akan berjalan di alamat `http://localhost:3000` (atau port default Vite lainnya yang tampil pada terminal).

---

## 🔒 Konfigurasi Firebase & Google Sign-In (Penting)

Agar fitur autentikasi Google Sign-In serta sinkronisasi Google Sheets & Google Drive dapat berfungsi secara normal pada domain kustom Anda atau pada `localhost`, Anda perlu mengonfigurasinya di Firebase Console:

### Langkah 1: Aktifkan Google Sign-In Provider
1. Buka [Firebase Console](https://console.firebase.google.com/).
2. Pilih proyek Firebase Anda.
3. Navigasikan ke **Build** > **Authentication** > **Sign-in method**.
4. Klik **Add new provider** dan pilih **Google**.
5. Aktifkan dan masukkan email dukungan proyek Anda, kemudian klik **Save**.

### Langkah 2: Daftarkan Google API Scopes (Penting!)
Agar Firebase Auth dapat meminta izin akses ke Google Sheets dan Google Drive milik pengguna:
1. Buka [Google Cloud Console](https://console.cloud.google.com/) menggunakan akun yang sama.
2. Pilih proyek Google Cloud yang berasosiasi dengan proyek Firebase Anda.
3. Navigasikan ke **APIs & Services** > **OAuth consent screen**.
4. Edit konfigurasi consent screen Anda.
5. Pada bagian **Scopes**, tambahkan scope berikut:
   - `.../auth/spreadsheets` (untuk mengelola Google Sheets)
   - `.../auth/drive.file` (untuk mengunggah file bukti pembayaran ke Google Drive)
6. Simpan konfigurasi tersebut.

### Langkah 3: Tambahkan Domain Resmi (Authorized Domains)
Agar login tidak diblokir saat diakses dari domain kustom atau hosting:
1. Kembali ke **Firebase Console** > **Authentication** > **Settings** > **Authorized domains**.
2. Tambahkan domain tempat Anda men-deploy aplikasi ini (misalnya: `username.github.io` atau `domain-anda.com`).
3. Tambahkan juga `localhost` jika Anda menguji secara lokal.

---

## 🚀 Cara Men-deploy (Hosting)

### Alternatif 1: GitHub Pages
Anda dapat men-deploy aplikasi ini secara gratis di GitHub Pages:
1. Instal package `gh-pages` sebagai dev dependency:
   ```bash
   npm install gh-pages --save-dev
   ```
2. Tambahkan baris berikut di dalam file `vite.config.ts` Anda untuk mengatur base path (sesuaikan dengan nama repositori Anda):
   ```ts
   base: "/nama-repositori-anda/",
   ```
3. Tambahkan script berikut di dalam `package.json` di bagian `"scripts"`:
   ```json
   "predeploy": "npm run build",
   "deploy": "gh-pages -d dist"
   ```
4. Jalankan perintah deploy:
   ```bash
   npm run deploy
   ```

### Alternatif 2: Vercel / Netlify
Cukup hubungkan repositori GitHub Anda ke Vercel atau Netlify. Konfigurasi build secara otomatis akan mendeteksi Vite:
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

---

## 🎨 Tumpukan Teknologi (Tech Stack)
- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide Icons, Framer Motion
- **Database & Cloud Ledger**: Google Sheets API & Google Drive API (via direct OAuth user token)
- **Autentikasi**: Firebase Authentication (Google OAuth provider dengan custom scopes)
- **Build Tool**: Vite

---

Dibuat dengan ❤️ untuk kemudahan operasional UMKM Indonesia.
