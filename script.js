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
