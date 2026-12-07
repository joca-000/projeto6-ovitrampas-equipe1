// ÁREA ADMINISTRATIVA: painel, mapas, território e exportação
function filtered(confirmed = false) {
  return records.filter(
    (r) =>
      (!confirmed || r.status === "Confirmada") &&
      (filter.area === "Todos os bairros" || r.area === filter.area) &&
      r.date >= filter.start &&
      r.date <= filter.end,
  );
}
function filterBar() {
  return `<form id="filters" class="filters"><label>⌖ <select aria-label="Bairro" id="area-filter">${["Todos os bairros", ...areas.map((a) => a.name)].map((a) => `<option ${filter.area === a ? "selected" : ""}>${a}</option>`).join("")}</select></label><label>De <input aria-label="Início do período" id="start-filter" type="date" value="${filter.start}" required></label><label>até <input aria-label="Fim do período" id="end-filter" type="date" value="${filter.end}" required></label><button class="btn">Aplicar</button><span class="filter-note">● Dados demonstrativos · outubro de 2026</span></form>`;
}
function bindFilters() {
  if (!$("filters")) return;
  $("filters").onsubmit = (e) => {
    e.preventDefault();
    if ($("start-filter").value > $("end-filter").value) {
      toast("A data inicial deve ser anterior à data final.");
      return;
    }
    filter = {
      area: $("area-filter").value,
      start: $("start-filter").value,
      end: $("end-filter").value,
    };
    render();
  };
}

