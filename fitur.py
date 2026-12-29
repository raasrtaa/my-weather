"""Dipakai bersama oleh latih.py dan app.py supaya data dan fiturnya sama."""
import numpy as np
import pandas as pd
import requests

# Titik latih yang tersebar di wilayah Kota Medan (utara ke selatan)
TITIK = [(lat, lon) for lat in (3.50, 3.58, 3.66, 3.74) for lon in (98.63, 98.70)]
BATAS_LAT, BATAS_LON = (3.45, 3.82), (98.55, 98.78)  # kotak perkiraan wilayah Medan
AMBANG_HUJAN = 5.0  # mm per hari = "hujan berarti" (1 mm terlalu sering terjadi di Medan)
KOLOM = {
    "hujan": "precipitation_sum", "suhu": "temperature_2m_mean", "lembap": "relative_humidity_2m_mean",
    "embun": "dew_point_2m_mean", "tekanan": "surface_pressure_mean", "awan": "cloud_cover_mean",
    "angin": "wind_speed_10m_max", "arah": "wind_direction_10m_dominant",
}


def ambil(url, lat, lon, **param):
    r = requests.get(url, timeout=60, params={
        "latitude": lat, "longitude": lon, "daily": ",".join(KOLOM.values()), "timezone": "Asia/Jakarta", **param})
    r.raise_for_status()
    d = pd.DataFrame(r.json()["daily"]).rename(columns={"time": "date", **{v: k for k, v in KOLOM.items()}})
    d["date"] = pd.to_datetime(d["date"])
    return d.set_index("date").astype(float).asfreq("D").interpolate(limit=3, limit_area="inside")


def fitur_semua(d):
    """Fitur dari data sampai hari t, untuk memprediksi hari t+1."""
    h = d["hujan"]
    ya = (h >= AMBANG_HUJAN).astype(float).where(h.notna())
    f = pd.DataFrame(index=d.index)
    f["lat"], f["lon"] = d["lat"], d["lon"]
    for lag in [0, 1, 2]:
        f[f"hujan_lag{lag}"] = h.shift(lag)
    for w in [3, 7, 30]:
        f[f"hujan_rata{w}"] = h.rolling(w).mean()
        f[f"hari_hujan{w}"] = ya.rolling(w).mean()
    for k in ["suhu", "lembap", "embun", "tekanan", "awan", "angin"]:
        f[k] = d[k]
        f[f"{k}_ubah"] = d[k].diff()
        f[f"{k}_anomali"] = d[k] - d[k].rolling(30).mean()
    f["arah_sin"], f["arah_cos"] = np.sin(np.radians(d["arah"])), np.cos(np.radians(d["arah"]))
    hari = (d.index + pd.Timedelta(days=1)).dayofyear
    f["musim_sin"], f["musim_cos"] = np.sin(2 * np.pi * hari / 365.25), np.cos(2 * np.pi * hari / 365.25)
    return f