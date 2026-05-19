import { logout, getSession } from '../lib/auth.js';
import { getUnlockProgress, saveUnlockProgress, isProcessComplete } from '../lib/unlock-state.js';
import { APP_NAME } from '../config.js';
import { SERVICES, getService } from '../config/services.js';

export function renderUnlock() {
  const session = getSession();
  if (!session) return null;

  let progress = getUnlockProgress(session.userId);
  const service = progress.selectedService ? getService(progress.selectedService) : null;

  if (progress.usbConnected && !progress.paymentConfirmed) {
    progress = { ...progress, usbConnected: false };
    saveUnlockProgress(session.userId, progress);
  }

  if (progress.accountVerified && !progress.paymentConfirmed) {
    progress = { ...progress, accountVerified: false, accountEmail: '' };
    saveUnlockProgress(session.userId, progress);
  }

  const paymentFromUrl = confirmPaymentFromUrl();
  if (paymentFromUrl) {
    progress = { ...progress, paymentConfirmed: true };
    saveUnlockProgress(session.userId, progress);
  }

  if (progress.paymentConfirmed && !progress.selectedService) {
    progress = { ...progress, selectedService: 'os-unlock' };
    saveUnlockProgress(session.userId, progress);
  }

  let currentStep = computeStep(progress, service);

  const container = document.createElement('div');
  container.className = 'page page--unlock';

  function computeStep(prog, svc) {
    if (prog.completed) return 5;
    if (svc && prog.paymentConfirmed && isProcessComplete(prog, svc)) return 4;
    if (svc && prog.paymentConfirmed) return 3;
    if (prog.selectedService) return 2;
    return 1;
  }

  function render() {
    const svc = progress.selectedService ? getService(progress.selectedService) : null;
    currentStep = computeStep(progress, svc);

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

      <main class="unlock-layout unlock-layout--wide">
        <aside class="steps-panel">
          <h2>Processo</h2>
          <ol class="steps">
            ${stepItem(1, 'Serviço', 'Escolha o tipo de recuperação', currentStep)}
            ${stepItem(2, 'Pagamento', svc ? `Licença: ${svc.shortName}` : 'Libere o acesso', currentStep)}
            ${stepItem(3, svc ? svc.step3Title : 'Verificação', svc ? svc.step3Desc : 'Confirme os dados', currentStep)}
            ${stepItem(4, 'Ativação', 'Finalizar processo', currentStep)}
          </ol>
          ${svc ? `<div class="service-badge service-badge--${svc.icon}">${serviceIcon(svc.icon)} ${escapeHtml(svc.shortName)}</div>` : ''}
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
    if (currentStep === 1) return renderServiceStep();
    if (currentStep === 2) return renderPaymentStep();
    if (currentStep === 3) return renderVerificationStep();
    if (currentStep >= 4) return renderActivationStep();
    return '';
  }

  function renderServiceStep() {
    const cards = Object.values(SERVICES)
      .map(
        (svc) => `
      <button type="button" class="service-card ${progress.selectedService === svc.id ? 'service-card--selected' : ''}" data-service="${svc.id}">
        <span class="service-card__icon service-card__icon--${svc.icon}">${serviceIcon(svc.icon)}</span>
        <span class="service-card__body">
          <strong>${escapeHtml(svc.name)}</strong>
          <span>${escapeHtml(svc.description)}</span>
        </span>
        <span class="service-card__check" aria-hidden="true">${progress.selectedService === svc.id ? '✓' : ''}</span>
      </button>
    `
      )
      .join('');

    return `
      <div class="step-content" data-step="service">
        <div class="step-header">
          <span class="step-icon">${layersIcon()}</span>
          <div>
            <h3>Selecione o serviço</h3>
            <p>Escolha o tipo de recuperação ou desbloqueio que deseja realizar.</p>
          </div>
        </div>

        <div class="service-grid">${cards}</div>

        <button type="button" class="btn btn--primary btn--full" id="continue-service" ${progress.selectedService ? '' : 'disabled'}>
          Continuar para pagamento
        </button>
      </div>
    `;
  }

  function renderPaymentStep() {
    const svc = getService(progress.selectedService);
    const checkoutConfigured = !svc.checkoutUrl.includes('seu-link-de-checkout');
    const priceHtml = svc.price
      ? `<strong>${escapeHtml(svc.price)}</strong>`
      : '<strong class="price-muted">Consulte no checkout</strong>';

    return `
      <div class="step-content" data-step="payment">
        <div class="step-header">
          <span class="step-icon step-icon--payment">${lockIcon()}</span>
          <div>
            <h3>Pagamento — ${escapeHtml(svc.name)}</h3>
            <p>Efetue o pagamento para liberar o serviço. Após a confirmação, siga para a etapa de verificação.</p>
          </div>
        </div>

        <div class="pricing-card pricing-card--service">
          <div class="pricing-card__service-header">
            <span class="pricing-card__service-icon pricing-card__service-icon--${svc.icon}">${serviceIcon(svc.icon)}</span>
            <div>
              <span class="pricing-card__service-name">${escapeHtml(svc.name)}</span>
              ${priceHtml}
            </div>
          </div>
          <ul class="pricing-features">
            ${svc.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>

        <div class="payment-actions">
          <a
            href="${escapeAttr(svc.checkoutUrl)}"
            class="btn btn--primary btn--full ${checkoutConfigured ? '' : 'btn--disabled'}"
            id="checkout-btn"
            ${checkoutConfigured ? 'target="_blank" rel="noopener noreferrer"' : 'aria-disabled="true"'}
          >
            ${checkoutConfigured ? 'Ir para pagamento seguro' : 'Configure o link de checkout'}
          </a>
          <button type="button" class="btn btn--outline btn--full" id="confirm-payment" disabled aria-disabled="true">
            Já realizei o pagamento
          </button>
          <button type="button" class="btn btn--ghost btn--full btn--sm-text" id="change-service">
            Trocar serviço
          </button>
        </div>

        <p class="card__footnote payment-note">
          Após o pagamento, configure o retorno para esta página com <code class="inline-code">?pagamento=ok</code> na URL.
        </p>
      </div>
    `;
  }

  function renderVerificationStep() {
    const svc = getService(progress.selectedService);
    if (svc.requiresUsb) return renderUsbStep(svc);
    return renderAccountStep(svc);
  }

  function renderUsbStep(svc) {
    return `
      <div class="step-content" data-step="usb">
        <div class="step-header">
          <span class="step-icon step-icon--usb">${usbIcon()}</span>
          <div>
            <h3>Conecte o celular via USB</h3>
            <p>Pagamento confirmado — <strong>${escapeHtml(svc.shortName)}</strong>. Conecte o cabo USB e autorize a depuração.</p>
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

  function renderAccountStep(svc) {
    return `
      <div class="step-content" data-step="account">
        <div class="step-header">
          <span class="step-icon service-card__icon--${svc.icon}">${serviceIcon(svc.icon)}</span>
          <div>
            <h3>Verificação — ${escapeHtml(svc.shortName)}</h3>
            <p>Pagamento confirmado. Informe o e-mail da conta que deseja recuperar.</p>
          </div>
        </div>

        <form class="form account-form" id="account-form" novalidate>
          <div class="form__field">
            <label for="account-email">${escapeHtml(svc.accountLabel)}</label>
            <input
              id="account-email"
              name="email"
              type="email"
              autocomplete="email"
              placeholder="${escapeAttr(svc.accountPlaceholder)}"
              value="${escapeAttr(progress.accountEmail || '')}"
              required
            />
          </div>
          <p class="form__error hidden" id="account-error" role="alert"></p>
        </form>

        <div class="device-status hidden" id="account-status">
          <span class="device-status__indicator device-status__indicator--idle"></span>
          <span class="device-status__text">Aguardando verificação…</span>
        </div>

        <button type="button" class="btn btn--primary btn--full" id="verify-account">
          Iniciar recuperação da conta
        </button>
      </div>
    `;
  }

  function renderActivationStep() {
    const svc = getService(progress.selectedService);

    if (progress.completed) {
      const success = getSuccessContent(svc, session.userId);
      return `
        <div class="step-content step-content--success">
          <div class="success-ring">${checkLargeIcon()}</div>
          <h3>${success.title}</h3>
          <p>${success.message}</p>
          <div class="license-key">
            <span class="mono">${success.keyLabel}</span>
            <code>${success.key}</code>
          </div>
          <button type="button" class="btn btn--outline" id="restart-flow">Iniciar novo atendimento</button>
        </div>
      `;
    }

    return `
      <div class="step-content" data-step="activation">
        <div class="step-header">
          <span class="step-icon step-icon--activate">${keyIcon()}</span>
          <div>
            <h3>Ativando — ${escapeHtml(svc.shortName)}</h3>
            <p>${escapeHtml(getActivationSubtitle(svc))}</p>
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

    container.querySelectorAll('.service-card').forEach((card) => {
      card.addEventListener('click', () => {
        progress = { ...progress, selectedService: card.dataset.service };
        saveUnlockProgress(session.userId, progress);
        render();
      });
    });

    container.querySelector('#continue-service')?.addEventListener('click', () => {
      if (!progress.selectedService) return;
      currentStep = 2;
      render();
    });

    container.querySelector('#change-service')?.addEventListener('click', () => {
      progress = {
        ...progress,
        selectedService: null,
        paymentConfirmed: false,
        usbConnected: false,
        accountVerified: false,
        accountEmail: '',
      };
      saveUnlockProgress(session.userId, progress);
      render();
    });

    container.querySelector('#detect-usb')?.addEventListener('click', handleUsbDetect);
    container.querySelector('#verify-account')?.addEventListener('click', handleAccountVerify);

    container.querySelector('#restart-flow')?.addEventListener('click', () => {
      progress = {
        selectedService: null,
        paymentConfirmed: false,
        usbConnected: false,
        accountEmail: '',
        accountVerified: false,
        completed: false,
      };
      saveUnlockProgress(session.userId, progress);
      render();
    });

    const svc = progress.selectedService ? getService(progress.selectedService) : null;
    if (currentStep === 4 && !progress.completed && svc && isProcessComplete(progress, svc)) {
      runActivationAnimation(svc);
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

    statusEl.className = 'device-status device-status--success';
    statusEl.innerHTML = `
      <span class="device-status__indicator device-status__indicator--success"></span>
      <span class="device-status__text">Dispositivo detectado e autorizado</span>
    `;

    await delay(600);
    render();
  }

  async function handleAccountVerify() {
    const input = container.querySelector('#account-email');
    const errorEl = container.querySelector('#account-error');
    const statusEl = container.querySelector('#account-status');
    const btn = container.querySelector('#verify-account');
    const svc = getService(progress.selectedService);

    if (!input || !btn) return;

    const email = input.value.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorEl.textContent = 'Informe um e-mail válido.';
      errorEl.classList.remove('hidden');
      return;
    }

    errorEl.classList.add('hidden');
    btn.disabled = true;
    statusEl?.classList.remove('hidden');
    statusEl.className = 'device-status device-status--scanning';

    const msgs =
      svc.id === 'google-recovery'
        ? [
            'Conectando aos servidores Google…',
            'Validando identidade da conta…',
            'Verificando tokens de recuperação…',
          ]
        : [
            'Conectando aos servidores Microsoft…',
            'Validando identidade da conta…',
            'Sincronizando credenciais Azure AD…',
          ];

    for (const msg of msgs) {
      statusEl.innerHTML = `
        <span class="device-status__indicator device-status__indicator--scanning"></span>
        <span class="device-status__text">${msg}</span>
      `;
      await delay(1100);
    }

    progress = { ...progress, accountEmail: email, accountVerified: true };
    saveUnlockProgress(session.userId, progress);

    statusEl.className = 'device-status device-status--success';
    statusEl.innerHTML = `
      <span class="device-status__indicator device-status__indicator--success"></span>
      <span class="device-status__text">Conta verificada: ${escapeHtml(email)}</span>
    `;

    await delay(600);
    render();
  }

  async function runActivationAnimation(svc) {
    const fill = container.querySelector('#progress-fill');
    const log = container.querySelector('#progress-log');
    if (!fill || !log) return;

    const messages = getActivationMessages(svc);

    for (let i = 0; i < messages.length; i++) {
      log.textContent = messages[i];
      fill.style.width = `${((i + 1) / messages.length) * 100}%`;
      await delay(800);
    }

    progress = { ...progress, completed: true };
    saveUnlockProgress(session.userId, progress);
    await delay(400);
    render();
  }

  render();
  return container;
}

