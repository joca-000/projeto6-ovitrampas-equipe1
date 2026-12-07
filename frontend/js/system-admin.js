// Administração de contas e configurações do protótipo. Não inclui imagens nem dados de análises.
const SYSTEM_ROLES = {
  tecnico: "Técnico de laboratório",
  admin: "Gestão operacional",
  sysadmin: "Administrador do sistema",
};
const AUDIT_KEY = "ovitra-audit-v1";
const CONFIG_KEY = "ovitra-system-config-v1";

function auditLog(action, target = "", detail = "") {
  try {
    const entries = JSON.parse(localStorage.getItem(AUDIT_KEY)) || [];
    const actor = currentUser();
    entries.unshift({
      at: new Date().toISOString(),
      actor: actor ? actor.email : "sessão de demonstração",
      action,
      target,
      detail,
    });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(entries.slice(0, 250)));
  } catch {
    // A trilha é apenas demonstrativa e fica neste navegador.
  }
}

function saveUsers() {
  try {
    localStorage.setItem("ovitra-users-v1", JSON.stringify(USERS));
    return true;
  } catch {
    toast("Não foi possível salvar usuários neste navegador.");
    return false;
  }
}

function systemUsersPage() {
  const entries = USERS.map((u) => `<tr>
    <td><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small></td>
    <td><select aria-label="Perfil de ${esc(u.name)}" data-role-email="${esc(u.email)}" data-user-id="${esc(u.id || "")}">${Object.entries(SYSTEM_ROLES).map(([key, label]) => `<option value="${key}" ${u.role === key ? "selected" : ""}>${label}</option>`).join("")}</select></td>
    <td><span class="badge ${u.active === false ? "gray" : "green"}">${u.active === false ? "Inativo" : "Ativo"}</span></td>
    <td><button class="link" data-toggle-email="${esc(u.email)}" data-user-id="${esc(u.id || "")}" data-active="${u.active !== false}">${u.active === false ? "Reativar" : "Desativar"}</button></td>
  </tr>`).join("");
  return head("ADMINISTRAÇÃO DO SISTEMA", "Usuários e perfis.", "Crie contas, atribua permissões e acompanhe o acesso ao sistema.", "") +
    `<div class="sysadmin-notice"><strong>Acesso por função</strong><span>Administradores do sistema gerenciam contas, perfis e configurações. Imagens e detalhes operacionais permanecem fora desta área.</span></div>
    <div class="sysadmin-grid"><section class="card sysadmin-form-card"><div class="card-head"><div><h2>Novo usuário</h2><p>Conta de demonstração salva neste navegador</p></div></div>
      <form id="user-create-form" class="sysadmin-form">
        ${isApiSession() ? '<p class="sample-caption">A API ainda cadastra contas por e-mail, perfil e senha temporária.</p>' : '<label class="field">Nome<input name="name" required maxlength="80" autocomplete="off" placeholder="Nome completo"></label>'}
        <label class="field">E-mail institucional<input name="email" type="email" required maxlength="120" autocomplete="off" placeholder="nome@instituicao.gov.br"></label>
        <label class="field">Perfil<select name="role" required><option value="tecnico">Técnico de laboratório</option><option value="admin">Gestão operacional</option><option value="sysadmin">Administrador do sistema</option></select></label>
        <label class="field">Senha inicial<input name="pass" type="password" required minlength="${isApiSession() ? 12 : 6}" autocomplete="new-password" placeholder="Mínimo de ${isApiSession() ? 12 : 6} caracteres"></label>
        <button class="btn primary">Criar usuário</button><p class="sample-caption">Não use senhas reais neste protótipo local.</p>
      </form></section>
      <section class="card"><div class="card-head"><div><h2>Contas cadastradas</h2><p>${USERS.length} usuários neste navegador</p></div></div><div class="table-wrap"><table><thead><tr><th>USUÁRIO</th><th>PERFIL</th><th>STATUS</th><th>AÇÃO</th></tr></thead><tbody>${entries}</tbody></table></div></section></div>`;
}

