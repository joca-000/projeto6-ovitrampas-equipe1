// ROTEADOR: decide qual tela mostrar conforme o perfil logado
function login() {
  return `<section class="card login"><div class="brand"><img src="assets/logo-ovitra.svg" alt="Ovitra AI" class="brand-logo"></div><div class="eyebrow">BEM-VINDO(A)</div><h1>Dados que ajudam a cuidar.</h1><p class="subtitle" style="margin-bottom:25px">Entre com as credenciais da sua conta de avaliação.</p><form id="login-form"><label class="field">E-mail<input id="login-email" type="email" required autocomplete="username" placeholder="nome@instituicao.gov.br"></label><label class="field">Senha<input id="login-pass" type="password" required autocomplete="current-password"></label><p class="error" id="login-error" role="alert"></p><button class="btn primary" style="width:100%">Entrar →</button></form><div class="demo-access"><p class="access-note">Acesso conectado ao servidor. Solicite à equipe uma conta de avaliação com o perfil adequado.</p><p class="access-note">O administrador do sistema gerencia contas; imagens e dados operacionais permanecem restritos por perfil.</p></div></section>`;
}

function passwordChangePage() {
  return `<section class="card form-card"><div class="eyebrow">PRIMEIRO ACESSO</div><h1>Defina sua senha pessoal.</h1><p class="subtitle">A conta foi criada com uma senha temporária. Troque-a para continuar.</p><form id="password-change-form" class="sysadmin-form"><label class="field">Senha temporária atual<input name="current_password" type="password" required autocomplete="current-password"></label><label class="field">Nova senha (mínimo 12 caracteres)<input name="new_password" type="password" minlength="12" maxlength="128" required autocomplete="new-password"></label><label class="field">Confirme a nova senha<input name="confirmation" type="password" minlength="12" maxlength="128" required autocomplete="new-password"></label><p class="error" id="password-change-error" role="alert"></p><button class="btn primary">Salvar nova senha</button></form></section>`;
}

function shell(u) {
  document.body.classList.toggle("logged-out", !u);
  if (!u) return;
  const r = ROLES[u.role];
  $("nav").innerHTML = r.nav
    .map(
      ([p, i, t]) =>
        `<a href="#${p}" data-page="${p}">${i} <span>${t}</span>${p === "analises" ? '<b id="pending"></b>' : ""}</a>`,
    )
    .join("");
  $("nav-label").textContent =
    u.role === "sysadmin"
      ? "ADMINISTRAÇÃO DO SISTEMA"
      : u.role === "admin"
        ? "GESTÃO OPERACIONAL"
        : "ÁREA DO LABORATÓRIO";
  $("brand").href = "#" + r.home;
  $("profile-name").innerHTML = `${esc(u.name)}<small>${esc(u.label)}</small>`;
  const ph = $("profile-photo"),
    sm = $("header-photo");
  [ph, sm].forEach((el) => {
    el.style.display = u.role === "tecnico" ? "" : "none";
  });
  $("profile-initial").textContent = u.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  $("profile-initial").style.display = u.role === "tecnico" ? "none" : "";
}

let analysisPollTimer = null;
function scheduleAnalysisPolling() {
  clearTimeout(analysisPollTimer);
  if (!isApiSession() || !records.some((record) => record.jobId && (record.status === "Em leitura" || (record.status === "A revisar" && !analysisImages[record.id])))) return;
  analysisPollTimer = setTimeout(async () => {
    await syncAnalysisJobs();
    if (["#analises", "#leitura"].includes(location.hash)) render();
    else scheduleAnalysisPolling();
  }, 2500);
}