function selectArea(name) {
  destroyMap();
  selectedArea = name;
  mapFocus = name;
  render();
}
function areaStats(name) {
  const a = filtered(true).filter((r) => r.area === name);
  return {
    n: a.length,
    total: a.reduce((s, r) => s + r.count, 0),
    avg: a.length
      ? Math.round(a.reduce((s, r) => s + r.count, 0) / a.length)
      : 0,
  };
}
function areaDetail() {
  const a = areaStats(selectedArea);
  return `<div class="area-detail"><div><h3>${selectedArea}</h3><p>${a.n} palhetas confirmadas · média de ${a.avg} ovos</p></div><span class="badge gray">Exemplo territorial</span></div>`;
}
function chart() {
  const data = Array.from({ length: 5 }, (_, i) => {
      const list = filtered(true).filter((r) => r.cycle === String(16 + i));
      return list.length
        ? Math.round(list.reduce((s, r) => s + r.count, 0) / list.length)
        : 0;
    }),
    max = Math.max(...data, 1);
  return `<svg class="chart" viewBox="0 0 560 215" role="img" aria-label="Média de ovos nos ciclos 16 a 20: ${data.join(", ")}"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#76ab85" stop-opacity=".2"/><stop offset="1" stop-color="#76ab85" stop-opacity=".01"/></linearGradient></defs>${[0, 1, 2, 3].map((i) => `<line x1="40" y1="${25 + i * 48}" x2="540" y2="${25 + i * 48}" stroke="#e8ede6" stroke-dasharray="3 5"/><text x="9" y="${29 + i * 48}" fill="#9ba699" font-size="10">${Math.round(max * (1 - i / 3))}</text>`).join("")}<path d="M45 170 ${data.map((n, i) => `L${45 + i * 120} ${170 - (n / max) * 140}`).join(" ")} L525 170Z" fill="url(#fill)"/><polyline points="${data.map((n, i) => `${45 + i * 120},${170 - (n / max) * 140}`).join(" ")}" fill="none" stroke="#377a5d" stroke-width="2.5"/>${data.map((n, i) => `<circle cx="${45 + i * 120}" cy="${170 - (n / max) * 140}" r="4" fill="white" stroke="#377a5d" stroke-width="2"/><text x="${45 + i * 120}" y="${158 - (n / max) * 140}" text-anchor="middle" fill="#52785d" font-size="10">${n}</text><text x="${45 + i * 120}" y="202" text-anchor="middle" fill="#8c998d" font-size="10">Ciclo ${16 + i}</text>`).join("")}</svg>`;
}
function dashboard() {
  const list = filtered(true),
    total = list.reduce((s, r) => s + r.count, 0),
    pending = filtered().filter((r) => r.status === "A revisar").length;
  return (
    head(
      "PAINEL DE GESTÃO",
      "Cada dado, uma ação de cuidado.",
      "Acompanhe as palhetas e transforme resultados em decisões.",
      `<button class="btn" onclick="exportCSV()">↓ Exportar CSV</button>`,
    ) +
    filterBar() +
    `<div class="metrics">${metric("Palhetas confirmadas", fmt(list.length), "No período selecionado", "▤")}${metric("Ovos registrados", fmt(total), "Resultados revisados pelo técnico", "◉")}${metric("Média por palheta", list.length ? fmt(Math.round(total / list.length)) : "0", "Ovos por amostra confirmada", "↗")}${metric("Aguardando revisão", pending, "<em>Conferência do laboratório</em>", "◷")}</div><div class="two-col"><section class="card"><div class="card-head"><div><h2>Evolução da contagem</h2><p>Média de ovos por palheta em cada ciclo</p></div><div class="legend"><i></i> Ovos / palheta</div></div><div class="card-body">${chart()}</div><div class="chart-foot"><span>Somente contagens confirmadas</span><span>Ciclos 16–20 / 2026</span></div></section><section class="card"><div class="card-head"><div><h2>Olhar sobre o território</h2><p>Explore os bairros monitorados</p></div><a class="link" href="#territorio">Expandir ↗</a></div><div class="card-body">${map()}${areaDetail()}</div></section></div><section class="card"><div class="card-head"><div><h2>Últimas análises</h2><p>Do laboratório para uma visão integrada</p></div></div><div style="height:18px"></div>${table(filtered().slice(0, 5), true)}</section>`
  );
}
function territory() {
  return (
    head(
      "MONITORAMENTO TERRITORIAL",
      "Um olhar mais próximo de cada bairro.",
      "Compare resultados confirmados e explore os pontos demonstrativos.",
      `<button class="btn" onclick="exportCSV()">↓ Exportar CSV</button>`,
    ) +
    filterBar() +
    `<div class="territory-layout"><section class="card"><div class="card-body">${map()}${areaDetail()}</div></section><section class="card"><div class="card-head"><div><h2>Resultados por bairro</h2><p>Selecione um bairro para consultar os resultados</p></div></div><div class="table-wrap"><table><thead><tr><th>BAIRRO</th><th>PALHETAS</th><th>MÉDIA</th></tr></thead><tbody>${areas
      .map((a) => {
        const s = areaStats(a.name);
        return `<tr><td><button class="link" onclick="selectArea('${a.name}')">${a.name} ${a.name === selectedArea ? "↗" : ""}</button></td><td>${s.n}</td><td>${s.avg} ovos</td></tr>`;
      })
      .join(
        "",
      )}</tbody></table></div><div class="card-body"><div class="info">Os valores são fictícios. A classificação de áreas de atenção depende de critérios validados com a equipe de vigilância.</div></div></section></div>`
  );
}
function exportCSV() {
  const list = filtered(true);
  if (!list.length) {
    toast("Não há registros confirmados para exportar.");
    return;
  }
  const cell = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@-]/, "'")
      .replaceAll('"', '""') +
    '"';
  const rows = [
    [
      "Palheta",
      "Ovitrampa",
      "Bairro",
      "Coleta",
      "Ciclo",
      "Ovos",
      "Origem",
      "Responsável",
    ],
    ...list.map((r) => [
      r.id,
      r.trap,
      r.area,
      r.date,
      r.cycle,
      r.count,
      r.method,
      r.reviewer || "Luiza Costa",
    ]),
  ];
  const blob = new Blob(
      ["\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "ovitra-resultados-confirmados.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`${list.length} registros exportados.`);
}
