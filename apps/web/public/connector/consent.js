const form = document.querySelector('#connector-decision');
const status = document.querySelector('#connector-status');
const googleButton = document.querySelector('#connector-google');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = new URLSearchParams(new FormData(form, event.submitter));
  const buttons = form.querySelectorAll('button');
  buttons.forEach((button) => {
    button.disabled = true;
  });
  status.textContent = 'Returning to your AI app…';
  try {
    const response = await fetch(window.location.href, {
      method: 'POST',
      body,
      headers: { Accept: 'application/json' },
    });
    const result = await response.json();
    if (response.ok) {
      window.location.replace(result.redirect);
      return;
    }
    if (result.expired) {
      const retry = document.createElement('a');
      retry.href = window.location.href;
      retry.textContent = 'Refresh the connection request';
      status.replaceChildren('The connection request expired. ', retry);
      return;
    }
    throw new Error();
  } catch {
    status.textContent = 'Could not finish the connection. Please try again.';
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
});

if (googleButton) {
  startGoogle().catch(() => {
    googleButton.textContent = 'Google sign-in could not load.';
  });
}

async function startGoogle() {
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  const challenge = await fetch('/api/auth/google/challenge', { method: 'POST' });
  if (!challenge.ok) throw new Error();
  const { clientId, nonce } = await challenge.json();
  window.google.accounts.id.initialize({
    client_id: clientId,
    nonce,
    callback: async ({ credential }) => {
      form.inert = true;
      status.textContent = 'Signing in…';
      try {
        const response = await fetch('/api/auth/google', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
          body: JSON.stringify({ credential, nonce }),
        });
        if (!response.ok) throw new Error((await response.json()).error);
        window.location.replace(window.location.href);
      } catch (error) {
        status.textContent = error.message || 'Could not sign in. Please try again.';
        form.inert = false;
      }
    },
  });
  googleButton.textContent = '';
  window.google.accounts.id.renderButton(googleButton, {
    theme: 'outline',
    size: 'large',
    text: 'signin_with',
    shape: 'pill',
    width: Math.min(240, googleButton.clientWidth),
  });
}
