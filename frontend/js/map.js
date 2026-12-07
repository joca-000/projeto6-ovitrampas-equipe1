// MAPA INTERATIVO (Leaflet + OpenStreetMap) — usado só na área administrativa
const MAP_CENTER = [-8.0476, -34.877];
let geoMap = null,
  mapView = null,
  mapFocus = null;

// Faixas de cor demonstrativas (média de ovos por palheta). Critérios reais devem ser validados com a vigilância.
function level(avg, n) {
  if (!n) return { color: "#9aa59b", label: "Sem dados no período" };
  if (avg >= 75) return { color: "#c4593d", label: "Mais ovos" };
  if (avg >= 50) return { color: "#d9a43b", label: "Intermediário" };
  return { color: "#4f9a6e", label: "Menos ovos" };
}

function map() {
  return `<div class="geo-map-block"><div class="geo-map-wrap" id="geo-wrap"><div id="geo-map" class="geo-map" role="region" aria-label="Mapa interativo de Recife com as ovitrampas"></div><button type="button" class="btn map-expand" id="geo-expand" onclick="toggleMapSize()">⤢ Ampliar</button></div>
  <div class="geo-legend" aria-label="Legenda"><span><i style="background:#4f9a6e"></i>Menos ovos (média até 49)</span><span><i style="background:#d9a43b"></i>Intermediário (50–74)</span><span><i style="background:#c4593d"></i>Mais ovos (75 ou mais)</span><span><i style="background:#9aa59b"></i>Sem dados</span></div>
  <div class="map-area-buttons" aria-label="Selecionar bairro">${areas.map((a) => `<button class="area-chip ${selectedArea === a.name ? "selected" : ""}" onclick="selectArea('${a.name}')" aria-pressed="${selectedArea === a.name}">⌖ ${a.name}</button>`).join("")}</div>
  <p class="map-caption">Clique em um ponto para ver os detalhes. Posições aproximadas · indicadores demonstrativos.</p></div>`;
}

function destroyMap() {
  if (!geoMap) return;
  try {
    mapView = { center: geoMap.getCenter(), zoom: geoMap.getZoom() };
    geoMap.remove();
  } catch {}
  geoMap = null;
}

function initMap() {
  destroyMap();
  const el = $("geo-map");
  if (!el) return;
  if (typeof L === "undefined") {
    // sem internet ou biblioteca bloqueada: mostra a imagem de referência
    el.className = "geo-fallback";
    el.innerHTML =
      '<img src="assets/recife-bairros.png" alt="Mapa ilustrado de Recife com divisão de bairros"><p class="map-caption">Não foi possível carregar o mapa interativo (verifique a conexão com a internet).</p>';
    if ($("geo-expand")) $("geo-expand").style.display = "none";
    return;
  }
  let start = mapView || { center: MAP_CENTER, zoom: 11 };
  if (mapFocus) {
    const f = areas.find((a) => a.name === mapFocus);
    if (f) start = { center: [f.lat, f.lng], zoom: Math.max(start.zoom, 12) };
    mapFocus = null;
  }
  geoMap = L.map(el, { scrollWheelZoom: false }).setView(
    start.center,
    start.zoom,
  );
  // a roda do mouse só dá zoom depois de clicar no mapa (não atrapalha a rolagem da página)
  geoMap.on("click", () => geoMap.scrollWheelZoom.enable());
  geoMap.on("mouseout", () => geoMap.scrollWheelZoom.disable());
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(geoMap);
  areas.forEach((a) => {
    const s = areaStats(a.name),
      lv = level(s.avg, s.n),
      sel = a.name === selectedArea;
    const m = L.circleMarker([a.lat, a.lng], {
      radius: sel ? 17 : 13,
      color: sel ? "#1f3d2b" : "#ffffff",
      weight: sel ? 3 : 2,
      fillColor: lv.color,
      fillOpacity: 0.92,
    }).addTo(geoMap);
    m.bindTooltip(`${esc(a.name)} · ${s.avg} ovos`, { direction: "top" });
    m.bindPopup(
      `<strong>${esc(a.name)}</strong><br>Ovitrampa ${esc(a.trap)} · Distrito sanitário ${esc(a.district)}<br>${s.n} palhetas confirmadas<br>Média: <b>${s.avg}</b> ovos · ${esc(lv.label)}<br><a href="https://www.google.com/maps?q=${a.lat},${a.lng}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps ↗</a>`,
    );
    m.on("click", () => {
      if (selectedArea !== a.name) selectArea(a.name);
    });
    if (sel) m.openPopup();
  });
}

function toggleMapSize() {
  const w = $("geo-wrap");
  if (!w) return;
  const big = w.classList.toggle("expanded");
  $("geo-expand").textContent = big ? "⤡ Reduzir" : "⤢ Ampliar";
  setTimeout(() => geoMap && geoMap.invalidateSize(), 250);
}
