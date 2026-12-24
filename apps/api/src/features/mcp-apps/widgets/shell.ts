import { App, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps';

export const app = new App({ name: 'Open Academy', version: '1.0.0' });

function applyTheme() {
  const context = app.getHostContext();
  if (context?.theme) document.documentElement.dataset.theme = context.theme;
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables);
}

app.onhostcontextchanged = applyTheme;
export const ready = app.connect().then(applyTheme);
