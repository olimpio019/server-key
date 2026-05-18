import { getSession } from './lib/auth.js';
import { renderAuth } from './views/auth.js';
import { renderUnlock } from './views/unlock.js';

const app = document.getElementById('app');

function mount(view) {
  app.replaceChildren(view);
}

function init() {
  const session = getSession();

  if (session) {
    const unlockView = renderUnlock();
    if (unlockView) {
      mount(unlockView);
      return;
    }
  }

  const authView = renderAuth(() => {
    const unlockView = renderUnlock();
    mount(unlockView);
  });
  mount(authView);
}

init();
