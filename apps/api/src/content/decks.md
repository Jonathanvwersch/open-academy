# Flashcard catalog

Run `pnpm content:check` from the workspace root. The loader allows empty fixture directories. CI requires all 25 catalog decks and 1,100 cards per deck.
The Vercel build stores the validated catalog alongside the lesson index in `content.bin`.

## One directory per language

Use `content/decks/<slug>/deck.yaml`. The required fields are `aliases`, `id`, `title`, `language`,
`sourceLanguage`, `levels` and `description`. The only optional field is `variant`,
a language tag such as `pt-BR`, `en-US` or `sw-TZ`. The slug matches the ID and uses
lowercase ASCII letters and digits with single hyphens between groups. UUIDs are reserved
for custom decks. Keep language identifiers unique across decks.

```yaml
id: brazilian-portuguese
title: Brazilian Portuguese
aliases: [brazilian portuguese, portuguese, português, português do brasil]
language: pt
variant: pt-BR
sourceLanguage: en
levels: [A1, A2, B1]
description: Everyday conversation in Brazil.
```

List English and native names and common spellings in `aliases`. Search treats case,
accents, whitespace and punctuation as insignificant. Equivalent names may appear
within one deck, but must never overlap another deck’s aliases, title or slug.
A full name can appear in a longer query such as `learn Chinese`. Related names
also match public course and lesson text. Grading uses separate language rules.

Declare a nonempty subset of A1, A2 and B1 without duplicates. Include exactly one
corresponding file per declared level, named `a1.yaml`, `a2.yaml` or `b1.yaml`.
Each file is a nonempty YAML sequence.

## Cards

Every card requires `id`, `level`, `frequencyRank`, `situation`, `cardType`, `prompt`,
`answer` and `explanation`. This example includes all eight optional fields as well.

```yaml
- id: pt-br-a1-window
  level: A1
  frequencyRank: 1
  situation: daily-routine
  cardType: cloze
  prompt: Abra ___ por favor.
  answer: a janela
  explanation: Use the feminine article before janela.
  lemma: janela
  target: a janela
  sentence: Abra a janela por favor.
  sentenceTranslation: Please open the window.
  acceptedAnswers: [essa janela]
  hint: (window)
  reading: ah zhah-NEH-lah
  grammarTags: [noun, feminine, singular]
```

Unknown keys are rejected at both levels. Strings are trimmed and must be nonempty.
Titles allow 200 characters. Prompts and answers allow 1000 each, explanations 2000.
Use stable card IDs unique across the catalog. The level must match the file.
Cards unlock in CEFR order, then by ascending positive integer `frequencyRank`.

- Choose one situation from `greetings`, `food-dining`, `travel`, `daily-routine`, `shopping`, `time-numbers`, `work-study`, `health-help`, `connectors` and `opinions`.
- Use `recognition`, `cloze` or `production`. Files with three or more cards require at least one of each. Suggested proportions in that order are 50/30/20 at A1 and 35/35/30 at B1. CI imposes no ratios.
- Single-word prompts such as `window` are valid. Prompts must be unique within the deck after Unicode NFKC normalization, lowercasing and whitespace normalization.
- Cloze prompts require exactly one blank written as `___`. Keep the answer and accepted alternatives out of the prompt and hint. CI compares normalized whole words or phrases and checks substrings for Han and Japanese kana.
- For `variant` set to `pt-BR`, CI rejects the whole words `comboio`, `autocarro`, `telemóvel` and `pequeno-almoço` in card text, including alternate answers. It rejects `estou a` at the end of a field, including before final sentence punctuation, or before a word ending in `ar`, `er`, `ir`, `or` or `ôr` as an infinitive heuristic. The words `par` and `favor` are exceptions. Brazilian phrases such as `estou a caminho`, `estou a par` and `estou a favor` pass.

### Optional card fields

