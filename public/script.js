const $ = (id) => document.getElementById(id);
const MEDAN = { nama: "Kota Medan, Sumatera Utara", lat: 3.5952, lon: 98.6722, medan: true };
const API_MODEL = location.protocol === "file:" ? "http://127.0.0.1:8000/prediksi" : "/prediksi";
const kurangGerak = matchMedia("(prefers-reduced-motion: reduce)").matches;
let tempat = MEDAN, data, aqi, tab = "jam", nomor = 0;
try { tempat = JSON.parse(localStorage.getItem("lokasi")) || MEDAN; } catch {}
if (!tempat.medan) tempat = MEDAN; // buang lokasi luar Medan yang pernah tersimpan

function info(k) {
  if (k >= 95) return ["hujan", "Badai Petir"];
  if (k >= 80) return ["hujan", "Hujan Lokal"];
  if (k >= 61) return ["hujan", [61, 66].includes(k) ? "Hujan Ringan" : "Hujan"];
  if (k >= 51) return ["hujan", "Gerimis"];
  if (k >= 45) return ["mendung", "Berkabut"];
  if (k === 3) return ["mendung", "Mendung"];
  if (k === 2) return ["berawan", "Berawan"];
  return ["cerah", k === 1 ? "Cerah Berawan" : "Cerah"];
}
function ikon(k, siang = 1) {
  const a = info(k)[0];
  const awan = '<path d="M14 30a8 8 0 0 1 1-16 11 11 0 0 1 21 2 7 7 0 0 1-1 14Z"/>';
  let s = awan;
  if (a === "cerah") s = siang ? '<circle cx="24" cy="24" r="9"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4"/>' : '<path d="M28 8a16 16 0 1 0 12 24A13 13 0 0 1 28 8Z"/>';
  if (a === "hujan") s += k >= 95 ? '<path d="M25 30l-5 8h6l-3 8M15 35l-2 5M35 35l-2 5"/>' : '<path d="M17 35l-2 5M25 35l-2 5M33 35l-2 5"/>';
  return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
}

// Hujan
const kanvas = $("tetes"), g = kanvas.getContext("2d");
let tetes = [], bingkai;
const ukur = () => { kanvas.width = innerWidth; kanvas.height = innerHeight; };
addEventListener("resize", () => { ukur(); aturPanah(); }); ukur();
function gambar() {
  g.clearRect(0, 0, kanvas.width, kanvas.height);
  g.strokeStyle = "rgba(200,225,255,.5)"; g.beginPath();
  for (const t of tetes) {
    g.moveTo(t.x, t.y); g.lineTo(t.x - 2, t.y + 16);
    t.y += t.v; t.x -= 1;
    if (t.y > kanvas.height) { t.y = -20; t.x = Math.random() * kanvas.width; }
  }
  g.stroke();
  bingkai = requestAnimationFrame(gambar);
}
function aturHujan(n) {
  cancelAnimationFrame(bingkai);
  g.clearRect(0, 0, kanvas.width, kanvas.height);
  if (!n || kurangGerak) return;
  tetes = Array.from({ length: n }, () => ({ x: Math.random() * kanvas.width, y: Math.random() * kanvas.height, v: 12 + Math.random() * 10 }));
  gambar();
}

// Foto latar opsional: img/cerah.jpg, berawan.jpg, mendung.jpg, hujan.jpg, malam.jpg
function aturLatar(adegan, malam) {
  document.body.dataset.adegan = adegan;
  document.body.toggleAttribute("data-malam", malam);
  const url = `img/${malam && adegan !== "hujan" ? "malam" : adegan}.jpg`, latar = $("latar");
  latar.style.backgroundImage = ""; latar.classList.remove("foto");
  const foto = new Image();
  foto.onload = () => {
    latar.style.backgroundImage = `linear-gradient(#0003,#0005), url(${url})`;
    latar.classList.add("foto");
  };
  foto.src = url;
}