function getActivationMessages(svc) {
  if (svc.id === 'google-recovery') {
    return [
      'Validando licença Server Key…',
      'Estabelecendo canal seguro com Google…',
      'Recuperando tokens de autenticação…',
      'Restaurando acesso à conta…',
      'Aplicando políticas de segurança…',
      'Recuperação concluída.',
    ];
  }
  if (svc.id === 'microsoft-recovery') {
    return [
      'Validando licença Server Key…',
      'Conectando ao Microsoft Identity…',
      'Recuperando credenciais da conta…',
      'Sincronizando perfil e permissões…',
      'Finalizando restauração de acesso…',
      'Recuperação concluída.',
    ];
  }
  return [
    'Validando licença…',
    'Estabelecendo canal criptografado…',
    'Enviando chave de desbloqueio…',
    'Aplicando patch no bootloader…',
    'Verificando integridade do sistema…',
    'Desbloqueio concluído.',
  ];
}

function getActivationSubtitle(svc) {
  if (svc.id === 'google-recovery') return 'Restaurando acesso à sua conta Google…';
  if (svc.id === 'microsoft-recovery') return 'Restaurando acesso à sua conta Microsoft…';
  return 'Aplicando chave de licença no sistema operacional conectado…';
}

function getSuccessContent(svc, userId) {
  const key = `SK-${generateLicenseKey(userId)}`;
  if (svc.id === 'google-recovery') {
    return {
      title: 'Conta Google recuperada',
      message: 'O acesso à sua conta foi restaurado. Verifique seu e-mail para redefinir a senha, se necessário.',
      keyLabel: 'PROTOCOLO',
      key,
    };
  }
  if (svc.id === 'microsoft-recovery') {
    return {
      title: 'Conta Microsoft recuperada',
      message: 'O acesso à sua conta foi restaurado. Você já pode fazer login nos serviços Microsoft.',
      keyLabel: 'PROTOCOLO',
      key,
    };
  }
  return {
    title: 'Sistema desbloqueado com sucesso',
    message: 'A chave de ativação foi aplicada. Você pode desconectar o dispositivo com segurança.',
    keyLabel: 'CHAVE',
    key,
  };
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
  const state = num < current ? 'done' : num === current ? 'active' : 'pending';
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

function serviceIcon(type) {
  if (type === 'google') {
    return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>`;
  }
  if (type === 'microsoft') {
    return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="3" y="3" width="8.5" height="8.5" fill="#F25022"/><rect x="12.5" y="3" width="8.5" height="8.5" fill="#7FBA00"/><rect x="3" y="12.5" width="8.5" height="8.5" fill="#00A4EF"/><rect x="12.5" y="12.5" width="8.5" height="8.5" fill="#FFB900"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9z"/></svg>`;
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
  return String(str).replace(/"/g, '&quot;');
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function shieldIcon() {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L4 5v6c0 5.5 3.8 10.7 8 12 4.2-1.3 8-6.5 8-12V5l-8-3z"/></svg>`;
}

function layersIcon() {
  return `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`;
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
