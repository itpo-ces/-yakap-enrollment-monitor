export function registerUpdates(notices) {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('./sw.js').then(registration => {
    if (registration.waiting) showUpdatePrompt(registration.waiting, notices);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdatePrompt(worker, notices);
        }
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
  }).catch(() => {
    notices.insertAdjacentHTML('beforeend',
      '<div class="notice subtle"><strong>Offline updates unavailable.</strong>' +
      '<span>The app still works, but this browser could not enable automatic updates.</span></div>');
  });
}

function showUpdatePrompt(worker, notices) {
  if (document.querySelector('#apply-update')) return;
  notices.insertAdjacentHTML('beforeend',
    `<div class="notice"><strong>Update available.</strong>
    <span>Reload when you are not importing or editing a dialog.</span>
    <button class="button compact" id="apply-update">Update now</button></div>`);
  document.querySelector('#apply-update').addEventListener('click', () => {
    const blocked = document.querySelector('dialog[open], #cancel-process:not([hidden])');
    if (blocked) {
      document.querySelector('#announcer').textContent =
        'Finish the active import or dialog before applying the update.';
      return;
    }
    worker.postMessage({ type: 'SKIP_WAITING' });
  });
}
