# Panduan Build APK Android (MediaFire) & Aplikasi iOS — Luthfi Hijrah

Proyek **Luthfi Hijrah** sudah dikonfigurasi dengan **Capacitor** (`capacitor.config.ts`), penjadwalan alarm Adzan latar belakang (`@capacitor/local-notifications`), dan **GitHub Actions** (`.github/workflows/build-android-apk.yml`) sehingga bisa dibuild langsung dari HP tanpa komputer atau lewat Android Studio di laptop.

---

## 0. Cara Build & Rilis Otomatis Hanya Pakai HP (Tanpa Komputer)
1. Push / kirim proyek ini ke akun **GitHub** Anda (bisa langsung dari fitur GitHub di AI Studio).
2. Buka repositori Anda di browser HP (`github.com`), lalu masuk ke tab **Actions**.
3. Pilih workflow **Build Luthfi Hijrah Android APK** (jika belum berjalan otomatis, tekan **Run workflow**).
4. Tunggu sekitar 3–5 menit hingga muncul centang hijau.
5. Setelah selesai, file **`Luthfi-Hijrah-Android.apk`** otomatis diterbitkan ke menu **Releases (`latest-apk`)** sekaligus tersedia di **Artifacts** (`.zip`).
6. Buka panel **Database Owner** di aplikasi web Luthfi Hijrah, masukkan alamat repo GitHub Anda (atau tautan MediaFire), lalu klik **Simpan & Cek Rilis** agar tombol **Download APK Android** langsung aktif untuk semua pengunjung web!

---

## 1. Persiapan di Komputer / Laptop (Opsional)
Pastikan sudah terpasang:
- **Node.js 20+**
- **Android Studio** + Android SDK (untuk membuat file `.apk` Android)
- **macOS + Xcode** (khusus jika ingin build aplikasi iOS)

Unduh/salin seluruh folder proyek ini ke komputer Anda, lalu jalankan:
```bash
npm install
npm run build
```

---

## 2. Membuat Proyek Native Android (.apk untuk MediaFire)
1. Tambahkan platform Android (cukup sekali di awal):
   ```bash
   npx cap add android
   ```
2. Salin suara Adzan untuk notifikasi latar belakang saat aplikasi ditutup/layar terkunci:
   - Buat folder `android/app/src/main/res/raw/`
   - Salin salah satu file MP3 dari `public/assets/aistudio/` (misalnya `mecca_56_22_43ade766.mp3`) dan beri nama:
     `android/app/src/main/res/raw/adzan_alarm.mp3`
3. Buka `android/app/src/main/AndroidManifest.xml` dan pastikan izin berikut ada di dalam `<manifest>`:
   ```xml
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
   <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
   <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
   ```
4. Pasang 4 Widget Layar Utama Android & sinkronkan aset web ke proyek Android:
   ```bash
   node scripts/inject-android-widgets.mjs
   npm run cap:sync
   npm run cap:android
   ```
5. Di **Android Studio**:
   - Tunggu proses *Gradle Sync* selesai.
   - Untuk file `.apk` siap bagikan di **MediaFire**: pilih menu **Build → Build Bundle(s) / APK(s) → Build APK(s)** (atau **Build → Generate Signed Bundle / APK → APK** untuk versi rilis resmi).
   - File APK akan tersedia di `android/app/build/outputs/apk/debug/app-debug.apk` (atau `release/app-release.apk`).
   - Unggah file `.apk` tersebut ke akun **MediaFire** Anda untuk dibagikan.

---

## 3. Membuat Proyek Native iOS (Khusus macOS + Xcode)
1. Tambahkan platform iOS & sinkronkan:
   ```bash
   npx cap add ios
   npm run cap:sync
   npm run cap:ios
   ```
2. Tambahkan file audio `adzan_alarm.mp3` ke bundle resource Xcode (maksimal 30 detik sesuai aturan notifikasi iOS, atau gunakan notifikasi pengingat lokal standar).
3. Atur *Signing & Capabilities* dengan akun Apple Developer, lalu distribusikan melalui **TestFlight** atau **App Store** (iOS tidak mendukung instalasi bebas file mentah seperti APK dari MediaFire).
