import { App } from '@modelcontextprotocol/ext-apps';

export const app = new App({ name: 'Open Academy', version: '1.0.0' });

export const ready = app.connect();