function render() {
  clearTimeout(timer);
  const u = currentUser();
  let page = location.hash.slice(1) || "";
  const titles = {
    dashboard: "Visão geral",
    analises: "Análises de palhetas",
    nova: "Nova análise",
    imagem: "Imagem da palheta",
    revisao: "Revisão da contagem",
    confirmacao: "Contagem registrada",
    registro: "Registro confirmado",
    territorio: "Monitoramento territorial",
    acesso: "Acesso",
    processando: "Análise em andamento",
    leitura: "Análise em andamento",
    usuarios: "Usuários e perfis",
    logs: "Logs de auditoria",
    configuracoes: "Configurações do sistema",
    senha: "Troca de senha obrigatória",
  };
  // sem login → só a tela de acesso
  if (!u) {
    page = "acesso";
    if (location.hash !== "#acesso") history.replaceState(null, "", "#acesso");
  } else {
    if (u.must_change_password && isApiSession()) page = "senha";
    if (page === "acesso" || !titles[page]) page = ROLES[u.role].home;
    if (page !== "senha" && !canAccess(page)) {
      toast("Você não tem acesso a esta área.");
      page = ROLES[u.role].home;
    }
    if (location.hash.slice(1) !== page) {
      history.replaceState(null, "", "#" + page);
    }
  }
  shell(u);
  $("crumb").textContent = titles[page];
  document.querySelectorAll("nav a").forEach((a) => {
    const on =
      a.dataset.page === page ||
      ((page === "imagem" || page === "revisao" || page === "processando" || page === "leitura") &&
        a.dataset.page === "nova");
    a.classList.toggle("active", on);
    on
      ? a.setAttribute("aria-current", "page")
      : a.removeAttribute("aria-current");
  });
  if ($("pending"))
    $("pending").textContent = records.filter(
      (r) => r.status === "A revisar",
    ).length;
  const views = {
    dashboard,
    analises: analyses,
    nova: newSample,
    imagem: upload,
    revisao: review,
    confirmacao: confirmation,
    registro: confirmation,
    territorio: territory,
    usuarios: systemUsersPage,
    logs: systemLogsPage,
    configuracoes: systemConfigPage,
    senha: passwordChangePage,
    acesso: login,
    processando: () =>
      `<section class="card success"><div class="eyebrow">SIMULAÇÃO DE ANÁLISE</div><h1>Preparando a conferência...</h1><p class="subtitle">A contagem de exemplo será disponibilizada para revisão.</p><div class="progress"><i></i></div><p class="sample-caption">Nenhum modelo de IA está processando esta imagem.</p></section>`,
    leitura: analysisRunning,
  };
  destroyMap();
  $("main").innerHTML = views[page]();
  bindFilters();
  if (page === "usuarios") bindSystemUsers();
  if (page === "logs") bindSystemLogs();
  if (page === "configuracoes") bindSystemConfig();
  if (page === "dashboard" || page === "territorio") initMap();
  if (page === "analises") {
    $("query").oninput = search;
    $("status-filter").onchange = search;
  }
  if (page === "nova") {
    $("identify").onsubmit = identify;
    $("trap").onchange = trapInfo;
    trapInfo();
  }
  if (page === "imagem" && $("photo-file"))
    $("photo-file").onchange = choosePhoto;
  if (page === "revisao" && $("review-form"))
    $("review-form").onsubmit = saveReview;
  if (page === "acesso") {
    $("login-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const result = await signIn($("login-email").value, $("login-pass").value);
        if (result.ok) {
          if (result.mustChangePassword) { toast("Sua conta exige troca de senha. Essa tela será conectada na próxima etapa."); }
          location.hash = ROLES[currentUser().role].home;
          render();
        } else $("login-error").textContent = "E-mail ou senha incorretos.";
      } catch (error) { $("login-error").textContent = error.message || "Não foi possível conectar à API."; }
    };
    document.body.classList.add("api-mode");
  }
  if (page === "senha") $("password-change-form").onsubmit = async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.new_password !== data.confirmation) { $("password-change-error").textContent = "As senhas novas não coincidem."; return; }
    try {
      await apiRequest("/auth/change-password", { method: "POST", body: JSON.stringify({ current_password: data.current_password, new_password: data.new_password }) });
      signOut();
      toast("Senha alterada. Entre novamente com sua nova senha.");
    } catch (error) { $("password-change-error").textContent = error.message; }
  };
  if (page === "usuarios" && isApiSession() && !serverUsersLoaded) {
    apiRequest("/admin/users").then((rows) => {
      USERS = rows.map((row) => frontendUser({ ...row, name: row.email }));
      serverUsersLoaded = true;
      render();
    }).catch((error) => toast(`Não foi possível carregar usuários: ${error.message}`));
  }
  if (page === "logs" && isApiSession() && serverAuditEntries === null) {
    apiRequest("/admin/audit").then((rows) => {
      serverAuditEntries = rows;
      render();
    }).catch((error) => toast(`Não foi possível carregar logs: ${error.message}`));
  }
  scheduleAnalysisPolling();
  if (page === "processando") {
    if (!active) {
      location.hash = "nova";
      return;
    }
    timer = setTimeout(() => (location.hash = "revisao"), 1900);
  }
}
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
const themeToggle = document.getElementById("theme-toggle");
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  if (!themeToggle) return;
  themeToggle.innerHTML = dark ? "☀ <span>Modo claro</span>" : "☾ <span>Modo noturno</span>";
  themeToggle.setAttribute("aria-label", dark ? "Ativar modo claro" : "Ativar modo noturno");
  themeToggle.title = dark ? "Ativar modo claro" : "Ativar modo noturno";
}
applyTheme(localStorage.getItem("ovitra-theme") || "light");
if (themeToggle) themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("ovitra-theme", theme);
  applyTheme(theme);
});
render();
