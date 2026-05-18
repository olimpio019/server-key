import { login, register } from '../lib/auth.js';
import { APP_NAME } from '../config.js';

export function renderAuth(onSuccess) {
  let mode = 'login';

  const container = document.createElement('div');
  container.className = 'page page--auth';
  container.innerHTML = `
    <header class="top-bar">
      <div class="brand">
        <span class="brand__icon" aria-hidden="true">${shieldIcon()}</span>
        <span class="brand__text">${APP_NAME}</span>
      </div>
      <div class="security-badge">
        <span class="security-badge__dot"></span>
        Conexão segura · TLS 1.3
      </div>
    </header>

    <main class="auth-layout">
      <section class="auth-hero">
        <h1>Portal de desbloqueio<br /><span class="gradient-text">autorizado</span></h1>
        <p class="auth-hero__desc">
          Acesse sua conta para iniciar o processo de desbloqueio do sistema operacional
          com criptografia de ponta a ponta.
        </p>
        <ul class="trust-list">
          <li>${checkIcon()} Autenticação local criptografada</li>
          <li>${checkIcon()} Sessão protegida no dispositivo</li>
          <li>${checkIcon()} Zero dados enviados a servidores externos</li>
        </ul>
      </section>

      <section class="card card--auth">
        <div class="tabs" role="tablist">
          <button type="button" class="tabs__btn tabs__btn--active" data-mode="login" role="tab">Entrar</button>
          <button type="button" class="tabs__btn" data-mode="register" role="tab">Criar conta</button>
        </div>

        <form class="form" id="auth-form" novalidate>
          <div class="form__field form__field--register hidden" data-field="name">
            <label for="name">Nome completo</label>
            <input id="name" name="name" type="text" autocomplete="name" placeholder="Seu nome" />
          </div>
          <div class="form__field">
            <label for="email">E-mail</label>
            <input id="email" name="email" type="email" autocomplete="email" placeholder="voce@email.com" required />
          </div>
          <div class="form__field">
            <label for="password">Senha</label>
            <input id="password" name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" placeholder="••••••••" required minlength="6" />
          </div>
          <p class="form__error hidden" id="auth-error" role="alert"></p>
          <button type="submit" class="btn btn--primary btn--full" id="auth-submit">
            <span class="btn__label">Entrar com segurança</span>
            <span class="btn__spinner hidden" aria-hidden="true"></span>
          </button>
        </form>

        <p class="card__footnote">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          Credenciais armazenadas apenas neste navegador.
        </p>
      </section>
    </main>

    <footer class="site-footer">
      <span>© ${new Date().getFullYear()} ${APP_NAME}</span>
      <span class="mono">v1.0.0 · build secure</span>
    </footer>
  `;

  const form = container.querySelector('#auth-form');
  const errorEl = container.querySelector('#auth-error');
  const nameField = container.querySelector('[data-field="name"]');
  const submitBtn = container.querySelector('#auth-submit');
  const labelEl = submitBtn.querySelector('.btn__label');
  const spinner = submitBtn.querySelector('.btn__spinner');

  function setMode(next) {
    mode = next;
    container.querySelectorAll('.tabs__btn').forEach((btn) => {
      btn.classList.toggle('tabs__btn--active', btn.dataset.mode === mode);
    });
    nameField.classList.toggle('hidden', mode === 'login');
    form.password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    labelEl.textContent = mode === 'login' ? 'Entrar com segurança' : 'Criar conta segura';
    errorEl.classList.add('hidden');
    errorEl.textContent = '';
  }

  container.querySelectorAll('.tabs__btn').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.classList.add('hidden');
    submitBtn.disabled = true;
    spinner.classList.remove('hidden');

    await delay(400);

    const data = Object.fromEntries(new FormData(form));
    const result =
      mode === 'login'
        ? login({ email: data.email, password: data.password })
        : register({ name: data.name, email: data.email, password: data.password });

    spinner.classList.add('hidden');
    submitBtn.disabled = false;

    if (!result.ok) {
      errorEl.textContent = result.error;
      errorEl.classList.remove('hidden');
      return;
    }

    onSuccess(result.session);
  });

  return container;
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function shieldIcon() {
  return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L4 5v6c0 5.5 3.8 10.7 8 12 4.2-1.3 8-6.5 8-12V5l-8-3z"/><path d="M9 12l2 2 4-4" stroke="#22c55e"/></svg>`;
}

function checkIcon() {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>`;
}
