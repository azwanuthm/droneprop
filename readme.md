# Studio CAD Propeller & Kawalan Dron
**UAV • BEMT • PID • CFD**

Makmal kejuruteraan maya berasaskan web (3D interaktif) yang menghubungkan teori **aerodinamik bilah (BEMT)**, **kejuruteraan struktur & bahan**, **reka bentuk CAD/CFD**, dan **mekatronik kawalan penerbangan (Flight Controller / PID)** dalam satu platform bersepadu untuk pembelajaran peringkat sarjana muda.

---

## Ciri-Ciri Utama

### 1. Tab 1: Reka Bentuk Propeller (BEMT 20-Segmen & Geometri 3D)
* **Enjin Aerodinamik BEMT:** Mengira daya tujahan ($T$), tork ($Q$), kuasa elektrik ($P$), *Figure of Merit* (FM), nombor Mach hujung bilah, serta taburan daya sepanjang span ($dT/dr$) dan sudut serang ($\alpha$) dengan **Faktor Kehilangan Hujung Prandtl ($F_{\text{tip}}$)**.
* **Geometri 3D Industri:** Menyokong pelarasan **Sweep**, **Rake (*Pre-coning*)**, **Tip Taper**, pilihan keratan aerofoil, hab piawai, serta suis putaran **CW / CCW** dengan *winding order* sah untuk cetakan 3D.
* **Analisis Struktur & Bahan:** Pengiraan tegasan emparan pangkal (*centrifugal root stress*), Faktor Keselamatan (SF), rujukan imbangan **ISO 21940-11 (G 6.3)**, dan pilihan bahan kejuruteraan (PC, PA6-GF30, CFRP, dsb.).
* **Graf 2D Masa Nyata:** Paparan profil aerofoil, **Segitiga Halaju (75%R)**, dan lengkung taburan beban span.

### 2. Tab 2: Prop Guard / Duct
* Penjanaan geometri *duct* / pelindung propeller 3D dan penilaian kelegaan hujung bilah (*tip clearance*).

### 3. Tab 3: Kawalan Dron (Quadcopter X-Frame & Flight Controller PID)
* **Model 3D Quadcopter Gaya Produksi:** Memasang 4 klon propeller sebenar daripada Tab 1 (2×CW & 2×CCW) secara automatik pada rangka X-Frame lengkap dengan putaran masa nyata, cakera *motion-blur*, dan arka arah putaran.
* **Kad Telemetri 3D Hidup pada Motor (`M1`–`M4`):** Memaparkan RPM, daya tujahan (gf), dan bar beban (`0%–100%`) terus di atas setiap rotor dengan kod warna dinamik (Normal, Aktif PID, Tepu 100%, Mati).
* ***Motor Mixer* 4-Saluran & Senario 1-Klik:** Kawalan **Throttle, Pitch, Roll, dan Yaw** bersama butang pantas (*Hover Pegun, Naik, Maju, Oleng, Pusing Yaw*).
* **Simulasi *Flight Controller* (PID) & Angin Lintang:**
  * Suis **`FC: ON / OFF`** untuk perbandingan terus kestabilan dron dengan dan tanpa gelung PID.
  * Kuasa kawalan PID bergantung secara fizikal pada *Throttle* — menunjukkan fenomena sebenar **Ketepuan Motor (*Upper-End Motor Saturation*)** pada *Throttle* penuh dan **Jatuh Bebas** pada *Throttle* sifar.
  * **Kunci Yaw Automatik (`0°`):** Mengunci paksi Yaw semasa ujian angin sisi untuk mengekalkan integriti eksperimen terkawal PID 1-paksi.
* **Panel Telemetri Kanan Dinamik (Tab 3):**
  1. **Segitiga Halaju Dinamik (75%R):** Membandingkan keadaan *Hover* vs. tindakan pembetulan FC serta kesan halaju angin sisi (*Advancing vs. Retreating*).
  2. **Osiloskop PID 2-Garisan:** Memplot sudut ralat sebenar ($\theta$) bersama tindakan pembetulan PID (*output*) secara serentak, dilengkapi kapsyen tafsiran fasa **P, I, D** secara masa nyata.
  3. **Orkestra 4 Bidang Kejuruteraan:** Menunjukkan aliran sebab-akibat gelung tertutup antara **Aerodinamik $\rightarrow$ Kawalan (FC/PID) $\rightarrow$ Elektrik (ESC) $\rightarrow$ Mekanikal (Propeller)**.

---

## Eksport CAD & Laporan Makmal Pelajar
* **Eksport Geometri 3D:** Menyokong muat turun fail **`.STEP`** (permukaan NURBS untuk analisis CFD 3D di SolidWorks / ANSYS / Fusion 360) dan **`.STL`** (sedia untuk cetakan 3D FDM/SLA).
* **Laporan Makmal HTML (*Design by Intent*):** Menjana laporan lengkap merangkumi parameter reka bentuk Tab 1–2, **Bahagian 8: Pengesahan Kawalan Quadcopter & Kestabilan PID (Tab 3)**, jadual beban `M1`–`M4`, dan soalan refleksi kejuruteraan, serta ringkasan teks `.txt`.

---

## Struktur Fail Utama

```text
├── index.html          # Antara muka utama (3 Tab: Propeller, Duct, Kawalan Dron)
├── main.js             # Pengurusan keadaan aplikasi, acara UI & gelung animasi
├── aeroMath.js         # Enjin fizik 1D BEMT 20-segmen, Prandtl tip-loss & struktur
├── propBuilder.js      # Pembina geometri 3D bilah (Sweep, Rake, Taper, CW/CCW)
├── quadBuilder.js      # Pembina 3D Quadcopter, enjin fizik PID, kad motor & graf Tab 3
├── viewer3D.js         # Pengurus kanvas Three.js, kamera, pencahayaan & kawalan orbit
├── paramExporter.js    # Penjana eksport .STEP, .STL, Laporan HTML & ringkasan .txt
└── panduan.html        # Halaman rujukan teori BEMT & panduan penggunaan
```

---

## Cara Menjalankan Secara Tempatan

Aplikasi ini menggunakan modul ES6 tulen (*vanilla JavaScript* + Three.js melalui CDN/importmap) tanpa memerlukan proses kompilasi yang rumit.

1. Klon repositori ini:
   ```bash
   git clone https://github.com/azwanuthm/droneprop.git
   cd droneprop
   ```
2. Jalankan pelayan tempatan (*local server*), contohnya menggunakan VS Code **Live Server** atau Python:
   ```bash
   python -m http.server 8000
   ```
3. Buka pelayar dan layari `http://localhost:8000`.

---

## Penggunaan & Penempatan (*Deployment*)
Projek ini dihoskan secara automatik melalui **Vercel** daripada cabang utama GitHub. Sebarang kemas kini yang di-*commit* ke repositori akan dibina semula secara automatik.