import { App } from '@modelcontextprotocol/ext-apps';

export const app = new App({ name: 'Open Academy', version: '1.0.0' });

function applyTheme() {
  const theme = app.getHostContext()?.theme;
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
}

app.onhostcontextchanged = applyTheme;
export const ready = app.connect().then(applyTheme);
