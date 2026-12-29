/**
 * @fileoverview Модуль перевірки відповідей, підрахунку тестових балів та формування пояснень.
 *
 * Працює повністю на стороні клієнта (без зовнішнього PHP/API бекенду)
 * і підтримує часткове оцінювання для завдань `match`, `double_text`, `triple_text` і `cloze`.
 */

import {
  LETTERS_LATIN,
  getQuestionCountDisplay,
  latinToDisplayLetter,
  normalizeLetterToLatin,
} from './registry';
import type {
  AnswerMap,
  AnswerValue,
  QuestionScoreResult,
  SubjectId,
  SubjectScoreResult,
  TestDefinition,
  TestQuestion,
} from './types';

/**
 * Нормалізує числові та короткі текстові рядки перед порівнянням:
 * - замінює кому на крапку (`"4,5"` → `"4.5"`);
 * - усуває зайві нулі (напр. `"4.50"` і `"4.5"` стають `"4.5"`).
 */
function normalizeNumberString(value: string): string {
  const trimmed = value.trim().replace(',', '.');
  const num = Number(trimmed);
  if (trimmed !== '' && !Number.isNaN(num)) {
    return String(num);
  }
  return trimmed.toLowerCase();
}

/**
 * Офіційні параметри оцінювання НМТ-2026 по кожному предмету:
 * максимальний тестовий бал та мінімальний поріг (~15%) для отримання 100 балів за шкалою 100–200.
 */
export const NMT_SUBJECT_SCORE_SPECS: Record<
  SubjectId,
  { officialMax: number; officialThreshold: number }
> = {
  ukr: { officialMax: 45, officialThreshold: 8 },
  ukl: { officialMax: 45, officialThreshold: 7 },
  geo: { officialMax: 46, officialThreshold: 7 },
  bio: { officialMax: 46, officialThreshold: 7 },
  math: { officialMax: 32, officialThreshold: 5 },
  phy: { officialMax: 32, officialThreshold: 5 },
  che: { officialMax: 32, officialThreshold: 5 },
  eng: { officialMax: 32, officialThreshold: 5 },
  ger: { officialMax: 32, officialThreshold: 5 },
  fra: { officialMax: 32, officialThreshold: 5 },
  spa: { officialMax: 32, officialThreshold: 5 },
  hist: { officialMax: 54, officialThreshold: 9 },
};

/**
 * Обчислює мінімальний пороговий тестовий бал для отримання рейтингової оцінки 100–200.
 * Для повних тестів повертає точний офіційний поріг (8, 7, 5 або 9),
 * для скорочених тренувальних варіантів — пропорційний поріг (~15%).
 */
export function getMinThresholdPoints(subject: SubjectId, maxPoints: number): number {
  if (maxPoints <= 0) return 0;
  const spec = NMT_SUBJECT_SCORE_SPECS[subject];
  if (Math.abs(maxPoints - spec.officialMax) < 0.01) {
    return spec.officialThreshold;
  }
  return Math.max(1, Math.ceil((spec.officialThreshold / spec.officialMax) * maxPoints));
}

/**
 * Визначає максимальний тестовий бал за завдання,
 * якщо у JSON явно не передано властивість `points`.
 * Враховує, що завдання на послідовність (`isSequence: true` з історії) оцінюються максимум у 3 бали.
 */
function getDefaultMaxPoints(q: TestQuestion): number {
  if (typeof q.points === 'number' && q.points >= 0) {
    return q.points;
  }
  switch (q.type) {
    case 'radio':
      return 1;
    case 'text':
      return 2;
    case 'double_text':
      return 2;
    case 'triple_text':
      return 3;
    case 'match': {
      if (q.isSequence) {
        return 3;
      }
      const count =
        q.pairs?.length ||
        (q.correct && typeof q.correct === 'object' && !Array.isArray(q.correct)
          ? Object.keys(q.correct).length
          : 4);
      return count;
    }
    case 'cloze': {
      return q.blanks?.length || q.subIds?.length || 1;
    }
    default:
      return 1;
  }
}