| Key                   | Format and use                                                                                                                                            |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lemma`               | Dictionary form. A normalized lemma may appear once per card type in each level of a deck.                                                                |
| `target`              | Exact surface form being tested.                                                                                                                          |
| `sentence`            | Complete target-language sentence of 4 to 12 words. Use one line without tabs or blanks marked `___`. CI counts word-like segments with `Intl.Segmenter`. |
| `sentenceTranslation` | Natural English translation of the full sentence.                                                                                                         |
| `acceptedAnswers`     | Array of strings graded like the canonical answer, ignoring case and normalizing whitespace and Unicode.                                                  |
| `hint`                | Disambiguating cue such as `(informal)` or `(past)`, displayed with the prompt.                                                                           |
| `reading`             | Pronunciation or transliteration. Required for every non-Latin policy, including regional tags such as `zh-CN`.                                           |
| `grammarTags`         | Array of strings for grammatical features such as noun classes or tenses.                                                                                 |

Both sentence fields allow 2000 characters each. Other optional strings and array elements
allow 1000 each. Custom cards can supply the same details through `save_review_items` with
`deckId` or `deckTitle`.

## Grading and catalog audit

`language-policies.ts` defines the scripts, spelling rules and optional marks for each
deck. External checks can read the policy data as JSON by running this from the root.

```sh
node --input-type=module -e "import { policies, markPatterns } from './apps/api/src/content/language-policies.ts'; console.log(JSON.stringify({ policies, markPatterns }))"
```

The grader normalizes width, case, punctuation, whitespace, English contractions and
Latin accents. Spanish and Tagalog retain ñ. Hebrew final letters remain distinct
because they encode required word-final spelling. Japanese kana, kanji and romaji
are interchangeable only when listed on the card. Thai tones and Japanese voicing
marks remain significant. Unknown decks retain the original multilingual accent
rules without new language-specific letter substitutions.

`audit-decks.ts` exercises the production grader, clues and Anki export through
`pnpm content:check`. The catalog requires both example fields and a target on
every card. Repeated answer text on a card and repeated normalized prompt and
answer pairs within a deck fail validation. Different prompts may teach the same
answer, and explicit spelling or punctuation variants may grade identically.

## Review and export

A subscription skips earlier levels and applies its situation filter to both scheduling
and export. Ten catalog cards become due immediately. Reviewing every active card once
unlocks the next batch. A card counts toward mastery when its latest answer was correct.
Custom deck additions are due immediately and never block the next catalog batch.
Standalone cards saved without a deck become due at the next local midnight.
Only recognition cards with a visible `target` can show a reading before grading.
The full reading and example sentences are available after grading.

Starting a deck returns the effective `startLevel` and `situation` alongside the current
level and unlocked count. Omission selects the first declared level and all situations
(`null`). The first saved selection wins. Repeating it succeeds. A conflicting request
returns an error with the saved selection and leaves the subscription unchanged.
If the catalog deck is unavailable, export fails because unlocked cards alone may be incomplete.

### Import into Anki

Save the returned TSV as UTF-8 text and choose File > Import in Anki. Keep the header
lines and select the destination deck. Use an importer that supports the
[Anki note type column](https://docs.ankiweb.net/importing/text-files.html#notetype-column).
Ensure your collection has note types named `Basic` and `Cloze`. If your names differ,
replace those names in column nine before importing.

The first eight TSV columns are `Front`, `Back`, `Explanation`, `Hint`, `Reading`, `Sentence`,
`SentenceTranslation` and `Tags`. Missing values leave empty cells. Column eight contains
tags such as `level::A1 situation::daily-routine type::cloze source::catalog`.
Cloze fronts replace the blank with `{{c1::answer::hint}}` or `{{c1::answer}}`.
The `#notetype column:9` directive uses the final `NoteType` column to import cloze
rows as `Cloze` and all other rows as `Basic` in the same file. Check both types in
the preview. Anki maps regular fields by position. Front becomes Front or Text,
and Back becomes Back or Back Extra. To retain columns three through seven in Anki,
add those five fields in order to both note types before importing. Include them
in your templates if you want to display them during review.
