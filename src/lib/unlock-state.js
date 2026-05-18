const UNLOCK_KEY = 'serverkey_unlock_progress';

export function getUnlockProgress(userId) {
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    const all = raw ? JSON.parse(raw) : {};
    return all[userId] || { usbConnected: false, paymentConfirmed: false, completed: false };
  } catch {
    return { usbConnected: false, paymentConfirmed: false, completed: false };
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
