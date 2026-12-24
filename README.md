# ✦ Aura World

**Aura World** adalah proyek game web sosial 3D online ringan (berbasis Three.js / WebGL) yang menggabungkan kustomisasi avatar humanoid stylish ala IMVU dengan kebebasan berjalan dan bersosialisasi di dunia 3D ala Roblox, dirancang responsif untuk browser HP (portrait & landscape) maupun PC.

🔗 **Live Demo (GitHub Pages):** https://neilaura-dev.github.io/aura-world/

## Fitur Tahap 1 (MVP Playable)
- **Dunia 3D Alun-Alun & Kafe Kota Ringan untuk HP**:
  - Air mancur interaktif beranimasi, **Kafe Aura** dengan lampu gantung & sofa/kursi yang bisa diduduki, bangku taman, pohon bergaya halus, lampu jalan yang menyala otomatis saat malam, papan nama kota dinamis, serta siklus langit siang–senja–malam mengikuti jam lokal kota.
  - Kontrol sentuh HP (**joystick virtual** jalan/lari, geser layar 360° & cubit zoom kamera, tombol **Duduk**, **Lompat**, **Emote**) + dukungan **WASD + Mouse** untuk PC.
  - Mode grafik **Ringan** & **Standar** (pembatasan DPR & bayangan agar tetap halus 30–60 FPS di HP).
- **Avatar 3D Humanoid Stylish + Siap `.GLB`/`.VRM`**:
  - Kustomisasi langsung di halaman login maupun di dalam game (Wardrobe): nama karakter, gender (Cowok/Cewek), warna kulit, warna mata, 6 gaya rambut + warna, 5 gaya atasan (Jaket, Kaos, Hoodie, Dress, Kemeja), 3 gaya bawahan, dan 3 gaya sepatu.
  - Animasi mulus: *idle*, jalan, lari, lompat, duduk di kursi/sofa, duduk santai, melambai, joget, dan tepuk tangan.
  - Arsitektur `src/engine/AvatarLoader.ts` siap pakai untuk memuat file `.glb` / `.vrm` (VRoid Studio, Blender, Sketchfab, Tripo3D).
- **Multiplayer Real-Time Langsung Jalan di HTTPS GitHub Pages**:
  - Sinkronisasi posisi, arah hadap, animasi, tampilan avatar, nama di atas kepala, serta **chat bubble 3D** dan panel obrolan room secara real-time melalui **MQTT over WSS** dengan failover broker otomatis (`broker.emqx.io` & `broker.hivemq.com`).
- **Auto-Spawn Sesuai Wilayah & Peta / Portal Wilayah**:
  - Deteksi otomatis kota/provinsi/negara pemain lewat IP Geolocation (level kota demi privasi) plus opsi pilih kota manual.
  - Fitur **🌍 Peta & Portal Wilayah** untuk berpindah antar kota atau berkumpul di **🏛️ Global Plaza (Hub Utama)** lengkap dengan daftar pemain online.

## Pengembangan Lokal
```bash
npm install
npm run dev
```

## Build Produksi
```bash
npm run build
```
