// One job: flip a data-theme attribute on <html> between "dark"
// and "light", and remember the choice. CSS does the rest — look
// at style.css for `:root[data-theme="light"]` to see how it reacts.

const root = document.documentElement;
const toggleButton = document.getElementById('theme-toggle');
const icon = toggleButton.querySelector('.theme-icon');

function applyTheme(theme) {
  root.setAttribute('data-theme', theme);
  icon.textContent = theme === 'light' ? '☀️' : '🌙';
  localStorage.setItem('theme', theme);
}

// On load: use whatever was saved last time, defaulting to dark.
applyTheme(localStorage.getItem('theme') || 'dark');

toggleButton.addEventListener('click', () => {
  const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  applyTheme(next);
});

// The private overview is reached directly by the browser. Don't
// initiate a local-network request until the user chooses to load it,
// unless the browser already reports that permission as granted.
const shareToggle = document.getElementById('share-toggle');
const shareFrame = document.getElementById('share-frame');

if (shareToggle && shareFrame) {
  function showShare() {
    shareFrame.hidden = false;
    shareFrame.src = shareFrame.dataset.src;
    shareToggle.textContent = 'Hide live overview';
    shareToggle.setAttribute('aria-expanded', 'true');
  }

  function hideShare() {
    shareFrame.hidden = true;
    shareFrame.removeAttribute('src');
    shareToggle.textContent = 'Show live overview';
    shareToggle.setAttribute('aria-expanded', 'false');
  }

  shareToggle.addEventListener('click', () => {
    if (shareFrame.hidden) showShare();
    else hideShare();
  });

  if (navigator.permissions?.query) {
    navigator.permissions.query({ name: 'local-network' })
      .then(permission => {
        if (permission.state === 'granted' && shareFrame.hidden) showShare();
      })
      .catch(() => {
        // Older browsers don't recognize this permission. The button
        // still works through the browser's ordinary navigation flow.
      });
  }
}


// Public link checks are intentionally on demand, credential-free and
// browser-local. An opaque response confirms only an HTTP response, not
// application health; network errors can also be browser security blocks.
const searchInput = document.getElementById('service-search');
const serviceCards = Array.from(document.querySelectorAll('[data-service-card]'));
const serviceGroups = Array.from(document.querySelectorAll('.service-group'));
const checkLinks = document.getElementById('check-links');
const statusSummary = document.getElementById('status-summary');

if (searchInput) {
  searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim().toLowerCase();
    serviceCards.forEach(card => {
      card.hidden = !card.dataset.keywords.toLowerCase().includes(query);
    });
    serviceGroups.forEach(group => {
      group.hidden = !group.querySelector('[data-service-card]:not([hidden])');
    });
  });
}

function setServiceStatus(card, state, text) {
  const badge = card.querySelector('.service-status');
  badge.dataset.state = state;
  badge.querySelector('.status-text').textContent = text;
}

async function probeService(url, mode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(url, {
      method: 'GET',
      mode,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'manual',
      referrerPolicy: 'no-referrer',
      signal: controller.signal
    });
    // Health checks inspect headers only, not document contents.
    if (response.body) await response.body.cancel().catch(() => {});
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function checkService(card) {
  const url = card.dataset.healthUrl;
  setServiceStatus(card, 'checking', 'Checking…');
  try {
    const response = await probeService(url, 'cors');
    if (response.type === 'opaqueredirect') setServiceStatus(card, 'uncertain', 'Redirect · unverified');
    else if (response.ok) setServiceStatus(card, 'ok', 'Responding');
    else if ([401, 403].includes(response.status)) setServiceStatus(card, 'protected', 'Protected');
    else setServiceStatus(card, 'error', 'HTTP ' + response.status);
  } catch {
    try {
      await probeService(url, 'no-cors');
      setServiceStatus(card, 'uncertain', 'Response · unverified');
    } catch {
      setServiceStatus(card, 'uncertain', 'Unable to verify');
    }
  }
}

if (checkLinks && statusSummary) {
  checkLinks.addEventListener('click', async () => {
    const links = serviceCards.filter(card => card.dataset.healthUrl);
    let remaining = links.slice();
    let completed = 0;
    checkLinks.disabled = true;
    statusSummary.textContent = 'Checking ' + links.length + ' public links…';
    try {
      await Promise.all(Array.from({length: Math.min(4, links.length)}, async () => {
        while (remaining.length) {
          const card = remaining.shift();
          await checkService(card);
          completed++;
          statusSummary.textContent = 'Checked ' + completed + ' of ' + links.length + ' links…';
        }
      }));
    } finally {
      checkLinks.disabled = false;
      const verified = links.filter(card => ['ok', 'protected', 'error'].includes(card.querySelector('.service-status').dataset.state)).length;
      const time = new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
      statusSummary.textContent = 'Last checked ' + time + ' · ' + verified + ' of ' + links.length + ' HTTP statuses verified. ' +
        (verified === 0 ? 'This browser could not verify link health; these services are not necessarily offline.' : 'Unverified results may be blocked by browser or authentication rules.');
    }
  });
}
