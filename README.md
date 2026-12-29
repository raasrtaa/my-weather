# MyWeather

Web prakiraan cuaca Kota Medan sampai tingkat kelurahan, dilengkapi model machine learning untuk memprediksi hujan harian.

![Tampilan MyWeather](image.png)

## Fitur

- Cuaca terkini, prakiraan per jam, harian (termasuk kemarin), dan mingguan
- Grafik curah hujan 12 jam ke depan beserta perkiraan jam turun hujan
- Latar, animasi hujan, dan kartu saran payung yang mengikuti prakiraan
- Pencarian kecamatan dan kelurahan di Kota Medan
- Kelembapan, indeks UV, jarak pandang, kualitas udara, titik embun, matahari terbit dan terbenam
- Radar dan peta prakiraan hujan
- Muat ulang manual dan otomatis tiap 10 menit
- Prediksi hujan harian dari model sendiri
- Tampilan responsif untuk HP, tablet, dan desktop

## Teknologi

HTML, CSS, JavaScript, Python, pandas, scikit-learn, FastAPI

## Menjalankan di komputer

Buka `index.html` di browser (perlu internet).

Untuk mengaktifkan prediksi model:

```bash
pip install -r requirements.txt
python latih.py
uvicorn app:app
```

`latih.py` membuat `model_medan_v2.joblib`. Setelah server berjalan di `http://127.0.0.1:8000`, muat ulang halaman web.

Untuk memperbarui daftar wilayah pencarian:

```bash
python ambil_wilayah.py
```

## Struktur berkas

| Berkas | Fungsi |
|---|---|
| `index.html`, `style.css`, `script.js` | Antarmuka web |
| `wilayah.js` | Daftar wilayah Kota Medan untuk pencarian |
| `ambil_wilayah.py` | Pembuat `wilayah.js` dari data OpenStreetMap |
| `fitur.py` | Pengambilan data dan rekayasa fitur |
| `latih.py` | Pelatihan dan evaluasi model |
| `app.py` | API prediksi (`/prediksi?lat=..&lon=..`) |

## Model

- **Target:** hujan berarti (minimal 5 mm per hari) dan jumlah curah hujan
- **Data:** Historical Forecast API Open-Meteo sejak 2022, dari 8 titik di Kota Medan
- **Pembagian data:** menurut tanggal, 70% latih, 15% validasi, 15% uji

Hasil pada data uji 269 hari x 8 titik (angka dapat berubah saat dilatih ulang):

| Metrik | Model | Pembanding |
|---|---|---|
| Balanced accuracy | 0,661 | 0,500 (selalu menebak "hujan") |
| Akurasi | 69,9% | 69,9% (selalu menebak "hujan") |
| Brier score (kecil lebih baik) | 0,183 | 0,190 (musiman) |
| MAE curah hujan (kecil lebih baik) | 7,11 mm | 7,33 mm (musiman) |

Kalibrasi peluang cukup dekat dengan kenyataan pada rentang sekitar 55% sampai 90%.

## Keterbatasan

- Peningkatan terhadap tebakan musiman masih kecil.
- Pemeriksaan kinerja per 30 hari menandai model perlu dilatih ulang, jadi kinerjanya perlu dipantau.
- Titik latih yang berdekatan dapat memiliki data yang hampir sama.
- Model belum memakai prakiraan cuaca untuk hari target.
- Cuaca yang ditampilkan adalah keluaran model prakiraan, bukan pengamatan di lokasi.

Proyek belajar, bukan peringatan cuaca resmi. Untuk peringatan dini, lihat [BMKG](https://www.bmkg.go.id/).

## Sumber data dan layanan

- Cuaca dan kualitas udara: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0)
- Data lokasi: © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright), lewat Nominatim dan Overpass
- Peta: [Windy.com](https://www.windy.com/)

## Pembuat

[Raa](https://github.com/USERNAME)