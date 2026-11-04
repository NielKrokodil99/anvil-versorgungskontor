const messages = {
  de: {
    check: 'Nach Updates suchen', current: 'Diese Version ist aktuell.', offline: 'Update-Prüfung nicht möglich. Bitte später erneut versuchen.',
    title: 'Update verfügbar', detail: version => `Version ${version} ist bereit. Lade die Seite neu, um sie zu verwenden.`,
    save: 'Speichere offene Änderungen zuerst. Gespeicherte Baupläne, Sprache und Anmeldung bleiben erhalten.',
    reload: 'Jetzt neu laden', later: 'Später', dirty: 'Dieses Formular enthält möglicherweise ungespeicherte Änderungen. Trotzdem neu laden?',
  },
  en: {
    check: 'Check for updates', current: 'This version is up to date.', offline: 'Unable to check for updates. Please try again later.',
    title: 'Update available', detail: version => `Version ${version} is ready. Reload the page to use it.`,
    save: 'Save any changes first. Saved plans, language and sign-in will be kept.',
    reload: 'Reload now', later: 'Later', dirty: 'This form may contain unsaved changes. Reload anyway?',
  },
};

export function validRelease(value) {
  return value && typeof value.version === 'string' && /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(value.version) && value.version.length < 80 && /^[a-f0-9]{20}$/.test(value.buildId);
}

export function hasUnsavedInput(root = document) {
  return [...root.querySelectorAll('form input, form textarea, form select')].some(field => {
    if (field.disabled || ['hidden', 'submit', 'button', 'reset'].includes(field.type)) return false;
    if (['checkbox', 'radio'].includes(field.type)) return field.checked !== field.defaultChecked;
    if (field.tagName === 'SELECT') return [...field.options].some(option => option.selected !== option.defaultSelected && (option.defaultSelected || field.selectedIndex !== 0));
    return field.value !== field.defaultValue;
  });
}

export function installUpdateNotice(current) {
  const button = document.querySelector('#app-version');
  if (!button || !validRelease(current)) return;
  const panel = document.createElement('section');
  panel.id = 'update-notice'; panel.className = 'update-notice'; panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'update-title');
  panel.innerHTML = '<div role="status"><h2 id="update-title"></h2><p id="update-detail"></p></div><p id="update-save"></p><div class="update-actions"><button type="button" class="primary" id="update-reload"></button><button type="button" id="update-later"></button></div>';
  document.body.append(panel);
  const status = document.createElement('span');
  status.className = 'update-check-status'; status.setAttribute('role', 'status');
  const control = document.createElement('div');
  control.className = 'version-control';
  button.before(control); control.append(button, status);
  let available, dismissed, busy = false, lastCheck = 0, feedback;
  const words = () => messages[document.documentElement.lang === 'en' ? 'en' : 'de'];
  function render() {
    const copy = words();
    button.textContent = `v${current.version}`;
    button.title = `${copy.check} · ${current.buildId}`;
    button.setAttribute('aria-label', `v${current.version} · ${copy.check}`);
    status.textContent = feedback ? copy[feedback] : '';
    panel.querySelector('#update-title').textContent = copy.title;
    panel.querySelector('#update-detail').textContent = available ? copy.detail(available.version) : '';
    panel.querySelector('#update-save').textContent = copy.save;
    panel.querySelector('#update-reload').textContent = copy.reload;
    panel.querySelector('#update-later').textContent = copy.later;
  }
  async function check(manual = false) {
    if (busy || (!manual && document.hidden)) return;
    busy = true; lastCheck = Date.now(); button.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch('/api/version', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw Error('Version unavailable');
      const next = await response.json();
      if (!validRelease(next)) throw Error('Invalid version');
      available = next.buildId !== current.buildId ? next : undefined;
      feedback = manual && !available ? 'current' : undefined;
      panel.hidden = !available || (!manual && dismissed === next.buildId);
    } catch {
      if (manual) feedback = 'offline';
    } finally { busy = false; button.removeAttribute('aria-busy'); render(); }
  }
  button.addEventListener('click', () => check(true));
  panel.querySelector('#update-later').addEventListener('click', () => {
    dismissed = available?.buildId; panel.hidden = true; button.focus();
  });
  panel.querySelector('#update-reload').addEventListener('click', () => {
    if (!available || (hasUnsavedInput() && !window.confirm(words().dirty))) return;
    const url = new URL(location.href);
    url.searchParams.set('_kontor_update', available.buildId);
    location.replace(url.href);
  });
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastCheck >= 60000) void check();
  });
  setInterval(() => { void check(); }, 300000);
  render(); void check();
}
