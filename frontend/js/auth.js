// ACESSO E PERFIS
// ATENÇÃO: protótipo sem servidor. Isto controla o que cada perfil VÊ, mas não é segurança real
// (qualquer pessoa com conhecimento técnico consegue contornar). Em produção, a autenticação
// e as permissões precisam ser validadas em um backend.
// Contas e senhas são mantidas no backend; o cliente não recebe credenciais embutidas.
let USERS = [];
let serverUsersLoaded = false;
let serverAuditEntries = null;
const ROLES = {
  tecnico: {
    home: "analises",
    pages: [
      "analises",
      "nova",
      "imagem",
      "processando",
      "revisao",
      "leitura",
      "confirmacao",
      "registro",
    ],
    nav: [
      ["analises", "⌕", "Análises de palhetas"],
      ["nova", "⊕", "Nova análise"],
    ],
  },
  admin: {
    home: "dashboard",
    pages: ["dashboard", "territorio"],
    nav: [
      ["dashboard", "▦", "Visão geral"],
      ["territorio", "⌖", "Monitoramento territorial"],
    ],
  },
  sysadmin: {
    home: "usuarios",
    pages: ["usuarios", "logs", "configuracoes"],
    nav: [
      ["usuarios", "♙", "Usuários e perfis"],
      ["logs", "≋", "Logs de auditoria"],
      ["configuracoes", "⚙", "Configurações"],
    ],
  },
};
let API_BASE = localStorage.getItem("ovitra-api-base") || window.OVITRA_API_BASE || "http://localhost:8000";
function authMode() { return "api"; }
async function apiRequest(path, options = {}) {
  const token = sessionStorage.getItem("ovitra-api-token");
  const headers = { ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers };
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!response.ok) {
    let message = `Falha na API (${response.status}).`;
    try { message = (await response.json()).detail || message; } catch {}
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}
function currentUser() {
  try {
    const remote = sessionStorage.getItem("ovitra-api-user");
    if (remote && sessionStorage.getItem("ovitra-api-token")) return JSON.parse(remote);
    const e = sessionStorage.getItem("ovitra-session");
    return USERS.find((u) => u.email === e && u.active !== false) || null;
  } catch {
    return null;
  }
}
async function signIn(email, pass) {
  if (authMode() === "api") {
    const result = await apiRequest("/auth/login", { method: "POST", body: JSON.stringify({ email, password: pass }) });
    sessionStorage.setItem("ovitra-api-token", result.access_token);
    const user = await apiRequest("/auth/me");
    const roles = { LABORATORIO: "tecnico", GESTAO: "admin", ADMIN: "sysadmin" };
    const mapped = { ...user, name: user.email, label: { tecnico: "Técnica de laboratório", admin: "Gestão operacional", sysadmin: "Administrador do sistema" }[roles[user.role]], role: roles[user.role], active: user.is_active };
    mapped.must_change_password = result.must_change_password || user.must_change_password;
    sessionStorage.setItem("ovitra-api-user", JSON.stringify(mapped));
    return { ok: true, mustChangePassword: mapped.must_change_password, user: mapped };
  }
  return { ok: false };
}
function signOut() {
  const u = currentUser();
  if (u && typeof auditLog === "function") auditLog("Logout realizado", u.email);
  try {
    sessionStorage.removeItem("ovitra-session");
    sessionStorage.removeItem("ovitra-api-token");
    sessionStorage.removeItem("ovitra-api-user");
  } catch {}
  draft = {};
  active = null;
  photo = "";
  lastSaved = null;
  location.hash = "acesso";
  render();
}
function canAccess(page) {
  const u = currentUser();
  return !!u && ROLES[u.role].pages.includes(page);
}

function isApiSession() { return !!sessionStorage.getItem("ovitra-api-token"); }

function backendRole(role) {
  return ({ tecnico: "LABORATORIO", admin: "GESTAO", sysadmin: "ADMIN" })[role];
}

function frontendUser(user) {
  const roles = { LABORATORIO: "tecnico", GESTAO: "admin", ADMIN: "sysadmin" };
  const role = roles[user.role];
  return { ...user, name: user.name || user.email, label: { tecnico: "Técnica de laboratório", admin: "Gestão operacional", sysadmin: "Administrador do sistema" }[role], role, active: user.is_active };
}
