// This module must run before shell starts the SDK transport.
// Some hosts send false instead of omitting serverTools. Normalize only the
// parent handshake before the SDK validates capabilities and dispatches results.
function normalizeCapabilities(event: MessageEvent) {
  if (event.source !== window.parent || event.data?.jsonrpc !== '2.0') return;
  const capabilities = event.data.result?.hostCapabilities;
  if (!capabilities) return;
  if (capabilities.serverTools === false) delete capabilities.serverTools;
  window.removeEventListener('message', normalizeCapabilities);
}
window.addEventListener('message', normalizeCapabilities);