/** Перевіряє, чи містить об'єкт відповіді хоча б одне непорожнє значення. */
function hasAnswerValue(value: AnswerValue | undefined): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some((item) => String(item).trim() !== '');
  return Object.values(value).some((v) => String(v ?? '').trim() !== '');
}

/** Екранує спецсимволи HTML для безпечного відображення тексту, введеного користувачем вручну. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Форматує одну літеру відповіді разом із текстом відповідного варіанта з `opts` (якщо він є).
 * Повертає HTML/LaTeX-рядок (напр. `<b>В</b> — 6` або `<b>В</b>`).
 */
function formatLetterWithOption(
  rawLetter: string,
  letters?: string[],
  opts?: string[],
): string {
  const displayLetter = latinToDisplayLetter(rawLetter, letters);
  const latin = normalizeLetterToLatin(rawLetter);
  const idx = LETTERS_LATIN.indexOf(latin as (typeof LETTERS_LATIN)[number]);
  const optionText = idx >= 0 && opts?.[idx] ? opts[idx].trim() : '';
  return optionText
    ? `<b>${escapeHtml(displayLetter)}</b> — ${optionText}`
    : `<b>${escapeHtml(displayLetter)}</b>`;
}

/**
 * Перетворює збережену відповідь користувача у зручний для читання HTML/LaTeX-рядок на екрані результатів
 * із відображенням як літери/номера, так і тексту вибраного варіанта.
 */
export function formatUserAnswer(q: TestQuestion, answer: AnswerValue | undefined): string {
  if (!hasAnswerValue(answer)) return 'Не надано';

  if (q.type === 'radio' && typeof answer === 'string') {
    return formatLetterWithOption(answer, q.letters, q.opts);
  }

  if (q.type === 'text' && typeof answer === 'string') {
    return escapeHtml(answer.trim());
  }

  if (q.type === 'match' && answer && typeof answer === 'object' && !Array.isArray(answer)) {
    const entries = Object.entries(answer)
      .filter(([, val]) => Boolean(val))
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([k, val]) => {
        const displayLetter = latinToDisplayLetter(val, q.letters);
        const latin = normalizeLetterToLatin(val);
        const idx = LETTERS_LATIN.indexOf(latin as (typeof LETTERS_LATIN)[number]);
        const optText = idx >= 0 && q.opts?.[idx] ? q.opts[idx].trim() : '';
        return optText
          ? `<b>${escapeHtml(k)}–${escapeHtml(displayLetter)}</b> — ${optText}`
          : `<b>${escapeHtml(k)}–${escapeHtml(displayLetter)}</b>`;
      });
    return entries.length ? entries.join('<br />') : 'Не надано';
  }

  if (q.type === 'double_text' && answer && typeof answer === 'object' && !Array.isArray(answer)) {
    const a1 = answer['1'] ? escapeHtml(String(answer['1']).trim()) : '—';
    const a2 = answer['2'] ? escapeHtml(String(answer['2']).trim()) : '—';
    return `1) ${a1}; 2) ${a2}`;
  }

  if (q.type === 'triple_text') {
    if (Array.isArray(answer)) {
      const formatted = answer.map((rawNum) => {
        const numStr = String(rawNum).trim();
        const idx = Number(numStr) - 1;
        const optText = !Number.isNaN(idx) && idx >= 0 && q.opts?.[idx] ? q.opts[idx].trim() : '';
        return optText
          ? `<b>${escapeHtml(numStr)}</b> — ${optText}`
          : `<b>${escapeHtml(numStr)}</b>`;
      });
      return formatted.join('<br />');
    }
    if (answer && typeof answer === 'object') {
      if (q.tripleMode === 'inputs') {
        const v1 = answer['1'] ? escapeHtml(String(answer['1']).trim()) : '—';
        const v2 = answer['2'] ? escapeHtml(String(answer['2']).trim()) : '—';
        const v3 = answer['3'] ? escapeHtml(String(answer['3']).trim()) : '—';
        return `1) ${v1}, 2) ${v2}, 3) ${v3}`;
      }
      const vals = [answer['1'], answer['2'], answer['3']].filter((v) => Boolean(v));
      return vals.map((v) => escapeHtml(String(v))).join(', ');
    }
  }

  if (q.type === 'cloze' && answer && typeof answer === 'object' && !Array.isArray(answer)) {
    const entries = Object.entries(answer)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => {
        const blank = q.blanks?.find((b) => b.id === k);
        const numLabel = blank?.num ?? (k.replace(/\D/g, '') || k);
        const formatted = formatLetterWithOption(v, q.letters, blank?.opts);
        return `(${escapeHtml(String(numLabel))}) ${formatted}`;
      });
    return entries.length ? entries.join('<br />') : 'Не надано';
  }

  return typeof answer === 'string' ? escapeHtml(answer) : escapeHtml(JSON.stringify(answer));
}

