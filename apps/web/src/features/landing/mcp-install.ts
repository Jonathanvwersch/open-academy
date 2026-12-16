export const hostedStudyUrl = 'https://app.openacademy.dev/api/mcp/study';
const serverName = 'open-academy';

export function cursorInstallUrl(serverUrl: string) {
  const config = btoa(JSON.stringify({ url: serverUrl }));
  return `https://cursor.com/install-mcp?name=${serverName}&config=${encodeURIComponent(config)}`;
}

export function vscodeInstallUrl(serverUrl: string) {
  const config = encodeURIComponent(JSON.stringify({ type: 'http', url: serverUrl }));
  return `https://vscode.dev/redirect/mcp/install?name=${serverName}&config=${config}`;
}
