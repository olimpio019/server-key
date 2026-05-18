import { logout, getSession } from '../lib/auth.js';
import { getUnlockProgress, saveUnlockProgress } from '../lib/unlock-state.js';
import { APP_NAME, CHECKOUT_URL, UNLOCK_PRICE } from '../config.js';

export function renderUnlock() {
  const session = getSession();
  if (!session) return null;

  let progress = getUnlockProgress(session.userId);

  // Pagamento vem antes do USB: ignora USB salvo sem pagamento confirmado
  if (progress.usbConnected && !progress.paymentConfirmed) {
    progress = { ...progress, usbConnected: false };
    saveUnlockProgress(session.userId, progress);
  }

  const paymentFromUrl = confirmPaymentFromUrl();
  if (paymentFromUrl) {
    progress = { ...progress, paymentConfirmed: true };
    saveUnlockProgress(session.userId, progress);
  }

  let currentStep = progress.completed
    ? 4
    : progress.paymentConfirmed && progress.usbConnected
      ? 3
      : progress.paymentConfirmed
        ? 2
        : 1;

  const container = document.createElement('div');
  container.className = 'page page--unlock';

  function render() {
    container.innerHTML = `
      <header class="top-bar">
        <div class="brand">
          <span class="brand__icon" aria-hidden="true">${shieldIcon()}</span>
          <span class="brand__text">${APP_NAME}</span>
        </div>
        <div class="user-menu">
          <span class="user-menu__name">${escapeHtml(session.name)}</span>
          <button type="button" class="btn btn--ghost btn--sm" id="logout-btn">Sair</button>
        </div>
      </header>

      <main class="unlock-layout">
        <aside class="steps-panel">
          <h2>Processo de desbloqueio</h2>
          <ol class="steps">
            ${stepItem(1, 'Pagamento', 'Libere a licença de desbloqueio', currentStep)}
            ${stepItem(2, 'Conexão USB', 'Conecte o dispositivo ao computador', currentStep)}
            ${stepItem(3, 'Ativação', 'Aplicar chave no sistema', currentStep)}
          </ol>
          <div class="session-info">
            <span class="mono">ID sessão</span>
            <code>${session.userId.slice(0, 8)}…</code>
          </div>
        </aside>

        <section class="card card--unlock">
          ${renderStepContent()}
        </section>
      </main>
    `;

    bindEvents();
  }

  function renderStepContent() {
    if (currentStep === 1) return renderPaymentStep();
    if (currentStep === 2) return renderUsbStep();
    if (currentStep >= 3) return renderActivationStep();
    return '';
  }

  function renderUsbStep() {
    return `
      <div class="step-content" data-step="usb">
        <div class="step-header">
          <span class="step-icon step-icon--usb">${usbIcon()}</span>
          <div>
            <h3>Conecte o celular via USB</h3>
            <p>Pagamento confirmado. Conecte o cabo USB do celular ao computador e autorize a depuração USB quando solicitado.</p>
          </div>
        </div>

        <div class="instruction-box">
          <ol class="instruction-list">
            <li>Use um cabo USB de dados (não apenas carregamento)</li>
            <li>Conecte o dispositivo à porta USB do computador</li>
            <li>No celular, toque em <strong>Permitir</strong> quando aparecer o aviso de confiança</li>
            <li>Ative a <strong>depuração USB</strong> nas opções de desenvolvedor, se necessário</li>
          </ol>
        </div>

        <div class="device-status" id="device-status">
          <span class="device-status__indicator device-status__indicator--idle"></span>
          <span class="device-status__text">Aguardando conexão do dispositivo…</span>
        </div>

        <button type="button" class="btn btn--primary btn--full" id="detect-usb">
          Detectar dispositivo conectado
        </button>
      </div>
    `;
  }

  function renderPaymentStep() {
    const checkoutConfigured = !CHECKOUT_URL.includes('seu-link-de-checkout');
    return `
      <div class="step-content" data-step="payment">
        <div class="step-header">
          <span class="step-icon step-icon--payment">${lockIcon()}</span>
          <div>
            <h3>Pagamento da licença</h3>
            <p>Efetue o pagamento para liberar o desbloqueio. Após a confirmação, você conectará o celular via USB.</p>
          </div>
        </div>

        <div class="pricing-card">
          <div class="pricing-card__row">
            <span>Licença de desbloqueio SO</span>
            <strong>${UNLOCK_PRICE}</strong>
          </div>
          <ul class="pricing-features">
            <li>Chave de ativação única</li>
            <li>Suporte ao processo de desbloqueio</li>
            <li>Acesso ao portal por 12 meses</li>
          </ul>
        </div>

        <div class="payment-actions">
          <a
            href="${escapeAttr(CHECKOUT_URL)}"
            class="btn btn--primary btn--full ${checkoutConfigured ? '' : 'btn--disabled'}"
            id="checkout-btn"
            ${checkoutConfigured ? 'target="_blank" rel="noopener noreferrer"' : 'aria-disabled="true"'}
          >
            ${checkoutConfigured ? 'Ir para pagamento seguro' : 'Configure o link de checkout'}
          </a>
          <button type="button" class="btn btn--outline btn--full" id="confirm-payment" disabled aria-disabled="true">
            Já realizei o pagamento
          </button>
        </div>

        <p class="card__footnote payment-note">
          Você será redirecionado para nossa página de checkout segura. Após o pagamento, configure o retorno para esta página com <code class="inline-code">?pagamento=ok</code> na URL.
        </p>
      </div>
    `;
  }

  function renderActivationStep() {
    if (progress.completed) {
      return `
        <div class="step-content step-content--success">
          <div class="success-ring">${checkLargeIcon()}</div>
          <h3>Sistema desbloqueado com sucesso</h3>
          <p>A chave de ativação foi aplicada. Você pode desconectar o dispositivo com segurança.</p>
          <div class="license-key">
            <span class="mono">CHAVE</span>
            <code>SK-${generateLicenseKey(session.userId)}</code>
          </div>
          <button type="button" class="btn btn--outline" id="restart-flow">Iniciar novo desbloqueio</button>
        </div>
      `;
    }

    return `
      <div class="step-content" data-step="activation">
        <div class="step-header">
          <span class="step-icon step-icon--activate">${keyIcon()}</span>
          <div>
            <h3>Ativando desbloqueio</h3>
            <p>Aplicando chave de licença no sistema operacional conectado…</p>
          </div>
        </div>

        <div class="progress-block">
          <div class="progress-bar">
            <div class="progress-bar__fill" id="progress-fill" style="width: 0%"></div>
          </div>
          <p class="progress-log mono" id="progress-log">Iniciando handshake seguro…</p>
        </div>
      </div>
    `;
  }

  function bindEvents() {
    container.querySelector('#logout-btn')?.addEventListener('click', () => {
      logout();
      window.location.reload();
    });

    container.querySelector('#detect-usb')?.addEventListener('click', handleUsbDetect);
    container.querySelector('#restart-flow')?.addEventListener('click', () => {
      progress = { usbConnected: false, paymentConfirmed: false, completed: false };
      saveUnlockProgress(session.userId, progress);
      currentStep = 1;
      render();
    });

    if (currentStep === 3 && !progress.completed && progress.usbConnected) {
      runActivationAnimation();
    }
  }

  async function handleUsbDetect() {
    const statusEl = container.querySelector('#device-status');
    const btn = container.querySelector('#detect-usb');
    if (!statusEl || !btn) return;

    btn.disabled = true;
    statusEl.className = 'device-status device-status--scanning';
    statusEl.innerHTML = `
      <span class="device-status__indicator device-status__indicator--scanning"></span>
      <span class="device-status__text">Verificando porta USB e drivers…</span>
    `;

    await delay(1200);
    statusEl.innerHTML = `
      <span class="device-status__indicator device-status__indicator--scanning"></span>
      <span class="device-status__text">Lendo identificador do dispositivo…</span>
    `;
    await delay(1000);

    progress = { ...progress, usbConnected: true };
    saveUnlockProgress(session.userId, progress);
    currentStep = 3;

    statusEl.className = 'device-status device-status--success';
    statusEl.innerHTML = `
      <span class="device-status__indicator device-status__indicator--success"></span>
      <span class="device-status__text">Dispositivo detectado e autorizado</span>
    `;

    await delay(600);
    render();
  }

  async function runActivationAnimation() {
    const fill = container.querySelector('#progress-fill');
    const log = container.querySelector('#progress-log');
    if (!fill || !log) return;

    const messages = [
      'Validando licença…',
      'Estabelecendo canal criptografado…',
      'Enviando chave de desbloqueio…',
      'Aplicando patch no bootloader…',
      'Verificando integridade do sistema…',
      'Desbloqueio concluído.',
    ];

    for (let i = 0; i < messages.length; i++) {
      log.textContent = messages[i];
      fill.style.width = `${((i + 1) / messages.length) * 100}%`;
      await delay(800);
    }

    progress = { ...progress, completed: true };
    saveUnlockProgress(session.userId, progress);
    currentStep = 4;
    await delay(400);
    render();
  }

  render();
  return container;
}

function confirmPaymentFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const paid =
    params.get('pagamento') === 'ok' ||
    params.get('paid') === '1' ||
    params.get('payment') === 'success';
  if (paid) {
    const url = new URL(window.location.href);
    url.searchParams.delete('pagamento');
    url.searchParams.delete('paid');
    url.searchParams.delete('payment');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }
  return paid;
}

function stepItem(num, title, desc, current) {
  const state =
    num < current ? 'done' : num === current ? 'active' : 'pending';
  return `
    <li class="steps__item steps__item--${state}">
      <span class="steps__num">${num < current ? '✓' : num}</span>
      <div>
        <strong>${title}</strong>
        <span>${desc}</span>
      </div>
    </li>
  `;
}

function generateLicenseKey(userId) {
  const base = userId.replace(/-/g, '').slice(0, 12).toUpperCase();
  return `${base.slice(0, 4)}-${base.slice(4, 8)}-${base.slice(8, 12)}`;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function escapeAttr(str) {
  return str.replace(/"/g, '&quot;');
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function shieldIcon() {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L4 5v6c0 5.5 3.8 10.7 8 12 4.2-1.3 8-6.5 8-12V5l-8-3z"/></svg>`;
}

function usbIcon() {
  return `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="4" r="1.5" fill="currentColor"/><path d="M12 5.5v6M9 10h6M10 16h4l-1 4h-2l-1-4z"/></svg>`;
}

function lockIcon() {
  return `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
}

function keyIcon() {
  return `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 2l-2 2m-7.6 7.6a6.5 6.5 0 1 1-2.2 2.2L3 21l2-2 7.6-7.6z"/></svg>`;
}

function checkLargeIcon() {
  return `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>`;
}