/**
 * Перетворює еталонний ключ відповіді (`q.correct` або `q.blanks`) у людиночитний HTML/LaTeX-рядок
 * разом із текстом правильного варіанта (щоб користувач бачив не лише літеру, а й сам текст).
 */
export function formatCorrectAnswer(q: TestQuestion): string {
  if (q.type === 'cloze' && q.blanks && q.blanks.length > 0) {
    const parts = q.blanks
      .filter((b) => Boolean(b.correct))
      .map((b) => `(${b.num}) ${formatLetterWithOption(b.correct!, q.letters, b.opts)}`);
    if (parts.length > 0) return parts.join('<br />');
  }

  if (q.isOpen) {
    return q.openAnswer
      ? escapeHtml(q.openAnswer)
      : 'Відкрите завдання (самоперевірка за поясненням)';
  }

  const c = q.correct;
  if (c === undefined || c === null) return 'Ключ не вказано';

  if (q.type === 'radio') {
    return formatLetterWithOption(String(c), q.letters, q.opts);
  }

  if (q.type === 'text') {
    return escapeHtml(String(c));
  }

  if (q.type === 'match' && typeof c === 'object' && !Array.isArray(c)) {
    return Object.entries(c)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([k, v]) => {
        const raw = String(v);
        const displayLetter = latinToDisplayLetter(raw, q.letters);
        const latin = normalizeLetterToLatin(raw);
        const idx = LETTERS_LATIN.indexOf(latin as (typeof LETTERS_LATIN)[number]);
        const optText = idx >= 0 && q.opts?.[idx] ? q.opts[idx].trim() : '';
        return optText
          ? `<b>${escapeHtml(k)}–${escapeHtml(displayLetter)}</b> — ${optText}`
          : `<b>${escapeHtml(k)}–${escapeHtml(displayLetter)}</b>`;
      })
      .join('<br />');
  }

  if (q.type === 'double_text' && typeof c === 'object' && !Array.isArray(c)) {
    return `1) ${c['1'] ? escapeHtml(String(c['1'])) : '—'}; 2) ${c['2'] ? escapeHtml(String(c['2'])) : '—'}`;
  }

  if (q.type === 'triple_text') {
    if (Array.isArray(c)) {
      return c
        .map((rawNum) => {
          const numStr = String(rawNum).trim();
          const idx = Number(numStr) - 1;
          const optText = !Number.isNaN(idx) && idx >= 0 && q.opts?.[idx] ? q.opts[idx].trim() : '';
          return optText
            ? `<b>${escapeHtml(numStr)}</b> — ${optText}`
            : `<b>${escapeHtml(numStr)}</b>`;
        })
        .join('<br />');
    }
    if (typeof c === 'object') {
      if (q.tripleMode === 'inputs') {
        return `1) ${c['1'] ? escapeHtml(String(c['1'])) : '—'}, 2) ${c['2'] ? escapeHtml(String(c['2'])) : '—'}, 3) ${c['3'] ? escapeHtml(String(c['3'])) : '—'}`;
      }
      return Object.values(c).map((v) => escapeHtml(String(v))).join(', ');
    }
  }

  if (q.type === 'cloze' && typeof c === 'object' && !Array.isArray(c)) {
    return Object.entries(c)
      .map(([k, v]) => {
        const blank = q.blanks?.find((b) => b.id === k);
        const numLabel = blank?.num ?? (k.replace(/\D/g, '') || k);
        return `(${escapeHtml(String(numLabel))}) ${formatLetterWithOption(String(v), q.letters, blank?.opts)}`;
      })
      .join('<br />');
  }

  return escapeHtml(String(c));
}

