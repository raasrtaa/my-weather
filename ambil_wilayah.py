"""Jalankan SEKALI: python ambil_wilayah.py  -> membuat wilayah.js (kecamatan dan kelurahan Kota Medan)."""
import json
from pathlib import Path
import time
import requests

UA = {"User-Agent": "MyWeather-proyek-mahasiswa/1.0"}
KUERI = """[out:json][timeout:120];
area["boundary"="administrative"]["name"~"^(Kota )?Medan$"]["admin_level"="5"]->.medan;
(relation(area.medan)["boundary"="administrative"]["admin_level"~"^(6|7)$"];
 node(area.medan)["place"~"^(suburb|village|quarter|neighbourhood)$"];);
out tags;"""

r = requests.post("https://overpass-api.de/api/interpreter", data={"data": KUERI}, headers=UA, timeout=180)
r.raise_for_status()
ids = [("R" if e["type"] == "relation" else "N") + str(e["id"]) for e in r.json()["elements"]]
print(len(ids), "objek ditemukan, mengambil alamat lengkapnya...")

wilayah = {}
for i in range(0, len(ids), 50):
    time.sleep(1.5)  # aturan Nominatim: paling banyak 1 permintaan per detik
    r = requests.get("https://nominatim.openstreetmap.org/lookup", headers=UA, timeout=60, params={
        "osm_ids": ",".join(ids[i:i + 50]), "format": "jsonv2", "addressdetails": 1, "accept-language": "id"})
    r.raise_for_status()
    for x in r.json():
        al = x.get("address", {})
        kota = al.get("city") or al.get("county") or al.get("town") or al.get("municipality") or ""
        if kota.replace("Kota ", "") == "Medan":
            wilayah.setdefault(x["display_name"], {k: x[k] for k in ("display_name", "lat", "lon", "address")})

if not wilayah:
    raise SystemExit("Tidak ada wilayah yang didapat. wilayah.js tidak dibuat.")
with open(Path(__file__).parent / "public" / "wilayah.js", "w", encoding="utf-8") as f:
    f.write("window.WILAYAH = " + json.dumps(list(wilayah.values()), ensure_ascii=False) + ";\n")
print("wilayah.js dibuat:", len(wilayah), "wilayah")