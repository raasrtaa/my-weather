# MyWeather

Web prakiraan cuaca untuk Medan dan sekitarnya, dilengkapi model machine learning untuk memprediksi hujan harian.

![Tampilan MyWeather](image.png)

## Fitur

- Cuaca saat ini, prakiraan per jam, harian, dan mingguan
- Latar dan animasi mengikuti kondisi cuaca
- Pencarian lokasi sampai tingkat kelurahan (bergantung kelengkapan data OpenStreetMap)
- Kelembapan, indeks UV, jarak pandang, kualitas udara, matahari terbit dan terbenam
- Muat ulang manual dan otomatis tiap 10 menit
- Prediksi hujan hari ini dari model sendiri (khusus Medan)

## Teknologi

HTML, CSS, JavaScript, Python, scikit-learn, FastAPI

## Cara menjalankan

Web bisa langsung dibuka lewat `index.html` (perlu internet).

Untuk mengaktifkan prediksi model:

```bash
pip install fastapi uvicorn requests pandas numpy scikit-learn joblib
python latih.py
uvicorn app:app
```

`latih.py` membuat `model_medan_v2.joblib`. Setelah server berjalan di `http://127.0.0.1:8000`, muat ulang halaman web.

Notebook `forecasting_medan_ml.ipynb` membutuhkan tambahan `matplotlib` dan `jupyter`.

## Struktur berkas

| Berkas | Fungsi |
|---|---|
| `index.html`, `style.css`, `script.js` | Antarmuka web |
| `fitur.py` | Pengambilan data dan rekayasa fitur |
| `latih.py` | Pelatihan dan evaluasi model |
| `app.py` | API prediksi |
| `forecasting_medan_ml.ipynb` | Dokumentasi alur machine learning |

## Model

- **Target:** hujan berarti (minimal 5 mm per hari) dan jumlah curah hujan
- **Data:** Historical Forecast API Open-Meteo, sejak 2022
- **Pembagian data:** urut waktu, 70% latih, 15% validasi, 15% uji

Hasil pada 269 hari data uji (angka dapat berubah saat dilatih ulang):

| Metrik | Model | Pembanding |
|---|---|---|
| Balanced accuracy | 0,655 | 0,500 (selalu menebak "hujan") |
| Akurasi | 69% | 74% (selalu menebak "hujan") |
| Brier score (kecil lebih baik) | 0,173 | 0,183 (musiman) |
| MAE curah hujan (kecil lebih baik) | 7,02 mm | 7,61 mm (musiman) |

## Keterbatasan

- Peningkatan terhadap pembanding masih kecil, dan akurasi biasa masih di bawah tebakan "selalu hujan".
- Model hanya memakai satu titik koordinat di Medan.
- Model belum memakai prakiraan cuaca untuk hari target.
- Proyek belajar, bukan peringatan cuaca resmi. Untuk peringatan dini, lihat [BMKG](https://www.bmkg.go.id/).

## Sumber data

- Cuaca dan kualitas udara: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0)
- Pencarian lokasi: © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright)

## Pembuat

[Raa](https://github.com/USERNAME)