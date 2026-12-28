import { expect, test } from 'vitest';
import { clues, gradesCorrectly, recallKey } from './recall-answer.js';

test.each([
  ['  HELP! ', 'help'],
  ['“Where is the bathroom?”', 'where is the bathroom'],
  ['где туалет?', 'где туалет'],
  ['لَا؟', 'لا'],
  ['か\u3099', 'が'],
  ['здра\u0301вствуйте', 'здравствуйте'],
  ['Говорі́ть пові́льніше', 'Говоріть повільніше'],
  ['μιλατε', 'μιλάτε'],
  ['ΜΙΛΑΤΕ', 'μιλα\u030dτε'],
  ['ΐ ΰ', 'ϊ ϋ'],
  ['ὰ ᾶ ὄ', 'α α ὀ'],
  ['תּוֹדָה', 'תודה'],
  ['שָׁלוֹם שׂ בֿ', 'שלום ש ב'],
  ['א\u0591ב\u05afג\u05c7', 'אבג'],
  ['א־ב׀ג׃ד', 'א ב ג ד'],
  ['hayir', 'hayır'],
  ['nasilsin', 'nasılsın'],
  ['İ I ı i', 'i i i i'],
  ['tesekkur ederim', 'teşekkür ederim'],
  ['AN\u0303O', 'año'],
  ['ã õ à ê ü ç', 'a o a e u c'],
  ['tam biet', 'tạm biệt'],
  ['a commencé', 'a commence'],
  ['Yes,  please。', 'yes please'],
  ["don't", 'do not'],
  ["doesn't", 'does not'],
  ["didn't", 'did not'],
  ["can't", 'cannot'],
  ['can’t', 'can not'],
  ["won't", 'will not'],
  ["isn't", 'is not'],
  ["aren't", 'are not'],
  ["wasn't", 'was not'],
  ["weren't", 'were not'],
  ["haven't", 'have not'],
  ["hasn't", 'has not'],
  ["I'm", 'I am'],
  ["you're", 'you are'],
  ["it's", 'it is'],
  ["that's", 'that is'],
  ["we're", 'we are'],
  ["they're", 'they are'],
  ["I've", 'I have'],
  ["I'll", 'I will'],
  ["I'd", 'I would'],
])('recall accepts %s for %s', (left, right) => {
  expect(recallKey(left)).toBe(recallKey(right));
});

test.each([
  ['ano', 'año'],
  ['pequeno', 'pequeño'],
  ['N', 'Ñ'],
  ['n', 'n\u0303'],
  ['ι υ', 'ΐ ΰ'],
  ['เทาไหร', 'เท่าไหร่'],
  ['は', 'ば'],
  ['は', 'ぱ'],
  ['が', 'か'],
  ['パ', 'ハ'],
  ['ぱ', 'ば'],
  ['कि', 'क'],
  ['й', 'и'],
  ['help', 'helped'],
  ['can', 'cannot'],
  ['were', "we're"],
  ['!', '?'],
  ['-2', '2'],
  ['.5', '5'],
  ['-.5', '.5'],
  ['-.5', '5'],
  ['-$2', '$2'],
  ['-$5', '$5'],
  ['- 5', '5'],
  ['-,5', ',5'],
  ['1.5', '15'],
  ['1/2', '1 2'],
])('recall distinguishes %s from %s', (left, right) => {
  expect(recallKey(left)).not.toBe(recallKey(right));
});

test('reading clues omit example sentences, solutions and accepted variants', () => {
  const item = {
    cardId: 'card',
    sessionId: 'session',
    cardType: 'recognition',
    prompt: 'ありがとうございます',
    target: 'ありがとうございます',
    answer: 'thank you',
    acceptedAnswers: ['thanks'],
    sentence: 'どうもありがとうございます。',
    sentenceTranslation: 'Thank you very much.',
    reading: 'ありがとう ございます (Arigatou gozaimasu) | どうも ありがとう ございます。',
    hint: 'Show gratitude',
  };
  expect(clues(item)).toEqual({
    hint: item.hint,
    reading: 'ありがとう ございます (Arigatou gozaimasu)',
  });
  for (const hidden of [item.answer, 'Thanks!', item.sentence, item.sentenceTranslation]) {
    expect(clues({ ...item, reading: hidden, hint: hidden })).toEqual({
      hint: undefined,
      reading: undefined,
    });
  }
  expect(clues({ ...item, answer: 'he', hint: 'Where is it?' }).hint).toBe('Where is it?');
});

