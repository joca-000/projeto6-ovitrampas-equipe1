// ÁREA DO LABORATÓRIO: análises, nova palheta, revisão e confirmação
function analyses() {
  return (
    head(
      "LABORATÓRIO",
      "Análises de palhetas",
      "Confira as amostras recebidas e revise as contagens sugeridas.",
      `<a class="btn primary" href="#nova">＋ Nova análise</a>`,
    ) +
    `<div class="metrics">${metric("Amostras cadastradas", records.length, "Disponíveis nesta demonstração", "▤")}${metric("A revisar", records.filter((r) => r.status === "A revisar").length, "Aguardando confirmação humana", "◷")}${metric("Confirmadas", records.filter((r) => r.status === "Confirmada").length, "Prontas para o painel", "✓")}${metric("Bairros monitorados", new Set(records.map((r) => r.area)).size, "Com amostras cadastradas", "⌖")}</div><section class="card"><div class="table-toolbar"><input class="search" id="query" placeholder="Buscar palheta, ovitrampa ou bairro" aria-label="Buscar análises"><select id="status-filter" aria-label="Status"><option>Todos os status</option><option>Em leitura</option><option>Falha na leitura</option><option>A revisar</option><option>Confirmada</option></select><span class="filter-note">${records.length} amostras</span></div><div id="results">${table(records)}</div></section>`
  );
}
function search() {
  const q = $("query").value.toLocaleLowerCase("pt-BR"),
    s = $("status-filter").value;
  $("results").innerHTML = table(
    records.filter(
      (r) =>
        (r.id + " " + r.trap + " " + r.area)
          .toLocaleLowerCase("pt-BR")
          .includes(q) &&
        (s === "Todos os status" || r.status === s),
    ),
  );
}
function steps(step) {
  return `<div class="steps"><span class="${step === 1 ? "current" : ""}"><b>1</b>Identificação</span><span class="${step === 2 ? "current" : ""}"><b>2</b>Imagem da palheta</span><span class="${step === 3 ? "current" : ""}"><b>3</b>Revisão</span></div>`;
}
function newSample() {
  return (
    head(
      "NOVA ANÁLISE",
      "Vamos identificar a palheta.",
      "Vincule a amostra à ovitrampa para manter a rastreabilidade.",
    ) +
    `<section class="card form-card">${steps(1)}<form id="identify"><div class="form-grid"><div><label class="field">Código da palheta<input id="sample-code" value="${esc(draft.id || "P-" + String(records.length + 1).padStart(3, "0"))}" required maxlength="30" pattern="[A-Za-z0-9_\\-]+" title="Use letras, números, hífen ou sublinhado"></label><label class="field">Ovitrampa<select id="trap">${areas.map((a) => `<option value="${a.trap}" ${draft.trap === a.trap ? "selected" : ""}>${a.trap} · ${a.name}</option>`).join("")}</select></label></div><div><label class="field">Data da coleta<input type="date" id="collection-date" value="${draft.date || "2026-10-30"}" required></label><label class="field">Ciclo de monitoramento<input type="number" min="1" max="53" id="cycle" value="${draft.cycle || 20}" required></label></div></div><div class="info" id="trap-info"></div><p class="error" id="form-error" role="alert"></p><div class="form-actions"><a href="#analises" class="btn">Cancelar</a><button class="btn primary">Continuar para imagem →</button></div></form></section>`
  );
}
function trapInfo() {
  const a = areas.find((a) => a.trap === $("trap").value);
  $("trap-info").innerHTML =
    `<strong>Local vinculado à ovitrampa</strong><br>${a.name} · Distrito sanitário ${a.district} · Recife<br>Cadastro demonstrativo da instalação.`;
}
function identify(e) {
  e.preventDefault();
  const id = $("sample-code").value.trim();
  if (records.some((r) => r.id.toLowerCase() === id.toLowerCase())) {
    $("form-error").textContent =
      "Este código já existe. Informe um código único.";
    return;
  }
  const a = areas.find((a) => a.trap === $("trap").value);
  draft = {
    id,
    trap: a.trap,
    area: a.name,
    date: $("collection-date").value,
    cycle: $("cycle").value,
  };
  location.hash = "imagem";
}
function upload() {
  if (!draft.id) return newSample();
  return (
    head(
      "NOVA ANÁLISE",
      "Uma imagem para começar.",
      "Envie uma foto próxima, nítida e bem iluminada da área com ovos.",
    ) +
    `<section class="card form-card">${steps(2)}<div class="form-grid"><div><label class="upload" for="photo-file" id="upload-area"><span style="font-size:32px;color:#769880">↥</span><b>Selecione a imagem da palheta</b><span>JPG, PNG ou WebP · até 10 MB</span><input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="photo-preview"></div></div><div><h3>${esc(draft.id)} · ${esc(draft.trap)}</h3><p class="subtitle">${draft.area} · ${date(draft.date)}</p><h3 style="margin-top:28px">Para uma boa conferência</h3><ul class="check-list"><li>Aproxime a câmera ou o microscópio para registrar os ovos em detalhe</li><li>Mantenha a área fotografada em foco; evite imagens tremidas ou desfocadas</li><li>Use iluminação uniforme e evite reflexos sobre a palheta</li></ul><div class="info">${isApiSession() ? "A imagem será analisada pelo modelo de IA e o resultado deverá ser revisado." : "No modo demonstração, a imagem não é processada por um modelo de IA."}</div></div></div><div class="form-actions"><a href="#nova" class="btn">← Voltar</a><div class="actions"><button class="btn primary" id="analyze-photo" onclick="processDemo(true)" ${photo ? "" : "disabled"}>${isApiSession() ? "Ler imagem com IA →" : "Simular análise →"}</button></div></div></section>`
  );
}
function choosePhoto(e) {
  const f = e.target.files[0];
  if (!f) return;
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
    f.size > 10 * 1024 * 1024
  ) {
    toast("Selecione JPG, PNG ou WebP com até 10 MB.");
    e.target.value = "";
    return;
  }
  if (photo) URL.revokeObjectURL(photo);
  photo = URL.createObjectURL(f);
  $("photo-preview").innerHTML =
    `<p class="sample-caption">${esc(f.name)} · prévia local</p><button class="zoom-image-button" type="button" onclick="openImageZoom(this.querySelector('img').src)" aria-label="Ampliar imagem selecionada"><img class="photo photo-preview" src="${photo}" alt="Foto da palheta selecionada"><span>Ampliar foto ⤢</span></button>`;
  $("analyze-photo").disabled = false;
}
async function processDemo(requirePhoto = false) {
  if (requirePhoto && !photo) return;
  if (isApiSession() && requirePhoto) {
    const file = $("photo-file")?.files?.[0];
    if (!file) { toast("Selecione uma foto antes de enviar para a IA."); return; }
    const form = new FormData();
    form.append("image", file);
    const button = $("analyze-photo");
    if (button) { button.disabled = true; button.textContent = "Lendo imagem…"; }
    try {
      const result = await apiRequest("/analysis/count", { method: "POST", body: form });
      const queuedRecord = { ...draft, count: null, method: "YOLO v51 · teste", status: "Em leitura", jobId: result.job_id };
      records.unshift(queuedRecord);
      if (!persist()) { records.shift(); return; }
      analysisSourceImages[queuedRecord.id] = photo;
      active = queuedRecord;
      draft = {};
      location.hash = "leitura";
      toast("Imagem enviada para leitura.");
    } catch (error) {
      toast(`A leitura não foi concluída: ${error.message}`);
      if (button) { button.disabled = false; button.textContent = "Tentar leitura novamente"; }
    }
    return;
  }
  active = { ...draft, count: 127, method: "IA simulada", status: "A revisar" };
  location.hash = "processando";
}
function manual() {
  active = { ...draft, count: "", method: "Manual", status: "A revisar" };
  location.hash = "revisao";
}
const analysisImages = Object.create(null);
const analysisSourceImages = Object.create(null);
const notifiedAnalysisJobs = new Set();
async function syncAnalysisJobs() {
  let changed = false;
  for (const record of records.filter((item) => item.jobId && (item.status === "Em leitura" || (item.status === "A revisar" && !analysisImages[item.id])))) {
    try {
      const job = await apiRequest(`/analysis/jobs/${encodeURIComponent(record.jobId)}`);
      if (job.status === "completed" && job.result) {
        const wasInProgress = record.status === "Em leitura";
        if (record.status === "Em leitura") {
          record.status = "A revisar";
          record.count = job.result.ovos_individuais;
          record.clusterCount = job.result.aglomerados;
          record.detections = job.result.deteccoes;
        }
        analysisImages[record.id] = job.result.imagem_anotada;
        if (wasInProgress && !notifiedAnalysisJobs.has(record.jobId)) {
          notifiedAnalysisJobs.add(record.jobId);
          toast(`A análise da ovitrampa ${record.trap} foi concluída e aguarda revisão.`);
        }
        changed = true;
      } else if (job.status === "failed") {
        record.status = "Falha na leitura";
        record.readError = job.error || "Falha ao processar a imagem.";
        toast(`A leitura da ovitrampa ${record.trap} falhou.`);
        changed = true;
      }
    } catch (error) {
      if (record.status === "Em leitura" && /401|expirada/i.test(error.message)) {
        record.status = "Falha na leitura";
        record.readError = "Sessão expirada. Entre novamente e envie a imagem.";
        changed = true;
      } else if (record.status === "Em leitura" && /404|não encontrada/i.test(error.message)) {
        record.status = "Falha na leitura";
        record.readError = "A API foi reiniciada; envie a imagem novamente.";
        changed = true;
      }
    }
  }
  if (changed) persist();
}
function analysisRunning() {
  if (!active?.jobId) active = records.find((record) => record.status === "Em leitura") || null;
  if (!active) {
    location.hash = "analises";
    return "";
  }
  const finished = active.status === "A revisar";
  const shownImage = finished ? (analysisImages[active.id] || analysisSourceImages[active.id] || photo) : (analysisSourceImages[active.id] || photo);
  return head("LEITURA DA PALHETA", finished ? "Leitura concluída." : "Análise em andamento.", finished ? "A sugestão está pronta para conferência." : "Você pode voltar à lista ou explorar a plataforma enquanto a leitura acontece.") +
    `<section class="card analysis-progress-card"><div class="analysis-progress-copy"><span class="badge ${finished ? "green" : "blue"}">${finished ? "Leitura concluída" : "Em leitura"}</span><h2>${esc(active.id)} · ${esc(active.trap)}</h2><p>${esc(active.area)} · Coleta ${date(active.date)}</p>${finished ? `<div class="count-box">Ovos individuais sugeridos<strong>${fmt(active.count)}<span> ovos</span></strong></div><p class="info">Aglomerados detectados: <strong>${fmt(active.clusterCount || 0)}</strong>. Revise a imagem e confirme a contagem.</p><button class="btn primary" onclick="openRecord('${esc(active.id)}')">Revisar leitura →</button>` : `<div class="progress"><i></i></div><p class="subtitle">A leitura está sendo processada no servidor. Você receberá um aviso silencioso quando terminar.</p>`}<a class="btn analysis-return" href="#analises">← Voltar às análises</a></div>${shownImage ? `<button class="zoom-image-button analysis-progress-image" type="button" onclick="openImageZoom(this.querySelector('img').src)" aria-label="Ampliar imagem da palheta"><img class="photo" src="${shownImage}" alt="${finished ? "Imagem analisada da palheta" : "Imagem enviada para análise"}"><span>${finished ? "Ver imagem analisada ⤢" : "Ampliar foto ⤢"}</span></button>` : '<div class="info">Prévia da imagem indisponível nesta sessão.</div>'}</section>`;
}
let imageZoomKeyHandler = null;
function openImageZoom(src) {
  closeImageZoom();
  const modal = document.createElement("div");
  modal.id = "image-zoom-modal";
  modal.className = "image-zoom-modal";
  modal.innerHTML = `<button class="image-zoom-close" type="button" aria-label="Fechar imagem ampliada">×</button><div class="image-zoom-tools"><button type="button" aria-label="Diminuir zoom" onclick="changeImageZoom(-0.25)">−</button><button type="button" onclick="resetImageZoom()">100%</button><button type="button" aria-label="Aumentar zoom" onclick="changeImageZoom(0.25)">＋</button></div><div class="image-zoom-stage"><img src="${esc(src)}" alt="Imagem ampliada da palheta"></div><p>Use + e − para ajustar o zoom. Pressione Esc para fechar.</p>`;
  modal.addEventListener("click", (event) => { if (event.target === modal) closeImageZoom(); });
  modal.querySelector(".image-zoom-close").addEventListener("click", closeImageZoom);
  document.body.appendChild(modal);
  resetImageZoom();
  imageZoomKeyHandler = (event) => { if (event.key === "Escape") closeImageZoom(); };
  document.addEventListener("keydown", imageZoomKeyHandler);
}
function changeImageZoom(delta) {
  const img = document.querySelector("#image-zoom-modal .image-zoom-stage img");
  if (!img) return;
  const scale = Math.max(0.5, Math.min(4, (Number(img.dataset.zoom) || 1) + delta));
  img.dataset.zoom = String(scale);
  img.style.transform = `scale(${scale})`;
  const reset = document.querySelector("#image-zoom-modal .image-zoom-tools button:nth-child(2)");
  if (reset) reset.textContent = `${Math.round(scale * 100)}%`;
}
function resetImageZoom() {
  const img = document.querySelector("#image-zoom-modal .image-zoom-stage img");
  if (img) { img.dataset.zoom = "1"; img.style.transform = "scale(1)"; }
  const reset = document.querySelector("#image-zoom-modal .image-zoom-tools button:nth-child(2)");
  if (reset) reset.textContent = "100%";
}
function closeImageZoom() {
  document.getElementById("image-zoom-modal")?.remove();
  if (imageZoomKeyHandler) document.removeEventListener("keydown", imageZoomKeyHandler);
  imageZoomKeyHandler = null;
}
function sampleArt() {
  return `<div class="sample-art"><svg viewBox="0 0 460 250" role="img" aria-label="Ilustração de palheta com ovos; imagem demonstrativa"><defs><pattern id="wood" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H8M0 6H8" stroke="#c7b68f" stroke-width=".5"/></pattern></defs><rect width="460" height="250" fill="#d9cba5"/><rect width="460" height="250" fill="url(#wood)"/>${Array.from(
    { length: 65 },
    (_, i) => {
      const x = 20 + ((i * 67) % 420),
        y = 18 + ((i * 43) % 210);
      return `<ellipse cx="${x}" cy="${y}" rx="2" ry="4" fill="#4e4430" transform="rotate(${i * 19} ${x} ${y})"/>`;
    },
  ).join(
    "",
  )}</svg></div><p class="sample-caption">Ilustração demonstrativa · não representa detecções reais</p>`;
}
function review() {
  if (!active) {
    location.hash = "analises";
    return "";
  }
  return (
    head(
      "CONFERÊNCIA DO LABORATÓRIO",
      "O olhar do técnico faz a diferença.",
      "Revise a sugestão e confirme a contagem final da amostra.",
    ) +
    `<section class="card form-card" style="max-width:1100px">${steps(3)}<div class="review"><div>${photo ? `<button class="zoom-image-button review-zoom" type="button" onclick="openImageZoom(this.querySelector('img').src)" aria-label="Ampliar imagem com as detecções"><img class="photo" src="${photo}" alt="Imagem da palheta com detecções"><span>Ampliar foto ⤢</span></button><p class="sample-caption">${active.method.includes("YOLO") ? "Detecções geradas pelo YOLO v51 (teste)" : "Foto enviada · sem detecções reais neste protótipo"}</p>` : sampleArt()}<div class="info"><strong>${esc(active.id)} · ${active.trap}</strong><br>${active.area} · Coleta ${date(active.date)} · Ciclo ${esc(active.cycle)}</div></div><form id="review-form"><span class="badge ${active.method === "Manual" ? "gray" : "amber"}">${active.method === "Manual" ? "Registro manual" : active.method.includes("YOLO") ? "Leitura YOLO v51 · revisar" : "Sugestão de IA · simulação"}</span><div class="count-box">${active.method === "Manual" ? "Contagem manual" : active.method.includes("YOLO") ? "Ovos individuais detectados pelo YOLO v51" : "Contagem sugerida (exemplo fixo)"}<strong>${active.count === "" ? "—" : active.count}<span> ovos</span></strong></div>${active.clusterCount !== undefined ? `<div class="info">Aglomerados detectados: <strong>${active.clusterCount}</strong>. Eles aparecem separados e exigem conferência; não são somados automaticamente como ovos individuais.</div>` : ""}<label class="field">Contagem final de ovos<input type="number" id="final-count" min="0" max="1000000" step="1" value="${active.count}" required></label><label class="field">Observação da revisão<textarea id="observation" maxlength="500" placeholder="Ex.: ajuste após conferência de ovos agrupados"></textarea></label><div class="info">O registro será confirmado por ${esc(currentUser().name)}. Apenas contagens confirmadas compõem o painel.</div><div class="form-actions"><a href="#analises" class="btn">Voltar à fila</a><button class="btn primary">✓ Confirmar contagem</button></div></form></div></section>`
  );
}
function saveReview(e) {
  e.preventDefault();
  const n = Number($("final-count").value);
  if (!Number.isInteger(n) || n < 0 || n > 1000000) return;
  const r = {
    ...active,
    count: n,
    status: "Confirmada",
    observation: $("observation").value.trim(),
    reviewer: currentUser().name,
    confirmedAt: new Date().toISOString(),
  };
  const idx = records.findIndex((x) => x.id === r.id);
  const previous = records.slice();
  if (idx >= 0) records[idx] = r;
  else records.unshift(r);
  if (!persist()) {
    records = previous;
    return;
  }
  lastSaved = r;
  active = null;
  draft = {};
  photo = "";
  location.hash = "confirmacao";
}
async function openRecord(id) {
  const r = records.find((r) => r.id === id);
  if (!r) return;
  if (r.jobId && !analysisImages[id] && isApiSession()) {
    try {
      const job = await apiRequest(`/analysis/jobs/${encodeURIComponent(r.jobId)}`);
      if (job.status === "completed" && job.result) analysisImages[id] = job.result.imagem_anotada;
    } catch (error) { toast(`Não foi possível carregar a imagem da leitura: ${error.message}`); }
  }
  photo = analysisImages[id] || "";
  if (r.status === "Confirmada") {
    lastSaved = r;
    location.hash = "registro";
  } else {
    active = { ...r };
    location.hash = "revisao";
  }
}
function confirmation() {
  const r = lastSaved;
  if (!r) {
    location.hash = "analises";
    return "";
  }
  const resultPhoto = analysisImages[r.id];
  const dashboardLink = currentUser()?.role === "tecnico" ? "" : '<a href="#dashboard" class="btn">Ver painel →</a>';
  return `<section class="card success"><div class="success-icon">✓</div><div class="eyebrow">${location.hash === "#registro" ? "REGISTRO CONFIRMADO" : "REVISÃO CONCLUÍDA"}</div><h1>Contagem registrada.</h1><p class="subtitle">O resultado já foi salvo para consulta.</p>${resultPhoto ? `<button class="zoom-image-button confirmed-result-image" type="button" onclick="openImageZoom(this.querySelector('img').src)" aria-label="Ampliar foto da análise concluída"><img class="photo" src="${resultPhoto}" alt="Foto da palheta após a análise, com detecções"><span>Ver foto da análise ⤢</span></button>` : ""}<div class="summary">${[
    ["Palheta", r.id],
    ["Ovitrampa", r.trap + " · " + r.area],
    ["Coleta", date(r.date)],
    ["Contagem final", fmt(r.count) + " ovos"],
    ["Origem", r.method],
    ["Responsável", r.reviewer || "Luiza Costa"],
  ]
    .map(([k, v]) => `<div><span>${k}</span><strong>${esc(v)}</strong></div>`)
    .join(
      "",
    )}${r.observation ? `<div><span>Observação</span><span>${esc(r.observation)}</span></div>` : ""}</div><div class="actions" style="justify-content:center"><a href="#nova" class="btn primary">＋ Próxima palheta</a>${dashboardLink}<a href="#analises" class="link">Voltar à fila</a></div></section>`;
}