/**
 * Оцінює одне завдання на основі збереженої відповіді користувача.
 * Повертає детальну структуру з балами, статусом правильності та текстом `пояснення`.
 */
export function evaluateQuestion(
  q: TestQuestion,
  savedAnswer: AnswerValue | undefined,
): QuestionScoreResult {
  const maxPoints = getDefaultMaxPoints(q);
  const isAnswered = hasAnswerValue(savedAnswer);
  const userAnswerDisplay = formatUserAnswer(q, savedAnswer);
  const correctAnswerDisplay = formatCorrectAnswer(q);

  // Для завдань типу cloze ключі можуть бути як у масиві blanks, так і у загальному q.correct.
  const clozeCorrectMap: Record<string, string> = {};
  if (q.type === 'cloze') {
    if (q.blanks) {
      for (const blank of q.blanks) {
        if (blank.correct) {
          clozeCorrectMap[blank.id] = blank.correct;
        }
      }
    }
    if (q.correct && typeof q.correct === 'object' && !Array.isArray(q.correct)) {
      for (const [k, v] of Object.entries(q.correct)) {
        clozeCorrectMap[k] = String(v);
      }
    }
  }

  const hasAnswerKey = q.isOpen
    ? false
    : q.type === 'cloze'
      ? Object.keys(clozeCorrectMap).length > 0
      : q.correct !== undefined && q.correct !== null;

  if (!hasAnswerKey) {
    return {
      question: q,
      userAnswerDisplay,
      correctAnswerDisplay,
      isAnswered,
      isCorrect: null,
      earnedPoints: 0,
      maxPoints,
      hasAnswerKey: false,
      explanation: q.пояснення,
    };
  }

  let earned = 0;

  if (q.type === 'radio') {
    if (typeof savedAnswer === 'string') {
      const expected = normalizeLetterToLatin(String(q.correct));
      const actual = normalizeLetterToLatin(savedAnswer);
      if (expected === actual) {
        earned = maxPoints;
      }
    }
  } else if (q.type === 'text') {
    if (typeof savedAnswer === 'string') {
      const expected = normalizeNumberString(String(q.correct));
      const actual = normalizeNumberString(savedAnswer);
      if (expected === actual) {
        earned = maxPoints;
      }
    }
  } else if (q.type === 'match') {
    const correctMap =
      q.correct && typeof q.correct === 'object' && !Array.isArray(q.correct)
        ? (q.correct as Record<string, string>)
        : {};
    const keys = Object.keys(correctMap).sort((a, b) => Number(a) - Number(b));
    const actualMap =
      savedAnswer && typeof savedAnswer === 'object' && !Array.isArray(savedAnswer)
        ? (savedAnswer as Record<string, string>)
        : {};

    // Перевіряємо колізії за колонками: якщо одна й та сама літера вибрана в ≥2 рядках,
    // за офіційними правилами НМТ жоден із цих рядків не отримує балу.
    const columnUseCount: Record<string, number> = {};
    for (const val of Object.values(actualMap)) {
      if (!val) continue;
      const latin = normalizeLetterToLatin(val);
      columnUseCount[latin] = (columnUseCount[latin] ?? 0) + 1;
    }

    const isValidMatchForKey = (k: string): boolean => {
      const actualRaw = actualMap[k];
      const expectedRaw = correctMap[k];
      if (!actualRaw || !expectedRaw) return false;
      const actualLatin = normalizeLetterToLatin(actualRaw);
      if ((columnUseCount[actualLatin] ?? 0) > 1) return false;
      return actualLatin === normalizeLetterToLatin(expectedRaw);
    };

    if (q.isSequence && keys.length >= 2) {
      // Хронологічна послідовність (Історія України №25–27, 0–3 бали):
      // 3 б. — усі події правильно; 2 б. — перша і остання; 1 б. — або перша, або остання; 0 б. — інакше.
      const allValid = keys.every(isValidMatchForKey);
      const firstValid = isValidMatchForKey(keys[0]);
      const lastValid = isValidMatchForKey(keys[keys.length - 1]);
      let rawSeqPoints = 0;
      if (allValid) {
        rawSeqPoints = 3;
      } else if (firstValid && lastValid) {
        rawSeqPoints = 2;
      } else if (firstValid || lastValid) {
        rawSeqPoints = 1;
      }
      earned = Math.round(((rawSeqPoints / 3) * maxPoints) * 100) / 100;
    } else {
      let hits = 0;
      for (const k of keys) {
        if (isValidMatchForKey(k)) {
          hits += 1;
        }
      }
      earned = keys.length > 0 ? Math.round(((hits / keys.length) * maxPoints) * 100) / 100 : 0;
    }
  } else if (q.type === 'double_text') {
    const correctMap =
      q.correct && typeof q.correct === 'object' && !Array.isArray(q.correct)
        ? (q.correct as Record<string, string>)
        : {};
    const actualMap =
      savedAnswer && typeof savedAnswer === 'object' && !Array.isArray(savedAnswer)
        ? (savedAnswer as Record<string, string>)
        : {};
    let hits = 0;
    for (const k of ['1', '2']) {
      if (
        actualMap[k] !== undefined &&
        correctMap[k] !== undefined &&
        normalizeNumberString(String(actualMap[k])) === normalizeNumberString(String(correctMap[k]))
      ) {
        hits += 1;
      }
    }
    earned = Math.round(((hits / 2) * maxPoints) * 100) / 100;
  } else if (q.type === 'triple_text') {
    if (q.tripleMode === 'inputs') {
      // Для біології (№29–30) важливий порядок позицій 1, 2, 3.
      const correctMap = Array.isArray(q.correct)
        ? { '1': q.correct[0], '2': q.correct[1], '3': q.correct[2] }
        : ((q.correct as Record<string, string>) ?? {});
      const actualMap =
        savedAnswer && typeof savedAnswer === 'object' && !Array.isArray(savedAnswer)
          ? (savedAnswer as Record<string, string>)
          : {};
      let hits = 0;
      for (const k of ['1', '2', '3']) {
        if (
          actualMap[k] !== undefined &&
          correctMap[k] !== undefined &&
          normalizeNumberString(String(actualMap[k])) === normalizeNumberString(String(correctMap[k]))
        ) {
          hits += 1;
        }
      }
      earned = Math.round(((hits / 3) * maxPoints) * 100) / 100;
    } else {
      // Для прапорців (історія/географія) порядок не важливий — оцінюється збіг унікальної множини (макс. 3 вибори).
      const expectedSet = new Set(
        (Array.isArray(q.correct)
          ? q.correct
          : Object.values((q.correct as Record<string, string>) ?? {})
        ).map((v) => String(v).trim()),
      );
      const actualArr = Array.isArray(savedAnswer)
        ? savedAnswer
        : savedAnswer && typeof savedAnswer === 'object'
          ? Object.values(savedAnswer)
          : [];
      const actualUnique = Array.from(
        new Set(actualArr.map((v) => String(v).trim()).filter(Boolean)),
      ).slice(0, 3);
      let hits = 0;
      for (const v of actualUnique) {
        if (expectedSet.has(v)) hits += 1;
      }
      const denom = expectedSet.size || 3;
      earned = Math.round(((hits / denom) * maxPoints) * 100) / 100;
    }
  } else if (q.type === 'cloze') {
    const keys = Object.keys(clozeCorrectMap);
    const actualMap =
      savedAnswer && typeof savedAnswer === 'object' && !Array.isArray(savedAnswer)
        ? (savedAnswer as Record<string, string>)
        : {};
    let hits = 0;
    for (const k of keys) {
      if (
        actualMap[k] &&
        normalizeLetterToLatin(actualMap[k]) === normalizeLetterToLatin(clozeCorrectMap[k])
      ) {
        hits += 1;
      }
    }
    earned = keys.length > 0 ? Math.round(((hits / keys.length) * maxPoints) * 100) / 100 : 0;
  }

  return {
    question: q,
    userAnswerDisplay,
    correctAnswerDisplay,
    isAnswered,
    isCorrect: earned >= maxPoints && maxPoints > 0,
    earnedPoints: earned,
    maxPoints,
    hasAnswerKey: true,
    explanation: q.пояснення,
  };
}

