# Jalankan latih.py dulu, lalu: uvicorn app:app
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import joblib
import pandas as pd
import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fitur import BATAS_LAT, BATAS_LON, ambil, fitur_semua

app = FastAPI(title="Prediksi Hujan Harian Medan")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET"])  # untuk uji lokal
paket = joblib.load(Path(__file__).parent / "model_medan_v2.joblib")


@app.get("/", include_in_schema=False)
def beranda():
    return RedirectResponse("/index.html")  # file di public/ disajikan oleh Vercel


@app.get("/prediksi")
def prediksi(lat: float = 3.5952, lon: float = 98.6722):
    if not (BATAS_LAT[0] <= lat <= BATAS_LAT[1] and BATAS_LON[0] <= lon <= BATAS_LON[1]):
        raise HTTPException(422, "Model hanya untuk wilayah Kota Medan.")
    try:
        d = ambil("https://api.open-meteo.com/v1/forecast", lat, lon, past_days=60, forecast_days=1)
    except requests.RequestException as e:
        raise HTTPException(502, f"Gagal mengambil data cuaca: {e}")
    d["lat"], d["lon"] = lat, lon
    hari_ini = pd.Timestamp(datetime.now(ZoneInfo("Asia/Jakarta")).date())
    f = fitur_semua(d[d.index < hari_ini])[paket["fitur"]].iloc[[-1]]  # sampai kemarin
    if f.index[0] != hari_ini - pd.Timedelta(days=1) or f.isna().any(axis=None):
        raise HTTPException(503, "Data cuaca kemarin belum lengkap.")
    peluang = float(paket["klasifikasi"].predict_proba(f)[0, 1])
    mm = max(0.0, float(paket["regresi"].predict(f)[0]))
    return {"prediksi_untuk": str(hari_ini.date()), "peluang_hujan": round(peluang * 100),
            "hujan": peluang >= paket["batas"], "curah_hujan_mm": round(mm, 1), "layak": paket["layak"]}