const derajat = (n) => Math.round(n) + "° C";
const tgl = (t, o) => new Date(t + "T00:00:00Z").toLocaleDateString("id-ID", { timeZone: "UTC", ...o });
const ambil = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };

function tampil() {
  const { current: c, daily: d, hourly: h } = data;
  let [adegan, teks] = info(c.weather_code);
  // Gerimis sangat tipis (< 0,3 mm) belum tentu terasa: jangan tampilkan sebagai "sedang hujan"
  if (c.weather_code >= 51 && c.weather_code <= 57 && c.precipitation < 0.3) [adegan, teks] = ["mendung", "Berawan, mungkin gerimis"];
  else if (c.precipitation >= 0.3) adegan = "hujan";
  aturLatar(adegan, c.is_day === 0);
  aturHujan(adegan === "hujan" ? (c.precipitation < 2 ? 150 : 300) : 0);
  $("jam").textContent = c.time.slice(11, 16).replace(":", ".") + " waktu setempat";
  $("tanggal").textContent = tgl(c.time.slice(0, 10), { weekday: "long", day: "numeric", month: "long" });
  $("lokasiTeks").textContent = `Prakiraan cuaca di ${tempat.nama}`;
  const peluang = Math.max(...data.hourly.precipitation_probability.slice(sekarang(), sekarang() + 6));
  const payung = peluang >= 50 || c.precipitation >= 0.3;
  $("saranKartu").classList.toggle("kering", !payung);
  $("nasihat").textContent = payung ? (peluang >= 50 ? "Siapkan payung, peluang hujan tinggi dalam 6 jam ke depan." : "Bawa payung, model prakiraan menunjukkan ada hujan saat ini.")
    : c.temperature_2m >= 32 ? "Cuaca panas, perbanyak minum air." : "Peluang hujan rendah dalam 6 jam ke depan.";
  $("ikon").innerHTML = ikon(c.weather_code, c.is_day);
  $("kondisi").textContent = "Perkiraan: " + teks;
  $("suhu").textContent = derajat(c.temperature_2m);
  $("maks").textContent = derajat(d.temperature_2m_max[0]);
  $("min").textContent = derajat(d.temperature_2m_min[0]);
  $("hujan").textContent = d.precipitation_sum[0].toFixed(1) + " mm";
  const arah = ["U", "TL", "T", "TG", "S", "BD", "B", "BL"][Math.round(c.wind_direction_10m / 45) % 8];
  $("angin").textContent = `${c.wind_speed_10m.toFixed(1)} km/jam ${arah}`;
  const i = sekarang(), km = h.visibility[i];
  const gambarIkon = { lembap: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z"/>',uv: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',mata: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',udara: '<path d="M5 19C5 9 11 4 20 4c0 10-5 15-13 15M5 21c2-6 5-9 10-12"/>',terbit: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V3m-3 3 3-3 3 3M2 22h20"/>',terbenam: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 3v6m-3-3 3 3 3-3M2 22h20"/>' };
  const item = [["lembap", "Kelembapan", c.relative_humidity_2m + "%"], ["uv", "Indeks UV", Math.round(h.uv_index[i] ?? 0)],
    ["mata", "Jarak pandang", km == null ? "--" : (km / 1000).toFixed(1) + " km"], ["udara", "Kualitas udara (US AQI)", aqi ?? "--"],
    ["terbit", "Matahari terbit", d.sunrise[0].slice(11).replace(":", ".")], ["terbenam", "Matahari terbenam", d.sunset[0].slice(11).replace(":", ".")]];
  item.push(["lembap", "Titik embun", h.dew_point_2m[i] == null ? "--" : derajat(h.dew_point_2m[i])],
    ["udara", "Terasa seperti", derajat(c.apparent_temperature)]);
  grafikHujan();
  aturPeta();
  $("kisi").innerHTML = item.map(([k, label, v]) => `<div class="rinci"><div><small>${label}</small><b>${v}</b></div><svg class="ik" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${gambarIkon[k]}</svg></div>`).join("");
  deret();
}
const sekarang = () => Math.max(0, data.hourly.time.findIndex((t) => t >= data.current.time.slice(0, 13) + ":00"));
const sel = (label, peluang, kode, siang, suhu) => `<div>${label}<em>${peluang ?? 0}%</em>${ikon(kode, siang)}${suhu}</div>`;

