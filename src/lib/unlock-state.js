const UNLOCK_KEY = 'serverkey_unlock_progress';

const DEFAULT_PROGRESS = {
  selectedService: null,
  paymentConfirmed: false,
  usbConnected: false,
  accountEmail: '',
  accountVerified: false,
  completed: false,
};

export function getUnlockProgress(userId) {
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    const all = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_PROGRESS, ...(all[userId] || {}) };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveUnlockProgress(userId, progress) {
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[userId] = { ...getUnlockProgress(userId), ...progress };
    localStorage.setItem(UNLOCK_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export function isProcessComplete(progress, service) {
  if (service.requiresUsb) return progress.usbConnected;
  return progress.accountVerified;
}
