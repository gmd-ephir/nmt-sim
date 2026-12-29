/**
 * @fileoverview Реєстр предметів, парсер JSON-тестів та утиліти нормалізації літер.
 *
 * Відповідає за перетворення сирих JSON-файлів із `/data/` на типізований `TestCatalog`
 * і забезпечує взаємну сумісність українських (`А–Ж`) та латинських (`A–H`) позначень.
 */

import { isMathV2Item, isMathV2Wrapped, parseMathV2Tests } from './mathV2';
import { isPhysicsV2Item, isPhysicsV2Wrapped, parsePhysicsV2Tests } from './physicsV2';
import type {
  ParseTestOptions,
  SubjectId,
  SubjectMeta,
  TestCatalog,
  TestDefinition,
  TestQuestion,
} from './types';

/** Стандартний набір внутрішніх значень варіантів (латиницею). */
export const LETTERS_LATIN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

/** Стандартний набір відображуваних літер варіантів (українською). */
export const LETTERS_CYRILLIC = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Є', 'Ж'] as const;

/**
 * Карта відповідності кириличних і латинських літер.
 * Зверніть увагу на позиційну відповідність у тестах НМТ: А→A, Б→B, В→C, Г→D, Д→E.
 */
const CYRILLIC_TO_LATIN_MAP: Record<string, string> = {
  А: 'A',
  A: 'A',
  Б: 'B',
  B: 'B',
  В: 'C',
  C: 'C',
  Г: 'D',
  D: 'D',
  Д: 'E',
  E: 'E',
  Е: 'F',
  F: 'F',
  Є: 'G',
  G: 'G',
  Ж: 'H',
  H: 'H',
};

/**
 * Упорядкований перелік усіх 12 предметів НМТ.
 * Перші 4 (`ukr`, `math`, `hist`, `phy`) позначені як `isCoreHighlight`.
 */
export const SUBJECT_LIST: SubjectMeta[] = [
  { id: 'ukr', name: 'Українська мова', genitive: 'української мови', defaultDurationMinutes: 60, isCoreHighlight: true },
  { id: 'math', name: 'Математика', genitive: 'математики', defaultDurationMinutes: 60, isCoreHighlight: true },
  { id: 'hist', name: 'Історія України', genitive: 'історії України', defaultDurationMinutes: 60, isCoreHighlight: true },
  { id: 'phy', name: 'Фізика', genitive: 'фізики', defaultDurationMinutes: 60, isCoreHighlight: true },
  { id: 'bio', name: 'Біологія', genitive: 'біології', defaultDurationMinutes: 60 },
  { id: 'geo', name: 'Географія', genitive: 'географії', defaultDurationMinutes: 60 },
  { id: 'che', name: 'Хімія', genitive: 'хімії', defaultDurationMinutes: 60 },
  { id: 'ukl', name: 'Українська література', genitive: 'української літератури', defaultDurationMinutes: 60 },
  { id: 'eng', name: 'Англійська мова', genitive: 'англійської мови', defaultDurationMinutes: 60 },
  { id: 'fra', name: 'Французька мова', genitive: 'французької мови', defaultDurationMinutes: 60 },
  { id: 'ger', name: 'Німецька мова', genitive: 'німецької мови', defaultDurationMinutes: 60 },
  { id: 'spa', name: 'Іспанська мова', genitive: 'іспанської мови', defaultDurationMinutes: 60 },
];

/** Словник швидкого доступу до метаданих предмета за його `SubjectId`. */
export const SUBJECT_META: Record<SubjectId, SubjectMeta> = SUBJECT_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SubjectId, SubjectMeta>,
);

/** Перелік предметів, доступних як 4-й предмет за вибором у повному режимі НМТ. */
export const ELECTIVE_SUBJECT_IDS: SubjectId[] = [
  'bio',
  'geo',
  'phy',
  'che',
  'ukl',
  'eng',
  'fra',
  'ger',
  'spa',
];

/**
 * Приводить літеру відповіді (напр. `"б"` або `"B"`) до канонічного латинського вигляду (`"B"`).
 * Це дозволяє авторам JSON писати ключі `correct` як українською, так і латиницею.
 */