test.each(['production', 'cloze', 'recognition', undefined])(
  'withholds transliterations for %s cards',
  (cardType) => {
    const item = {
      cardId: 'card',
      sessionId: 'session',
      cardType,
      prompt: '정말 ___.',
      answer: '죄송합니다',
      reading: 'joesonghamnida',
      hint: '(am sorry, formal)',
    };
    expect(clues(item)).toEqual({ hint: item.hint, reading: undefined });
    expect(
      clues({ ...item, cardType: 'recognition', target: item.answer }).reading,
    ).toBeUndefined();
  },
);

test.each([
  ['de', 'groß', 'gross'],
  ['german', 'STRAẞE', 'strasse'],
  ['pl', 'Łódź', 'lodz'],
  ['sv', 'ø æ å ä ö', 'o ae a a o'],
  ['norwegian', 'Ø Æ Å', 'o ae a'],
  ['fr', 'œuf', 'oeuf'],
  ['vi', 'đường', 'duong'],
  ['tr-TR', 'İstanbul ı', 'istanbul i'],
  ['el', 'κόσμος', 'κοσμοσ'],
  ['he', 'שָׁלוֹם', 'שלום'],
  ['ar', 'أَ إِ آ ة ى كـتاب', 'ا ا ا ه ي كتاب'],
  ['ru', 'приве́т', 'привет'],
  ['uk', 'мі́сто', 'місто'],
  ['ja', 'ｶﾞ！', 'ガ'],
  ['en', 'ＤＯＮ’Ｔ', 'do not'],
  ['en', '-0.5', '-.5'],
  ['en', '0.5', '.5'],
  ['en', '−０.５', '-.5'],
])('grades %s spelling %s as %s', (deck, answer, input) => {
  expect(gradesCorrectly({ answer }, input, deck)).toBe(true);
  expect(gradesCorrectly({ answer: 'other', acceptedAnswers: [input] }, answer, deck)).toBe(true);
});

test.each([
  ['es', 'año', 'ano'],
  ['spanish', 'pequeño', 'pequeno'],
  ['th', 'เท่าไหร่', 'เทาไหร'],
  ['ja', 'か', 'が'],
  ['ja', 'は', 'ば'],
  ['ja', 'ぱ', 'ば'],
  ['ja', '猫', 'neko'],
  ['he', 'שלום', 'שלומ'],
  ['ru', 'й', 'и'],
  ['hi', 'कि', 'क'],
  ['ko', '가', '카'],
  ['en', '-0.5', '.5'],
  ['en', '-$2', '$2'],
  ['en', '-5', '5'],
  ['en', '10.5', '1.5'],
  ['en', 'groß', 'gross'],
  ['custom', '!!', '!!'],
  ['custom', '', ''],
])('rejects %s input for %s and %s', (deck, answer, input) => {
  expect(gradesCorrectly({ answer }, input, deck)).toBe(false);
});

test('readings omit examples and hints use the grading policy', () => {
  expect(
    clues(
      {
        cardType: 'recognition',
        prompt: '水',
        target: '水',
        answer: 'water',
        reading: 'shuǐ · Hē shuǐ.',
      },
      'zh',
    ).reading,
  ).toBe('shuǐ');
  expect(clues({ prompt: 'large', answer: 'groß', hint: 'Gross!' }, 'de').hint).toBeUndefined();
  expect(gradesCorrectly({ answer: '猫', acceptedAnswers: ['ねこ', 'neko'] }, 'NEKO', 'ja')).toBe(
    true,
  );
});
