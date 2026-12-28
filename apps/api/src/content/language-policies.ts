// Node can serialize both the language table and the Unicode patterns for external QA.
export const markPatterns = {
  stress: String.raw`(?<=\p{Script=Cyrillic})\u0301`,
  greek: String.raw`(?<=\p{Script=Greek}\p{M}*)[\u0300\u0301\u030d\u0342]`,
  hebrew: String.raw`(?=[\u0591-\u05c7])\p{M}`,
  arabic: String.raw`[\u064b-\u0652\u0670]`,
};
export type LanguagePolicy = {
  id: string;
  language: string;
  scripts: string[];
  folds?: Record<string, string>;
  marks?: keyof typeof markPatterns;
  forbidden?: string;
  extra?: string;
  romanizedAnswers?: boolean;
  // Mark deletion must change the answer unless another spelling is explicitly listed.
  requiredMarks?: string;
  preserve?: 'ñ';
};
const nordic = { ø: 'o', æ: 'ae' };
const latin = ['Latin'];
export const policies: LanguagePolicy[] = [
  {
    id: 'arabic',
    language: 'ar',
    scripts: ['Arabic'],
    marks: 'arabic',
    folds: { أ: 'ا', إ: 'ا', آ: 'ا', ة: 'ه', ى: 'ي', ـ: '' },
  },
  { id: 'brazilian-portuguese', language: 'pt', scripts: latin },
  { id: 'dutch', language: 'nl', scripts: latin },
  { id: 'english', language: 'en', scripts: latin },
  { id: 'french', language: 'fr', scripts: latin, folds: { œ: 'oe' } },
  { id: 'german', language: 'de', scripts: latin, folds: { ß: 'ss' } },
  { id: 'greek', language: 'el', scripts: ['Greek'], marks: 'greek', folds: { ς: 'σ' } },
  // Final letters are required spelling at word boundaries, unlike optional pointing.
  { id: 'hebrew', language: 'he', scripts: ['Hebrew'], marks: 'hebrew' },
  { id: 'hindi', language: 'hi', scripts: ['Devanagari'] },
  { id: 'indonesian', language: 'id', scripts: latin },
  { id: 'italian', language: 'it', scripts: latin },
  // Accept kana, kanji and romaji only as authored. Never infer a solution from reading.
  {
    id: 'japanese',
    language: 'ja',
    scripts: ['Han', 'Hiragana', 'Katakana'],
    extra: 'ー',
    romanizedAnswers: true,
    requiredMarks: '\u3099\u309a',
  },
  { id: 'korean', language: 'ko', scripts: ['Hangul'] },
  { id: 'mandarin-chinese', language: 'zh', scripts: ['Han'] },
  { id: 'norwegian', language: 'nb', scripts: latin, folds: nordic },
  { id: 'polish', language: 'pl', scripts: latin, folds: { ł: 'l' } },
  { id: 'russian', language: 'ru', scripts: ['Cyrillic'], marks: 'stress', forbidden: 'іїєґ' },
  { id: 'spanish', language: 'es', scripts: latin, preserve: 'ñ' },
  { id: 'swahili', language: 'sw', scripts: latin },
  { id: 'swedish', language: 'sv', scripts: latin, folds: nordic },
  { id: 'tagalog', language: 'tl', scripts: latin, preserve: 'ñ' },
  { id: 'thai', language: 'th', scripts: ['Thai'], requiredMarks: '\u0e48-\u0e4b' },
  { id: 'turkish', language: 'tr', scripts: latin, folds: { ı: 'i' } },
  { id: 'ukrainian', language: 'uk', scripts: ['Cyrillic'], marks: 'stress', forbidden: 'ыэъё' },
  { id: 'vietnamese', language: 'vi', scripts: latin, folds: { đ: 'd' } },
];

const registry = new Map<string, LanguagePolicy>();
for (const policy of policies) {
  registry.set(policy.id, policy);
  registry.set(policy.language, policy);
}
export function languagePolicy(id?: string | null) {
  const tag = id?.toLowerCase() ?? '';
  return registry.get(tag) ?? registry.get(tag.split('-')[0]);
}

const characters = new Map<string, RegExp>();
const mixed = new Map<string, RegExp>();
for (const policy of policies) {
  const scripts = policy.scripts.map((script) => `\\p{Script_Extensions=${script}}`).join('');
  const allowed = `${scripts}${policy.extra ?? ''}\\p{P}0-9 +${policy.marks === 'stress' ? '\u0301' : ''}`;
  characters.set(policy.id, new RegExp(`[^${allowed}]`, 'u'));
  // Glosses and readings can quote the target and use Latin transliteration.
  mixed.set(policy.id, new RegExp(`[^${allowed}\\p{Script=Latin}ʿʾʹ|\\u0300-\\u036f]`, 'u'));
}

export function validTarget(value: string, policy: LanguagePolicy, bilingual = false) {
  const text = value.normalize('NFC');
  const invalid = (bilingual ? mixed : characters).get(policy.id);
  return (
    !!invalid &&
    !invalid.test(text) &&
    !Array.from(policy.forbidden ?? '').some((letter) => text.toLowerCase().includes(letter))
  );
}
