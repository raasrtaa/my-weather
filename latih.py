import time
from datetime import date, timedelta
from pathlib import Path
import requests
import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, confusion_matrix, mean_absolute_error
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from fitur import AMBANG_HUJAN, TITIK, ambil, fitur_semua

# Arsip keluaran model prakiraan: sumber yang sejenis dengan data yang dipakai app.py
data, bagian = [], []
for lat, lon in TITIK:
    akhir = str(date.today() - timedelta(days=2))
    berkas = Path("cache") / f"{lat}_{lon}_{akhir}.csv"
    if berkas.exists():  # sudah terunduh, tidak perlu minta lagi
        t = pd.read_csv(berkas, index_col="date", parse_dates=True).asfreq("D")
    else:
        for percobaan in range(6):
            try:
                t = ambil("https://historical-forecast-api.open-meteo.com/v1/forecast", lat, lon,
                          start_date="2022-01-01", end_date=akhir)
                break
            except requests.HTTPError as e:
                if e.response.status_code != 429 or percobaan == 5:
                    raise
                print("Kena batas permintaan, menunggu 65 detik...")
                time.sleep(65)
        berkas.parent.mkdir(exist_ok=True)
        t.to_csv(berkas)
        time.sleep(10)
    t["lat"], t["lon"] = lat, lon
    data.append(t)
    bagian.append(fitur_semua(t).assign(target=t["hujan"].shift(-1)))  # per titik, agar tidak tercampur
d = pd.concat(data)

X = fitur_semua(data[0]).columns
semua = pd.concat(bagian).dropna().sort_index(kind="stable")
X, y = semua[list(X)], semua["target"]
yk = (y >= AMBANG_HUJAN).astype(int)

# Dibagi menurut TANGGAL, supaya hari yang sama tidak ada di data latih dan uji sekaligus
tanggal = X.index
unik = tanggal.unique()
a, b = unik[int(len(unik) * 0.70)], unik[int(len(unik) * 0.85)]
jeda = pd.Timedelta(days=1)
latih, val = tanggal < a - jeda, (tanggal >= a) & (tanggal < b - jeda)
uji, gabung = tanggal >= b, tanggal < b - jeda

# 1) Hujan atau tidak
klas = [make_pipeline(StandardScaler(), LogisticRegression(C=c, max_iter=5000)) for c in (0.01, 0.1, 1)]
klas += [RandomForestClassifier(n_estimators=300, min_samples_leaf=m, random_state=42) for m in (10, 30)]
skor = [brier_score_loss(yk.iloc[val], clone(m).fit(X.iloc[latih], yk.iloc[latih]).predict_proba(X.iloc[val])[:, 1]) for m in klas]
terbaik_k = klas[int(np.argmin(skor))]
p_val = clone(terbaik_k).fit(X.iloc[latih], yk.iloc[latih]).predict_proba(X.iloc[val])[:, 1]
batas = max(np.arange(0.2, 0.81, 0.02), key=lambda t: balanced_accuracy_score(yk.iloc[val], p_val >= t))

# 2) Jumlah curah hujan (mm)
reg = [make_pipeline(StandardScaler(), Ridge(alpha=al)) for al in (10, 100, 1000)]
reg += [RandomForestRegressor(n_estimators=300, min_samples_leaf=20, max_features=0.3, random_state=42),
        HistGradientBoostingRegressor(loss="absolute_error", max_depth=3, learning_rate=0.02, max_iter=200, random_state=42)]
skor = [mean_absolute_error(y.iloc[val], clone(m).fit(X.iloc[latih], y.iloc[latih]).predict(X.iloc[val])) for m in reg]
terbaik_r = reg[int(np.argmin(skor))]

# Evaluasi sekali di data uji, dibandingkan tebakan musiman (rata-rata per bulan)
p = clone(terbaik_k).fit(X.iloc[gabung], yk.iloc[gabung]).predict_proba(X.iloc[uji])[:, 1]
mm = np.clip(clone(terbaik_r).fit(X.iloc[gabung], y.iloc[gabung]).predict(X.iloc[uji]), 0, None)
bulan_uji = X.index[uji].month
bulanan = lambda s: s.iloc[gabung].groupby(s.iloc[gabung].index.month).mean().reindex(bulan_uji).fillna(s.iloc[gabung].mean())
brier, brier_dasar = brier_score_loss(yk.iloc[uji], p), brier_score_loss(yk.iloc[uji], bulanan(yk))
mae, mae_dasar = mean_absolute_error(y.iloc[uji], mm), mean_absolute_error(y.iloc[uji], bulanan(y))
akurasi = balanced_accuracy_score(yk.iloc[uji], p >= batas)

print(f"Data uji: {tanggal[uji].nunique()} hari x {len(TITIK)} titik, {yk.iloc[uji].mean():.0%} di antaranya hujan >= {AMBANG_HUJAN} mm")
print("Matriks (baris: nyata tidak/ya, kolom: tebakan tidak/ya)")
print(confusion_matrix(yk.iloc[uji], p >= batas))
print(f"Balanced accuracy : {akurasi:.3f}  (0,5 = setara menebak asal)")
print(f"Brier             : {brier:.3f}  vs musiman {brier_dasar:.3f}  (kecil lebih baik)")
print(f"MAE curah hujan   : {mae:.2f} mm vs musiman {mae_dasar:.2f} mm")
layak = bool(brier < brier_dasar and akurasi > 0.55)
print("KESIMPULAN:", "lebih baik dari tebakan musiman" if layak else "BELUM lebih baik secara berarti, jangan diandalkan")

joblib.dump({"klasifikasi": clone(terbaik_k).fit(X, yk), "regresi": clone(terbaik_r).fit(X, y),
             "batas": float(batas), "fitur": list(X.columns), "layak": layak}, "model_medan_v2.joblib")
print("Tersimpan: model_medan_v2.joblib")