const USERS_KEY = 'serverkey_users';
const SESSION_KEY = 'serverkey_session';

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function hashPassword(password) {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `sk_${Math.abs(hash).toString(36)}`;
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}

export function register({ name, email, password }) {
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  if (!trimmedName || !trimmedEmail || !password) {
    return { ok: false, error: 'Preencha todos os campos.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'A senha deve ter pelo menos 6 caracteres.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { ok: false, error: 'E-mail inválido.' };
  }

  const users = readUsers();
  if (users.some((u) => u.email === trimmedEmail)) {
    return { ok: false, error: 'Este e-mail já está cadastrado.' };
  }

  const user = {
    id: crypto.randomUUID(),
    name: trimmedName,
    email: trimmedEmail,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  users.push(user);
  writeUsers(users);

  const session = { userId: user.id, email: user.email, name: user.name };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  return { ok: true, session };
}

export function login({ email, password }) {
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedEmail || !password) {
    return { ok: false, error: 'Informe e-mail e senha.' };
  }

  const users = readUsers();
  const user = users.find((u) => u.email === trimmedEmail);

  if (!user || user.passwordHash !== hashPassword(password)) {
    return { ok: false, error: 'E-mail ou senha incorretos.' };
  }

  const session = { userId: user.id, email: user.email, name: user.name };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  return { ok: true, session };
}