export function normalizeLetterToLatin(value: string): string {
  const trimmed = String(value ?? '').trim().toUpperCase();
  return CYRILLIC_TO_LATIN_MAP[trimmed] ?? trimmed;
}

/**
 * Перетворює внутрішню латинську літеру (напр. `"C"`) назад на літеру для показу користувачеві
 * з урахуванням масиву `letters` конкретного завдання (напр. `"В"` або `"C"`).
 */
export function latinToDisplayLetter(latin: string, letters?: string[]): string {
  const normalized = normalizeLetterToLatin(latin);
  const idx = LETTERS_LATIN.indexOf(normalized as (typeof LETTERS_LATIN)[number]);
  if (idx >= 0 && letters && letters[idx]) {
    return letters[idx];
  }
  if (idx >= 0) {
    return LETTERS_CYRILLIC[idx];
  }
  return latin;
}

/**
 * Обчислює загальну кількість тестових позицій у списку завдань.
 * Для діапазонів на кшталт `"28-32"` (завдання `cloze` в іноземних мовах) повертає верхню межу `32`.
 */
export function getQuestionCountDisplay(questions: TestQuestion[]): number {
  if (!questions.length) return 0;
  return Math.max(
    ...questions.map((q) => {
      const numStr = String(q.num);
      if (numStr.includes('-')) {
        const parts = numStr.split('-');
        const last = parseInt(parts[1], 10);
        return Number.isNaN(last) ? questions.length : last;
      }
      const parsed = parseInt(numStr, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }),
  );
}

/**
 * Валідує та нормалізує сирий JSON-об'єкт у суворий `TestDefinition`.
 * Автоматично підставляє `subjectName`, `durationMinutes`, `subIds` (з `blanks`),
 * а також безпечний текст пояснення, якщо автор забув його заповнити.
 *
 * @throws {Error} Якщо відсутні обов'язкові поля `id`, `title`, коректний `subject` або `questions`.
 */
export function parseTestJson(raw: unknown): TestDefinition {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Некоректний JSON-файл тесту: очікується об’єкт.');
  }

  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
  const subject = typeof obj.subject === 'string' ? (obj.subject.trim() as SubjectId) : undefined;

  if (!id || !title || !subject || !(subject in SUBJECT_META)) {
    throw new Error('Тест повинен містити поля "id", "title" та коректне поле "subject".');
  }

  if (!Array.isArray(obj.questions) || obj.questions.length === 0) {
    throw new Error(`Тест "${title}" не містить жодного завдання у полі "questions".`);
  }

  const meta = SUBJECT_META[subject];
  const questions: TestQuestion[] = obj.questions.map((qRaw, index) => {
    const q = (qRaw ?? {}) as Record<string, unknown>;
    const qId = typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `${subject}_q_${index + 1}`;
    const qType = (typeof q.type === 'string' ? q.type : 'radio') as TestQuestion['type'];
    const blanks = Array.isArray(q.blanks) ? (q.blanks as TestQuestion['blanks']) : undefined;
    let subIds = Array.isArray(q.subIds) ? (q.subIds as string[]) : undefined;

    if (!subIds && blanks && blanks.length > 0) {
      subIds = blanks.map((b) => b.id);
    }

    const explanation =
      typeof q['пояснення'] === 'string'
        ? q['пояснення']
        : typeof q.explanation === 'string'
          ? q.explanation
          : 'Пояснення до цього завдання не додано.';

    return {
      id: qId,
      num: typeof q.num === 'number' || typeof q.num === 'string' ? q.num : index + 1,
      type: qType,
      text: typeof q.text === 'string' ? q.text : '',
      letters: Array.isArray(q.letters) ? (q.letters as string[]) : undefined,
      opts: Array.isArray(q.opts) ? (q.opts as string[]) : undefined,
      pairs: Array.isArray(q.pairs) ? (q.pairs as TestQuestion['pairs']) : undefined,
      isSequence: Boolean(q.isSequence),
      tripleMode:
        q.tripleMode === 'inputs' || q.tripleMode === 'checkboxes'
          ? q.tripleMode
          : subject === 'bio'
            ? 'inputs'
            : undefined,
      subIds,
      blanks,
      points: typeof q.points === 'number' ? q.points : undefined,
      correct: q.correct as TestQuestion['correct'],
      пояснення: explanation,
      subj: subject,
    };
  });

  const durationMinutes =
    typeof obj.durationMinutes === 'number' && obj.durationMinutes > 0
      ? Math.round(obj.durationMinutes)
      : meta.defaultDurationMinutes;

  return {
    id,
    title,
    subject,
    subjectName:
      typeof obj.subjectName === 'string' && obj.subjectName.trim()
        ? obj.subjectName.trim()
        : meta.name,
    durationMinutes,
    author: typeof obj.author === 'string' ? obj.author.trim() : undefined,
    description: typeof obj.description === 'string' ? obj.description.trim() : undefined,
    questions,
  };
}