function bindSystemUsers() {
  const form = $("user-create-form");
  form.onsubmit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const email = values.email.trim().toLowerCase();
    if (isApiSession()) {
      apiRequest("/admin/users", { method: "POST", body: JSON.stringify({ email, password: values.pass, role: backendRole(values.role) }) })
        .then(() => { serverUsersLoaded = false; toast("Conta criada. A pessoa deverá trocar a senha no primeiro acesso."); render(); })
        .catch((error) => toast(error.message));
      return;
    }
    if (USERS.some((u) => u.email.toLowerCase() === email)) {
      toast("Já existe uma conta com este e-mail.");
      return;
    }
    USERS.push({ email, pass: values.pass, name: values.name.trim(), role: values.role, label: SYSTEM_ROLES[values.role], active: true });
    if (!saveUsers()) { USERS.pop(); return; }
    auditLog("Usuário criado", email, `Perfil: ${SYSTEM_ROLES[values.role]}`);
    toast("Usuário criado.");
    render();
  };
  document.querySelectorAll("[data-role-email]").forEach((select) => {
    select.onchange = () => {
      const user = USERS.find((u) => u.email === select.dataset.roleEmail);
      if (!user) return;
      if (isApiSession()) {
        apiRequest(`/admin/users/${encodeURIComponent(select.dataset.userId)}`, { method: "PATCH", body: JSON.stringify({ role: backendRole(select.value) }) })
          .then(() => { serverUsersLoaded = false; toast("Perfil atualizado no backend."); render(); })
          .catch((error) => toast(error.message));
        return;
      }
      if (user.email === currentUser().email) {
        select.value = user.role;
        toast("Não é possível alterar o próprio perfil durante a sessão.");
        return;
      }
      const oldRole = user.role;
      user.role = select.value;
      user.label = SYSTEM_ROLES[user.role];
      if (!saveUsers()) { user.role = oldRole; user.label = SYSTEM_ROLES[oldRole]; return; }
      auditLog("Perfil alterado", user.email, `${SYSTEM_ROLES[oldRole]} → ${SYSTEM_ROLES[user.role]}`);
      toast("Perfil atualizado.");
      render();
    };
  });
  document.querySelectorAll("[data-toggle-email]").forEach((button) => {
    button.onclick = () => {
      const user = USERS.find((u) => u.email === button.dataset.toggleEmail);
      if (!user) return;
      if (isApiSession()) {
        apiRequest(`/admin/users/${encodeURIComponent(button.dataset.userId)}`, { method: "PATCH", body: JSON.stringify({ is_active: button.dataset.active !== "true" }) })
          .then(() => { serverUsersLoaded = false; toast("Status atualizado no backend."); render(); })
          .catch((error) => toast(error.message));
        return;
      }
      if (user.email === currentUser().email && user.active !== false) {
        toast("Não é possível desativar a própria conta durante a sessão.");
        return;
      }
      const wasActive = user.active !== false;
      user.active = !wasActive;
      if (!saveUsers()) { user.active = wasActive; return; }
      auditLog(user.active ? "Usuário reativado" : "Usuário desativado", user.email);
      toast(user.active ? "Usuário reativado." : "Usuário desativado.");
      render();
    };
  });
}

function systemLogsPage() {
  let entries = [];
  try { entries = isApiSession() ? (serverAuditEntries || []) : (JSON.parse(localStorage.getItem(AUDIT_KEY)) || []); } catch {}
  const rows = entries.map((e) => `<tr><td>${new Date(e.occurred_at || e.at).toLocaleString("pt-BR")}</td><td>${esc(e.actor_email || e.actor || "—")}</td><td><strong>${esc(e.action)}</strong></td><td>${esc(e.target_email || e.target || "—")}</td><td>${esc(e.detail || "—")}</td></tr>`).join("");
  return head("ADMINISTRAÇÃO DO SISTEMA", "Trilha de auditoria.", isApiSession() ? "Consulte ações registradas pelo backend." : "Consulte ações registradas neste navegador.", isApiSession() ? "" : `<button id="clear-audit" class="btn">Limpar logs</button>`) +
    `<div class="sysadmin-notice"><strong>Escopo dos logs</strong><span>Esta trilha registra autenticações e mudanças de contas. Ela não coleta imagens, contagens nem detalhes de análises.</span></div>
    <section class="card"><div class="card-head"><div><h2>Eventos recentes</h2><p>${entries.length} eventos armazenados localmente</p></div></div><div class="table-wrap"><table><thead><tr><th>DATA E HORA</th><th>RESPONSÁVEL</th><th>EVENTO</th><th>ALVO</th><th>DETALHE</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="empty">Nenhum evento registrado.</td></tr>'}</tbody></table></div></section>`;
}

function bindSystemLogs() {
  const button = $("clear-audit");
  if (button) button.onclick = () => {
    localStorage.removeItem(AUDIT_KEY);
    auditLog("Logs limpos");
    render();
  };
}

function systemConfigPage() {
  let config = { institution: "Vigilância ambiental", municipality: "Recife · Pernambuco", sessionMinutes: "30", retentionDays: "365" };
  try { config = { ...config, ...JSON.parse(localStorage.getItem(CONFIG_KEY)) }; } catch {}
  return head("ADMINISTRAÇÃO DO SISTEMA", "Configurações gerais.", "Ajuste informações e parâmetros demonstrativos do ambiente.", "") +
    `<div class="sysadmin-notice"><strong>Configuração demonstrativa</strong><span>Os valores abaixo são guardados somente neste navegador e não alteram o backend nem os processos operacionais.</span></div>
    <section class="card sysadmin-config-card"><div class="card-head"><div><h2>Identificação e acesso</h2><p>Parâmetros gerais do protótipo</p></div></div><form id="system-config-form" class="sysadmin-form sysadmin-config-form">
      <label class="field">Nome do ambiente<input name="institution" required maxlength="80" value="${esc(config.institution)}"></label>
      <label class="field">Município<input name="municipality" required maxlength="80" value="${esc(config.municipality)}"></label>
      <label class="field">Duração de sessão (minutos)<input name="sessionMinutes" type="number" min="5" max="480" required value="${esc(config.sessionMinutes)}"><small>Parâmetro de referência; expiração não é aplicada neste protótipo.</small></label>
      <label class="field">Retenção de logs (dias)<input name="retentionDays" type="number" min="1" max="3650" required value="${esc(config.retentionDays)}"><small>Parâmetro de referência; a limpeza não é automática.</small></label>
      <button class="btn primary">Salvar configurações</button>
    </form></section>`;
}

function bindSystemConfig() {
  $("system-config-form").onsubmit = (event) => {
    event.preventDefault();
    const config = Object.fromEntries(new FormData(event.currentTarget));
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
      auditLog("Configurações atualizadas");
      toast("Configurações salvas neste navegador.");
    } catch { toast("Não foi possível salvar as configurações."); }
  };
}
