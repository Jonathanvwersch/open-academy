import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button.js';

export function PaperAiPrompt({
  paperId,
  title,
  sourceUrl,
  page,
  selection,
}: {
  paperId: string;
  title: string;
  sourceUrl: string;
  page: number;
  selection: { page: number; text: string } | null;
}) {
  const sourcePage = selection?.page ?? page;
  const prompt = [
    `Use Open Academy’s read_paper_page tool to read PDF page ${sourcePage} of ${title}.`,
    `Paper ID: ${paperId}\nOriginal source: ${sourceUrl}`,
    selection
      ? `Help me understand this passage.\n\n> ${selection.text}`
      : 'Help me understand this page.',
  ].join('\n\n');

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success('Prompt copied. Paste it into your connected AI chat.');
    } catch {
      toast.error('Could not copy the prompt.');
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copyPrompt}>
      <Copy aria-hidden="true" className="size-4" />
      Copy AI prompt
    </Button>
  );
}
