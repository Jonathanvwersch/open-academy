const closestDistance = 3;
const maxListedTools = 15;

export function closestToolNames(name: string, tools: readonly string[], limit = 3) {
  const folded = fold(name);
  return tools
    .flatMap((tool) => {
      const score = distance(folded, fold(tool));
      return score <= closestDistance ? [{ tool, score }] : [];
    })
    .sort((left, right) => left.score - right.score || left.tool.localeCompare(right.tool))
    .slice(0, limit)
    .map(({ tool }) => tool);
}

export function toolNotFoundHint(name: string, tools: readonly string[]) {
  const closest = closestToolNames(name, tools);
  if (closest.length) return `Closest matches are ${joinList(closest)}.`;
  if (tools.length) return `Available tools include ${joinList(tools.slice(0, maxListedTools))}.`;
  return '';
}

export function rewriteUnknownToolMessage(text: string, tools: readonly string[]) {
  return text.replace(/Tool ([A-Za-z0-9_:-]+) not found/g, (match, name: string) => {
    if (match.includes('Closest matches') || match.includes('Available tools')) return match;
    const hint = toolNotFoundHint(name, tools);
    return hint ? `${match}. ${hint}` : match;
  });
}

export async function enrichUnknownToolResponse(response: Response, tools: readonly string[]) {
  if (tools.length === 0) return response;
  const type = response.headers.get('content-type') ?? '';
  if (!type.includes('json') && !type.includes('event-stream')) return response;
  const text = await response.clone().text();
  if (!text.includes(' not found')) return response;
  const updated = rewriteUnknownToolMessage(text, tools);
  if (updated === text) return response;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(updated, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function fold(value: string) {
  return value.toLowerCase().replaceAll(/[_-]/g, '');
}

function distance(left: string, right: string) {
  if (Math.abs(left.length - right.length) > closestDistance) return closestDistance + 1;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = i - 1;
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j] ?? 0;
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      row[j] = Math.min((row[j - 1] ?? 0) + 1, current + 1, previous + cost);
      previous = current;
    }
  }
  return row[right.length] ?? closestDistance + 1;
}

function joinList(items: readonly string[]) {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
