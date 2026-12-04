# Panduan Rilis & Auto Update LayarChat Studio (.exe)

LayarChat Studio v2.1 menggunakan **`electron-updater`** pada proses utama Electron (`electron/main.cjs`) untuk memeriksa, mengunduh, dan memasang pembaruan aplikasi secara aman dengan konfirmasi pengguna terlebih dahulu.

## 1. Catatan Penting Tentang Mode Build Windows

- Target bawaan di `electron/package.json` saat ini adalah `portable` (`LayarChat-Overlay.exe`) agar mudah dijalankan langsung tanpa instalasi.
- Untuk mengaktifkan **Auto Update dengan Install & Restart otomatis** di Windows, gunakan target **`nsis`** (installer `.exe`) karena `electron-updater` membutuhkan struktur instalasi NSIS + file manifest `latest.yml`.

Contoh penyesuaian `electron/package.json` untuk merilis versi Auto Update:

```json
"build": {
  "appId": "com.layarchat.overlay",
  "productName": "LayarChat-Overlay",
  "icon": "icon.ico",
  "publish": [
    {
      "provider": "generic",
      "url": "https://updates.domainanda.com/layarchat/"
    }
  ],
  "win": {
    "icon": "icon.ico",
    "target": [
      { "target": "nsis", "arch": ["x64"] },
      { "target": "portable", "arch": ["x64"] }
    ]
  }
}
```

Atau jika menggunakan **GitHub Releases**:

```json
"publish": [
  {
    "provider": "github",
    "owner": "username-github-anda",
    "repo": "layarchat-studio"
  }
]
```

## 2. Langkah Build & Publikasi Rilis

1. Naikkan nomor `"version"` pada `electron/package.json` (misalnya `1.0.0` → `1.1.0`).
2. Jalankan build frontend web:
   ```bash
   npm run build
   ```
3. Jalankan build desktop Electron dari folder `electron`:
   ```bash
   cd electron
   npm install
   npx electron-builder --win nsis portable
   ```
4. File output di folder `release/` akan mencakup:
   - `LayarChat-Overlay Setup 1.1.0.exe`
   - `LayarChat-Overlay Setup 1.1.0.exe.blockmap`
   - `latest.yml`
5. Unggah ketiga file tersebut ke server HTTPS (`generic`) atau GitHub Release yang sesuai.

## 3. Konfigurasi Feed URL dari Dalam Aplikasi

Jika Anda tidak menyertakan blok `"publish"` saat build, Anda tetap dapat mengatur server rilis melalui menu **Updates → Konfigurasi Server Release (HTTPS)** di dalam LayarChat Studio.

- Hanya URL **`https://`** yang diterima untuk mencegah risiko MITM / downgrade tidak aman.
- Konfigurasi feed URL dan seluruh pengaturan pengguna (`hotkeys.json`, `localStorage` tema, audio mixer, alert rules) disimpan pada direktori `userData` Windows sehingga **tidak akan hilang** saat aplikasi diperbarui.