/**
 * Витягує сирі об'єкти тестів із результату `import.meta.glob(..., { eager: true })`.
 * Автоматично пропускає файли JSON-схеми (`test.schema.json`) і розгортає модулі `{ default }`.
 */
export function extractTestsFromGlob(globModules: Record<string, unknown>): unknown[] {
  const rawTests: unknown[] = [];
  for (const [filePath, mod] of Object.entries(globModules)) {
    if (filePath.endsWith('test.schema.json') || filePath.endsWith('.schema.json')) continue;
    const payload =
      mod && typeof mod === 'object' && 'default' in mod
        ? (mod as { default?: unknown }).default
        : mod;
    if (Array.isArray(payload)) {
      rawTests.push(...payload);
    } else if (payload) {
      rawTests.push(payload);
    }
  }
  return rawTests;
}

/**
 * Асинхронно завантажує JSON-файли тестів за переліком URL (зручно для iframe або динамічного конфігу).
 * Пропускає URL, що повернули помилку, або повертає розпарсені об'єкти/масиви тестів.
 */
export async function loadTestsFromUrls(urls: string[]): Promise<unknown[]> {
  const results = await Promise.all(
    urls.map(async (url) => {
      const trimmed = url.trim();
      if (!trimmed) return [];
      try {
        const res = await fetch(trimmed);
        if (!res.ok) return [];
        const data: unknown = await res.json();
        return Array.isArray(data) ? data : [data];
      } catch {
        return [];
      }
    }),
  );
  return results.flat();
}

/**
 * Перевіряє, чи містить каталог мінімальний набір предметів для повного 4-предметного НМТ
 * (українська мова, математика, історія України та хоча б один предмет на вибір).
 */
export function hasFullNmtSubjects(catalog: TestCatalog): boolean {
  const hasCore =
    catalog.bySubject.ukr.length > 0 &&
    catalog.bySubject.math.length > 0 &&
    catalog.bySubject.hist.length > 0;
  if (!hasCore) return false;
  return ELECTIVE_SUBJECT_IDS.some((id) => catalog.bySubject[id].length > 0);
}

/**
 * Створює каталог тестів із масиву сирих JSON-об'єктів (або вкладених масивів тестів).
 *
 * Підтримує всі три схеми:
 * - стандартну `nmt-v1` (один об'єкт тесту на файл за `/data/test.schema.json`);
 * - альтернативну `math-v2` (масив завдань `{ testId, kind, q, ... }` або обгортка `{ format: "math-v2", tests: [...] }`);
 * - альтернативну `physics-v2` (масив завдань `{ testId, qid, kind, q, ... }` або обгортка `{ format: "physics-v2", tests: [...] }`).
 *
 * Якщо `options.format` не задано або дорівнює `'auto'`, формат визначається автоматично.
 * Ігнорує невалідні файли або файли схем, запобігає дублікатам за `id`
 * та сортує тести всередині кожного предмета (демонстраційний варіант першим, далі за заголовком).
 */
