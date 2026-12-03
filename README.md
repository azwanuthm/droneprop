# Studio Reka Bentuk Propeller Dron & Prop Guard (UAV CAD + BEMT)

Aplikasi web interaktif berasaskan klien (*client-side*) untuk reka bentuk parametrik propeller dron (UAV), analisis aerodinamik **Blade Element Momentum Theory (BEMT)**, reka bentuk **Prop Guard / Cinewhoop Duct**, serta eksport terus ke fail **`.STEP` (NURBS Multi-Body)** dan **`.STL`** dalam unit milimeter (mm).

## Ciri Utama
- **Enjin Fizik BEMT Berulang (20 Segmen):** Menyelesaikan keseimbangan momentum dan elemen bilah secara berangka (*bisection*) dengan **Prandtl Tip & Root Loss**, menyokong mod **Hover ($V_\infty = 0$)** dan **Terbang Maju / Mendaki ($V_\infty > 0$)**.
- **Profil Aerofoil UAV Low-Re:** Pilihan profil **Clark Y**, **NACA 4412**, **Eppler E63**, dan **Thin Cambered**.
- **Tatanama Industri Automatik:** Menjana kod piawai seperti `5045-3B (CCW)` secara masa nyata.
- **2 Workspace Segerak:**
  1. **Propeller:** Pilihan *planform* (Standard/APC, Elliptical, Bullnose, Scimitar), suis **CW / CCW**, jenis *hub* piawai (5mm M5, T-Mount, 6mm/8mm), dan padanan kuasa dron (TWR, Arus, Masa Terbang).
  2. **Prop Guard / Duct:** Reka bentuk *Cinewhoop Duct* dengan *inlet lip* aerodinamik, *tip clearance* auto-sync, topang pemasangan motor, serta **CFD Rotating Domain** lutsinar.
- **Eksport CAD Sedia CFD & 3D Print:** Eksport `.STEP` (1 Bilah, Propeller, Duct, dan *Multi-Body CFD Assembly*) melalui Web Worker OpenCascade/Replicad, eksport `.STL`/`.OBJ`, serta **Laporan Pengiraan & Panduan CFD (.html)**.

## Cara Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```

## Deploy ke Vercel / GitHub
1. Muat naik semua fail projek ini ke repositori GitHub anda.
2. Import repositori ke [Vercel](https://vercel.com) (Framework Preset: **Vite**).
3. Klik **Deploy** — tiada konfigurasi pelayan tambahan diperlukan.