function deret() {
  if (!data) return;
  const { hourly: h, daily: d } = data;
  let isi;
  if (tab === "jam") {
    const awal = sekarang();
    isi = h.time.slice(awal, awal + 24).map((t, n) => sel(n ? t.slice(11, 16).replace(":", ".") : "Kini",
      h.precipitation_probability[awal + n], h.weather_code[awal + n], h.is_day[awal + n], derajat(h.temperature_2m[awal + n])));
  } else if (tab === "hari") {
    isi = d.time.slice(0, 7).map((t, n) => sel(n ? tgl(t, { weekday: "short" }) : "Hari ini",
      d.precipitation_probability_max[n], d.weather_code[n], 1, derajat(d.temperature_2m_max[n])));
    const k = data.kemarin;
    isi.unshift(`<div>Kemarin<em>${k.precipitation_sum.toFixed(1)} mm</em>${ikon(k.weather_code)}${derajat(k.temperature_2m_max)}</div>`);
  } else {
    isi = [0, 7].map((a) => {
      const maks = d.temperature_2m_max.slice(a, a + 7);
      const kode = d.weather_code.slice(a, a + 7).sort((x, y) => x - y)[3]; // nilai tengah
      return sel(a ? "7 hari lagi" : "7 hari ini", Math.max(...d.precipitation_probability_max.slice(a, a + 7)), kode, 1,
        derajat(maks.reduce((s, x) => s + x) / maks.length));
    });
  }
  $("deret").innerHTML = isi.join("");
  aturPanah();
}
let lapis = "radar";
function aturPeta() {
  const url = `https://embed.windy.com/embed2.html?lat=${tempat.lat}&lon=${tempat.lon}&zoom=8&overlay=${lapis}&marker=true`;
  if ($("peta").getAttribute("src") !== url) $("peta").src = url;
  $("ketPeta").textContent = lapis === "radar"
    ? "Pantauan radar: warna menunjukkan hujan yang terdeteksi. Daerah tanpa jangkauan radar bisa tampak kosong walaupun hujan."
    : "Perkiraan, bukan pengamatan: biru hujan ringan, hijau sampai kuning lebih lebat, merah sampai ungu sangat lebat. Ikon petir berarti potensi badai, garis putih arah angin.";
}
document.querySelectorAll("[data-lapis]").forEach((b) => (b.onclick = () => {
  lapis = b.dataset.lapis;
  document.querySelectorAll("[data-lapis]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  aturPeta();
}));
function grafikHujan() {
  const h = data.hourly, c = data.current, awal = sekarang() + 1;
  const jam = h.time.slice(awal, awal + 12).map((t, n) => ({
    jam: t.slice(11, 16).replace(":", "."), mm: h.precipitation[awal + n] ?? 0, p: h.precipitation_probability[awal + n] ?? 0 }));
  const x = jam.find((j) => j.mm >= 0.2 && j.p >= 40);
  $("kapanHujan").textContent = c.precipitation >= 0.3 ? "Menurut model prakiraan, saat ini ada hujan ringan atau lebih di sekitar lokasi."
    : x ? `Hujan mungkin turun sekitar pukul ${x.jam} (peluang ${x.p}%).` : "Belum ada tanda hujan berarti dalam 12 jam ke depan.";
  const puncak = Math.max(2, ...jam.map((j) => j.mm));
  const hujanNanti = Boolean(x) || c.precipitation >= 0.3;
  $("judulHujan").textContent = hujanNanti ? "Hujan 12 jam ke depan" : "12 jam ke depan cenderung kering";
  if (!hujanNanti) $("kapanHujan").textContent = "Belum ada tanda hujan berarti. Prakiraan bisa berubah, cek lagi nanti.";
  $("grafik").hidden = !hujanNanti;
  $("grafik").innerHTML = jam.map((j) => `<div><span><i style="height:${(j.mm / puncak) * 100}%"></i></span><b>${j.mm.toFixed(1)}</b>${j.jam}</div>`).join("");
}
function aturPanah() {
  const e = $("deret");
  $("mundur").disabled = e.scrollLeft <= 2;
  $("maju").disabled = e.scrollLeft + e.clientWidth >= e.scrollWidth - 2;
}

async function muatModel() {
  const t = tempat;
  $("barisModel").hidden = true;
  if (!t.medan) return; // model hanya dilatih untuk Medan
  try {
    const p = await ambil(`${API_MODEL}?lat=${t.lat}&lon=${t.lon}`);
    if (t !== tempat) return;
    $("model").innerHTML = `${p.hujan ? "Hujan" : "Tidak hujan berarti"}<em>Peluang ${p.peluang_hujan}% · ±${p.curah_hujan_mm} mm${p.layak ? "" : " · eksperimen"}</em>`;
    $("barisModel").hidden = false;
  } catch { /* app.py belum berjalan */ }
}

async function muat() {
  const ini = ++nomor, { lat, lon } = tempat;
  $("status").textContent = "Memuat cuaca…";
  muatModel();
  $("muat").classList.add("putar");
  const q = new URLSearchParams({ latitude: lat, longitude: lon, timezone: "auto", forecast_days: 14, past_days: 1,
    current: "apparent_temperature,temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,is_day",
    hourly: "precipitation,dew_point_2m,temperature_2m,precipitation_probability,weather_code,is_day,uv_index,visibility",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset" });
  try {
    const [d, a] = await Promise.all([ambil("https://api.open-meteo.com/v1/forecast?" + q),
      ambil(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi`).catch(() => null)]);
    if (ini !== nomor) return;
    // Pisahkan "kemarin" supaya indeks 0 pada data harian tetap berarti hari ini
    d.kemarin = Object.fromEntries(Object.entries(d.daily).map(([k, v]) => [k, v.shift()]));
    data = d; aqi = a?.current?.us_aqi;
    tampil();
    $("status").textContent = "Diperbarui pukul " + new Date().toLocaleTimeString("id-ID") + ". Data dimuat ulang tiap 10 menit.";
  } catch {
    if (ini === nomor) $("status").textContent = "Gagal mengambil data cuaca. Periksa internet, lalu tekan Muat ulang.";
  } finally {
    if (ini === nomor) $("muat").classList.remove("putar");
  }
}

document.querySelectorAll(".tab button[data-t]").forEach((b) => (b.onclick = () => {
  tab = b.dataset.t;
  document.querySelectorAll(".tab button[data-t]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  $("deret").scrollLeft = 0; deret();
}));
const geser = (a) => $("deret").scrollBy({ left: a * $("deret").clientWidth, behavior: kurangGerak ? "auto" : "smooth" });
$("mundur").onclick = () => geser(-1);
$("maju").onclick = () => geser(1);
$("deret").onscroll = aturPanah;

// ---------- Lokasi (OpenStreetMap Nominatim) ----------
const OSM = "https://nominatim.openstreetmap.org/";
function keTempat(x) {
  const al = x.address || {};
  const bagian = x.display_name.split(", ").filter((b) => !/^(\d+|Indonesia|Sumatra|Sumatera|Jawa)$/.test(b));
  const kota = al.city || al.county || al.town || al.municipality;
  const prov = al.state || bagian[bagian.length - 1];
  const i = bagian.indexOf(kota);
  const polos = (s) => s.replace(/^(Kelurahan|Desa|Kecamatan|Kota|Kabupaten) /, "");
  const kec = i > 0 ? bagian[i - 1] : null, kel = i > 1 ? bagian[i - 2] : null;
  const jenisKota = al.city && !/^Kabupaten/.test(al.county || "") ? "Kota" : "Kabupaten";
  const nama = kota
    ? [kel && `${jenisKota === "Kota" ? "Kelurahan" : "Desa/Kelurahan"} ${polos(kel)}`, kec && `Kecamatan ${polos(kec)}`, `${jenisKota} ${polos(kota)}`, prov].filter(Boolean).join(", ")
    : bagian.join(", ");
  return { nama, lat: +x.lat, lon: +x.lon, medan: polos(kota || "") === "Medan" };
}
function pilih(t) {
  tempat = t; $("kata").value = ""; $("saran").hidden = true;
  try { localStorage.setItem("lokasi", JSON.stringify(t)); } catch {}
  muat();
}
function pesan(teks) { $("saran").textContent = teks; $("saran").hidden = false; }
// Saran saat mengetik: dicari di daftar lokal (wilayah.js), tanpa permintaan ke server
const KOTAK_MEDAN = "98.55,3.45,98.78,3.82"; // lon min, lat min, lon maks, lat maks
const rapat = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, ""); // "titipapan" cocok dengan "Titi Papan"
const DAFTAR = (window.WILAYAH || []).map(keTempat).filter((t) => t.medan);
function tampilSaran(daftar) {
  $("saran").replaceChildren(...daftar.slice(0, 8).map((t) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.textContent = t.nama.replace(", Kota Medan, Sumatera Utara", ""); b.onclick = () => pilih(t);
    li.append(b); return li;
  }));
  $("saran").hidden = false;
}
const cocok = (kata) => DAFTAR.filter((t) => rapat(t.nama.split(", Kota ")[0].replace(/Kelurahan|Kecamatan/g, "")).includes(rapat(kata)));
$("kata").oninput = () => {
  const kata = $("kata").value.trim();
  if (rapat(kata).length < 2) { $("saran").hidden = true; return; }
  if (!DAFTAR.length) { $("saran").hidden = true; return; }
  const hasil = cocok(kata);
  if (hasil.length) tampilSaran(hasil); else pesan("Tidak ada di daftar. Tekan Cari.");
};
$("cari").onsubmit = async (e) => {
  e.preventDefault();
  const kata = $("kata").value.trim();
  if (rapat(kata).length < 3) return pesan("Ketik minimal 3 huruf.");
  if (cocok(kata).length) return tampilSaran(cocok(kata));
  pesan("Mencari....");
  try {
    const hasil = await ambil(OSM + "search?" + new URLSearchParams({ q: kata, format: "jsonv2", addressdetails: 1,
      viewbox: KOTAK_MEDAN, bounded: 1, "accept-language": "id", limit: 8 }));
    const daftar = hasil.map(keTempat).filter((t) => t.medan);
    if (daftar.length) tampilSaran(daftar); else pesan("Tidak ditemukan di Kota Medan. Coba ejaan lain.");
  } catch (err) { pesan(`Pencarian gagal (${err.message}). Coba lagi sebentar.`); }
};
$("lokasi").onclick = () => navigator.geolocation?.getCurrentPosition(async (p) => {
  const { latitude: lat, longitude: lon } = p.coords;
  let t;
  try { t = { ...keTempat(await ambil(OSM + "reverse?" + new URLSearchParams({ lat, lon, format: "jsonv2", "accept-language": "id" }))), lat, lon }; } catch {}
  if (!t?.medan) { $("status").textContent = "Lokasimu di luar Kota Medan atau tidak bisa dikenali."; return; }
  pilih(t);
}, () => { $("status").textContent = "Lokasi tidak bisa diambil. Cari wilayah secara manual."; });
$("muat").onclick = muat;

muat();
setInterval(muat, 10 * 60 * 1000);