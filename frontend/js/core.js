const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const areas = [
  {
    name: "Boa Viagem",
    trap: "OV-038",
    district: "VI",
    x: 64,
    y: 76,
    lat: -8.1189,
    lng: -34.9006,
  },
  {
    name: "Ibura",
    trap: "OV-042",
    district: "VIII",
    x: 36,
    y: 73,
    lat: -8.1228,
    lng: -34.9445,
  },
  {
    name: "Várzea",
    trap: "OV-019",
    district: "IV",
    x: 23,
    y: 35,
    lat: -8.0457,
    lng: -34.9547,
  },
  {
    name: "Casa Amarela",
    trap: "OV-065",
    district: "III",
    x: 58,
    y: 26,
    lat: -8.0235,
    lng: -34.9186,
  },
];
const seed = [
  {
    id: "P-001",
    trap: "OV-038",
    area: "Boa Viagem",
    date: "2026-10-29",
    cycle: "20",
    status: "A revisar",
    count: 127,
    method: "IA simulada",
  },
  {
    id: "P-002",
    trap: "OV-042",
    area: "Ibura",
    date: "2026-10-29",
    cycle: "20",
    status: "A revisar",
    count: 98,
    method: "IA simulada",
  },
  ...Array.from({ length: 20 }, (_, i) => ({
    id: "P-" + String(i + 3).padStart(3, "0"),
    trap: areas[i % 4].trap,
    area: areas[i % 4].name,
    date: `2026-10-${String(9 + Math.floor(i / 4) * 4).padStart(2, "0")}`,
    cycle: String(16 + Math.floor(i / 4)),
    status: "Confirmada",
    count: [80, 62, 57, 31][i % 4] + Math.floor(i / 4) * [12, 9, 8, 3][i % 4],
    method: "IA simulada + revisão",
    reviewer: "Luiza Costa",
  })),
];
let records;
try {
  records = JSON.parse(localStorage.getItem("ovitra-records-v1")) || seed;
} catch {
  records = seed;
}
let draft = {},
  photo = "",
  active = null,
  lastSaved = null,
  selectedArea = "Boa Viagem",
  filter = { area: "Todos os bairros", start: "2026-10-01", end: "2026-10-31" },
  timer;
const fmt = (n) => Number(n).toLocaleString("pt-BR"),
  date = (s) => s.split("-").reverse().join("/"),
  badge = (s) =>
    `<span class="badge ${s === "Confirmada" ? "green" : s === "A revisar" ? "amber" : s === "Em leitura" ? "blue" : s === "Falha na leitura" ? "red" : "gray"}">${s === "Confirmada" ? "✓ " : s === "A revisar" || s === "Em leitura" ? "◷ " : ""}${esc(s)}</span>`;
function persist() {
  try {
    localStorage.setItem("ovitra-records-v1", JSON.stringify(records));
    return true;
  } catch {
    toast("Não foi possível salvar no navegador.");
    return false;
  }
}
function toast(s) {
  $("toast").textContent = s;
  $("toast").style.display = "block";
  setTimeout(() => ($("toast").style.display = "none"), 3500);
}
function head(k, t, s, actions = "") {
  return `<div class="page-head ${k === "PAINEL DE GESTÃO" ? "botanical-hero" : ""}"><div class="page-intro"><div class="eyebrow">${k}</div><h1>${t}</h1><p class="subtitle">${s}</p>${k === "PAINEL DE GESTÃO" ? `<div class="actions">${actions}</div>` : ""}</div>${k === "PAINEL DE GESTÃO" ? '<img class="hero-illustration" src="assets/ovitrampa-ilustracao.png" alt="Ilustração de ovitrampa, palhetas e instrumentos de monitoramento">' : `<div class="actions">${actions}</div>`}</div>`;
}
function metric(label, value, note, icon) {
  return `<div class="metric"><div class="metric-top">${label}<span class="metric-icon">${icon}</span></div><strong>${value}</strong><small>${note}</small></div>`;
}
function row(r, ro) {
  return `<tr><td><strong>${esc(r.id)}</strong><small>${esc(r.trap)}</small></td><td>${esc(r.area)}</td><td>${date(r.date)}</td><td>${r.status === "Confirmada" ? fmt(r.count) + " ovos" : r.status === "A revisar" ? fmt(r.count) + " sugeridos" : "—"}</td><td>${badge(r.status)}${r.readError ? `<small>${esc(r.readError)}</small>` : ""}</td><td>${ro ? "—" : r.status === "Em leitura" ? '<span class="pending-copy">Em leitura…</span>' : r.status === "Falha na leitura" ? "—" : `<button class="link" onclick="openRecord('${esc(r.id)}')">${r.status === "A revisar" ? "Revisar →" : "Ver registro ↗"}</button>`}</td></tr>`;
}
function table(list, ro) {
  return `<div class="table-wrap"><table><thead><tr><th>PALHETA / OVITRAMPA</th><th>BAIRRO</th><th>DATA DA COLETA</th><th>CONTAGEM FINAL</th><th>STATUS</th><th>AÇÃO</th></tr></thead><tbody>${list.length ? list.map((r) => row(r, ro)).join("") : '<tr><td colspan="6" class="empty">Nenhuma palheta encontrada para os filtros.</td></tr>'}</tbody></table></div>`;
}