/**
 * Орієнтовне переведення тестового балу в рейтингову шкалу НМТ 100–200
 * згідно з офіційними порогами 15% (8 з укр. мови; 7 з укр. літ/географії/біології;
 * 5 з математики/фізики/хімії/іноземних мов; 9 з історії України).
 * Якщо поріг не подолано, повертає `0`.
 */
export function estimateNmtScaleScore(
  earnedPoints: number,
  maxPoints: number,
  subject: SubjectId,
): number | null {
  if (maxPoints <= 0) return null;
  const threshold = getMinThresholdPoints(subject, maxPoints);
  if (earnedPoints < threshold) {
    return 0;
  }
  if (earnedPoints >= maxPoints) {
    return 200;
  }
  const span = maxPoints - threshold;
  if (span <= 0) {
    return 200;
  }
  const normalized = (earnedPoints - threshold) / span;
  const curved = Math.pow(Math.min(1, Math.max(0, normalized)), 0.72);
  return Math.min(200, Math.max(100, Math.round(100 + curved * 100)));
}

/**
 * Підбиває підсумок по всьому тесту: рахує кількість збережених відповідей,
 * тестові бали, орієнтовний бал НМТ та формує масив розбору завдань із поясненнями.
 */
export function scoreTest(test: TestDefinition, savedAnswers: AnswerMap): SubjectScoreResult {
  const questionResults = test.questions.map((q) => evaluateQuestion(q, savedAnswers[q.id]));
  const answeredCount = questionResults.filter((r) => r.isAnswered).length;
  const totalQuestions = getQuestionCountDisplay(test.questions) || test.questions.length;
  const hasFullAnswerKey = questionResults.every((r) => r.hasAnswerKey);
  const anyAnswerKey = questionResults.some((r) => r.hasAnswerKey);
  const earnedPoints =
    Math.round(questionResults.reduce((sum, r) => sum + r.earnedPoints, 0) * 100) / 100;
  const maxPoints =
    Math.round(questionResults.reduce((sum, r) => sum + r.maxPoints, 0) * 100) / 100;
  const autoMaxPoints =
    Math.round(
      questionResults
        .filter((r) => r.hasAnswerKey)
        .reduce((sum, r) => sum + r.maxPoints, 0) * 100,
    ) / 100;
  const scaleMaxPoints = hasFullAnswerKey ? maxPoints : autoMaxPoints;
  const minThresholdPoints = getMinThresholdPoints(test.subject, scaleMaxPoints);

  return {
    testId: test.id,
    testTitle: test.title,
    subject: test.subject,
    subjectName: test.subjectName,
    answeredCount,
    totalQuestions,
    earnedPoints,
    maxPoints,
    minThresholdPoints,
    hasFullAnswerKey,
    nmtScaleScore:
      anyAnswerKey && scaleMaxPoints > 0
        ? estimateNmtScaleScore(earnedPoints, scaleMaxPoints, test.subject)
        : null,
    questions: questionResults,
  };
}
