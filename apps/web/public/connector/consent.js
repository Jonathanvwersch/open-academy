const form = document.querySelector('#connector-decision');
const status = document.querySelector('#connector-status');
const googleButton = document.querySelector('#connector-google');
const approvalPanel = document.querySelector('#connector-approval');
const connectedPanel = document.querySelector('#connector-connected');
const connectedReturn = document.querySelector('#connected-return');
const connectedCopyStatus = document.querySelector('#connected-copy-status');

const art = document.querySelector('#connector-art');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (art)
  loadDoorArt().catch(() => {
    // The static illustration stays visible when the animated version cannot load.
  });

async function loadDoorArt() {
  const response = await fetch(art.querySelector('img').src);
  if (!response.ok) return;
  const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  if (doc.documentElement.localName === 'svg') art.replaceChildren(doc.documentElement);
}

function setDoor(state) {
  if (art) art.dataset.door = state;
}

async function animateDoor(state, duration) {
  const canAnimate = art?.firstElementChild?.localName === 'svg' && !reducedMotion.matches;
  setDoor(canAnimate ? state : state === 'entered' ? 'closed' : state);
  if (canAnimate) await new Promise((resolve) => window.setTimeout(resolve, duration));
}

async function showFailure(message) {
  await animateDoor('closed', 300);
  status.textContent = message;
}

function keepsConnectedPage(redirect) {
  try {
    const protocol = new URL(redirect).protocol;
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = new URLSearchParams(new FormData(form, event.submitter));
  const buttons = form.querySelectorAll('button');
  buttons.forEach((button) => {
    button.disabled = true;
  });
  const approved = body.get('decision') === 'allow';
  if (approved) setDoor('open');
  if (googleButton) googleButton.inert = true;
  status.textContent = approved ? 'Connecting…' : 'Returning to your AI app…';
  try {
    const response = await fetch(window.location.href, {
      method: 'POST',
      body,
      headers: { Accept: 'application/json' },
    });
    const result = await response.json();
    if (response.ok) {
      if (approved) {
        if (connectedReturn && result.redirect) connectedReturn.href = result.redirect;
        if (approvalPanel && connectedPanel) {
          approvalPanel.hidden = true;
          connectedPanel.hidden = false;
          connectedPanel.querySelector('.copy-featured-prompt')?.focus();
        } else {
          status.textContent = 'Returning to your AI app…';
        }
        const entering = animateDoor('entered', 1000);
        if (connectedPanel && /^cursor:\/\//i.test(result.redirect)) {
          await new Promise((resolve) => window.setTimeout(resolve, 6000));
        }
        await entering;
      }
      if (
        approved &&
        connectedPanel &&
        typeof result.redirect === 'string' &&
        keepsConnectedPage(result.redirect)
      ) {
        return;
      }
      window.location.replace(result.redirect);
      return;
    }
    if (result.expired) {
      await animateDoor('closed', 300);
      const retry = document.createElement('a');
      retry.href = window.location.href;
      retry.textContent = 'Refresh the connection request';
      status.replaceChildren('The connection request expired. ', retry);
      return;
    }
    throw new Error();
  } catch {
    await showFailure('Could not finish the connection. Please try again.');
    if (googleButton) googleButton.inert = false;
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
});

for (const button of document.querySelectorAll('.copy-prompt, .copy-featured-prompt')) {
  button.addEventListener('click', async () => {
    const targetId = button.dataset.copyTarget;
    const source = targetId ? document.getElementById(targetId) : button.previousElementSibling;
    const prompt = source?.textContent?.trim() ?? '';
    if (!prompt) return;
    const previous = button.textContent;
    try {
      await navigator.clipboard.writeText(prompt);
      button.textContent = 'Copied';
      if (targetId && connectedCopyStatus) {
        connectedCopyStatus.textContent = 'Copied to clipboard.';
      }
      window.setTimeout(() => {
        button.textContent = previous;
      }, 2000);
    } catch {
      if (source && window.getSelection) {
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      button.textContent = 'Select the prompt';
    }
  });
}

if (googleButton) {
  startGoogle().catch(async () => {
    await animateDoor('closed', 300);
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
      setDoor('open');
      form.inert = true;
      googleButton.inert = true;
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
        await showFailure(error.message || 'Could not sign in. Please try again.');
        form.inert = false;
        googleButton.inert = false;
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
    click_listener: () => {
      setDoor('open');
      status.textContent = '';
    },
  });
}
