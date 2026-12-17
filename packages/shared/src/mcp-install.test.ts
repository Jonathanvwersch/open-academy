import { cursorInstallUrl, vscodeInstallUrl } from '@academy/shared/mcp-install';
import { describe, expect, it } from 'vitest';

describe('mcp install links', () => {
  it('encodes the study server for Cursor and VS Code', () => {
    const studyUrl = 'https://academy.example/api/mcp/study';
    const cursor = new URL(cursorInstallUrl(studyUrl));
    const vscode = new URL(vscodeInstallUrl(studyUrl));
    expect(cursor.origin + cursor.pathname).toBe('https://cursor.com/install-mcp');
    expect(cursor.searchParams.get('name')).toBe('open-academy');
    expect(JSON.parse(atob(cursor.searchParams.get('config') ?? ''))).toEqual({ url: studyUrl });
    expect(vscode.origin + vscode.pathname).toBe('https://vscode.dev/redirect/mcp/install');
    expect(vscode.searchParams.get('name')).toBe('open-academy');
    expect(JSON.parse(vscode.searchParams.get('config') ?? '')).toEqual({
      type: 'http',
      url: studyUrl,
    });
  });
});
