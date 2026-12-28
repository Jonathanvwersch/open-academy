# Flashcard catalog

Run `pnpm content:check` from the workspace root. An absent or empty `content/decks/` is valid.
The Vercel build stores the validated catalog alongside the lesson index in `content.bin`.

## One directory per language

Use `content/decks/<slug>/deck.yaml`. All six fields are required. The slug uses lowercase
ASCII letters and digits with single hyphens between groups. It matches the directory name.
UUIDs are reserved for custom decks. Keep language identifiers unique across decks.

```yaml
id: brazilian-portuguese
title: Brazilian Portuguese
language: pt-BR
sourceLanguage: en
levels: [A1, A2, B1]
description: Everyday conversation in Brazil.
```

Declare a nonempty subset of A1, A2 and B1 without duplicates. Include exactly one
corresponding file per declared level, named `a1.yaml`, `a2.yaml` or `b1.yaml`.
Each file is a nonempty YAML sequence. A single entry looks like this.

```yaml
- id: pt-br-a1-station
  level: A1
  frequencyRank: 1
  situation: travel
  cardType: recognition
  prompt: What does “Onde fica a estação?” mean in English?
  answer: Where is the station?
  explanation: Use “onde fica” to ask where a place is.
```

All fields are required and additional keys are rejected. Text is trimmed and must be
nonempty. Titles allow 200 characters, prompts and answers 1000 each, explanations 2000.
Use stable card IDs unique across the catalog. The level must match the file.
Cards unlock in CEFR order, then by ascending positive integer frequencyRank.

- Use one of `greetings`, `food-dining`, `travel`, `daily-routine`, `shopping`, `time-numbers`, `work-study`, `health-help`, `connectors` or `opinions`.
- Mix `recognition`, `cloze` and `production` in each file. The largest and smallest counts may differ by at most the greater of one card or 20% of the file.
- Include sentence context in each prompt. The validator checks for a letter and either whitespace or sentence punctuation from `.!?。！？`. Prompts must be unique within the deck after Unicode NFKC normalization, lowercasing and whitespace normalization.

A subscription skips earlier levels and applies its situation filter to both scheduling
and export. Ten catalog cards become due immediately. Reviewing every active card once
unlocks the next batch. A card counts toward mastery when its latest answer was correct.
Custom additions are due the next day and never block the next catalog batch.