export function createTestCatalog(
  rawTests: unknown[],
  options: ParseTestOptions = {},
): TestCatalog {
  const format = options.format ?? 'auto';
  const v2Options = {
    imageBaseUrl: options.imageBaseUrl,
    durationMinutes: options.durationMinutes,
  };

  const byId: Record<string, TestDefinition> = {};
  const bySubject: Record<SubjectId, TestDefinition[]> = {
    ukr: [],
    math: [],
    hist: [],
    phy: [],
    bio: [],
    che: [],
    ukl: [],
    geo: [],
    eng: [],
    ger: [],
    fra: [],
    spa: [],
  };

  const registerTest = (parsed: TestDefinition) => {
    const existing = byId[parsed.id];
    if (!existing) {
      byId[parsed.id] = parsed;
      bySubject[parsed.subject].push(parsed);
      return;
    }
    // Якщо ID збігся між різними предметами (напр. "2026_demo" у фізиці й математиці), зберігаємо обидва тести.
    if (existing.subject !== parsed.subject) {
      const disambiguatedId = `${parsed.id}_${parsed.subject}`;
      if (!byId[disambiguatedId]) {
        const copy: TestDefinition = { ...parsed, id: disambiguatedId };
        byId[disambiguatedId] = copy;
        bySubject[copy.subject].push(copy);
      }
    }
  };

  const flatRaw: unknown[] = [];
  for (const item of rawTests) {
    if (Array.isArray(item)) {
      flatRaw.push(...item);
    } else if (item) {
      flatRaw.push(item);
    }
  }

  const looseMathV2Items: unknown[] = [];
  const loosePhysicsV2Items: unknown[] = [];

  for (const raw of flatRaw) {
    try {
      if (format === 'physics-v2') {
        if (isPhysicsV2Wrapped(raw)) {
          for (const parsed of parsePhysicsV2Tests(raw, v2Options)) {
            registerTest(parsed);
          }
        } else if (!isMathV2Wrapped(raw) && (raw as Record<string, unknown>)?.format !== 'math-v2') {
          loosePhysicsV2Items.push(raw);
        }
        continue;
      }

      if (format === 'math-v2') {
        if (isMathV2Wrapped(raw)) {
          for (const parsed of parseMathV2Tests(raw, v2Options)) {
            registerTest(parsed);
          }
        } else if (!isPhysicsV2Wrapped(raw) && !isPhysicsV2Item(raw)) {
          looseMathV2Items.push(raw);
        }
        continue;
      }

      if (format === 'auto') {
        if (isPhysicsV2Wrapped(raw)) {
          for (const parsed of parsePhysicsV2Tests(raw, v2Options)) {
            registerTest(parsed);
          }
          continue;
        }
        if (isMathV2Wrapped(raw)) {
          for (const parsed of parseMathV2Tests(raw, v2Options)) {
            registerTest(parsed);
          }
          continue;
        }
        // Перевіряємо physics-v2 перед math-v2, оскільки обидва мають testId, kind та q.
        if (isPhysicsV2Item(raw)) {
          loosePhysicsV2Items.push(raw);
          continue;
        }
        if (isMathV2Item(raw)) {
          looseMathV2Items.push(raw);
          continue;
        }
      }

      registerTest(parseTestJson(raw));
    } catch {
      // Невалідні або службові JSON-файли (напр. JSON Schema) пропускаються без падіння.
    }
  }

  if (loosePhysicsV2Items.length > 0) {
    try {
      for (const parsed of parsePhysicsV2Tests(loosePhysicsV2Items, v2Options)) {
        registerTest(parsed);
      }
    } catch {
      // Пропускаємо некоректні масиви physics-v2 без падіння каталогу.
    }
  }

  if (looseMathV2Items.length > 0) {
    try {
      for (const parsed of parseMathV2Tests(looseMathV2Items, v2Options)) {
        registerTest(parsed);
      }
    } catch {
      // Пропускаємо некоректні масиви math-v2 без падіння каталогу.
    }
  }

  for (const subj of Object.keys(bySubject) as SubjectId[]) {
    bySubject[subj].sort((a, b) => {
      const aDemo = a.id.includes('demo') ? 0 : 1;
      const bDemo = b.id.includes('demo') ? 0 : 1;
      if (aDemo !== bDemo) return aDemo - bDemo;
      return a.title.localeCompare(b.title, 'uk');
    });
  }

  const tests = Object.values(byId);
  return { tests, byId, bySubject };
}

/** Повертає список усіх доступних тестів для вказаного предмета. */
export function getTestsBySubject(catalog: TestCatalog, subject: SubjectId): TestDefinition[] {
  return catalog.bySubject[subject] ?? [];
}
