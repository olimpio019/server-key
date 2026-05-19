import { CHECKOUT_URL, UNLOCK_PRICE } from '../config.js';

export const SERVICES = {
  'os-unlock': {
    id: 'os-unlock',
    name: 'Desbloqueio de SO',
    shortName: 'Sistema operacional',
    description: 'Desbloqueio do sistema operacional via conexão USB com o dispositivo.',
    features: [
      'Chave de ativação única',
      'Processo guiado via USB',
      'Suporte técnico ao desbloqueio',
    ],
    checkoutUrl: CHECKOUT_URL,
    price: UNLOCK_PRICE,
    icon: 'os',
    step3Title: 'Conexão USB',
    step3Desc: 'Conecte o dispositivo ao computador',
    requiresUsb: true,
  },
  'google-recovery': {
    id: 'google-recovery',
    name: 'Recuperação Conta Google',
    shortName: 'Google',
    description: 'Recuperação segura de acesso à sua conta Google (Gmail, Drive, YouTube).',
    features: [
      'Verificação de identidade',
      'Restauração de acesso à conta',
      'Proteção contra bloqueios futuros',
    ],
    checkoutUrl: CHECKOUT_URL,
    price: UNLOCK_PRICE,
    icon: 'google',
    step3Title: 'Verificação da conta',
    step3Desc: 'Confirme o e-mail da conta Google',
    requiresUsb: false,
    accountLabel: 'E-mail da conta Google',
    accountPlaceholder: 'seuemail@gmail.com',
  },
  'microsoft-recovery': {
    id: 'microsoft-recovery',
    name: 'Recuperação Conta Microsoft',
    shortName: 'Microsoft',
    description: 'Recuperação de acesso à conta Microsoft (Outlook, OneDrive, Xbox, Office).',
    features: [
      'Validação de credenciais Microsoft',
      'Restauração de login e senha',
      'Suporte a contas pessoais e corporativas',
    ],
    checkoutUrl: CHECKOUT_URL,
    price: UNLOCK_PRICE,
    icon: 'microsoft',
    step3Title: 'Verificação da conta',
    step3Desc: 'Confirme o e-mail da conta Microsoft',
    requiresUsb: false,
    accountLabel: 'E-mail da conta Microsoft',
    accountPlaceholder: 'seuemail@outlook.com',
  },
};

export function getService(id) {
  return SERVICES[id] || SERVICES['os-unlock'];
}
