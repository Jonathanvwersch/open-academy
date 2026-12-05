import { useState } from 'react';
import { Button } from './ui/button.js';

export function CopyTextButton({ label, getText }: { label: string; getText: () => string }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(getText());
      setMessage('Copied');
    } catch {
      setMessage('Select the text and copy it manually.');
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={copy}>
        {label}
      </Button>
      <span role="status" className="text-sm text-muted-foreground">
        {message}
      </span>
    </div>
  );
}
