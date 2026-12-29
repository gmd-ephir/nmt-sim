/**
 * @fileoverview Парсер і детектор альтернативної схеми тестів `math-v2`.
 *
 * Підтримує як «сирий» масив завдань (`[{ id, testId, testLabel, kind, q, ... }]`),
 * так і обгортку з явним зазначенням формату:
 * `{ format: "math-v2", tests: [...], title?, id?, subject?, durationMinutes?, imageBaseUrl? }`
 * (замість `tests` також приймаються ключі `questions`, `items` або `data`).
 *
 * Модуль повністю незалежний від React і браузерного DOM API.
 */

import type {
  MatchPair,
  ParseTestOptions,
  SubjectId,
  TestDefinition,
  TestQuestion,
} from './types';

const SUBJECT_NAMES: Record<SubjectId, string> = {
  ukr: 'Українська мова',
  math: 'Математика',
  hist: 'Історія України',
  phy: 'Фізика',
  bio: 'Біологія',
  che: 'Хімія',
  ukl: 'Українська література',
  geo: 'Географія',
  eng: 'Англійська мова',
  ger: 'Німецька мова',
  fra: 'Французька мова',
  spa: 'Іспанська мова',
};

/** Підтримувані типи завдань у форматі `math-v2`. */
export type MathV2QuestionKind = 'choice' | 'match' | 'numeric' | 'multi_numeric' | 'open';

const MATH_V2_KINDS = new Set<string>(['choice', 'match', 'numeric', 'multi_numeric', 'open']);

const DEFAULT_DURATION_MINUTES = 60;

/** Екранує спецсимволи HTML поза математичними формулами. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Приводить URL зображення до абсолютного або дописує необов'язковий `imageBaseUrl`. */
function resolveImageUrl(src: string, imageBaseUrl?: string): string {
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|data:)/i.test(trimmed) || !imageBaseUrl) {
    return trimmed;
  }
  const base = imageBaseUrl.replace(/\/+$/, '');
  const rel = trimmed.replace(/^\/+/, '');
  return `${base}/${rel}`;
}

/** Будує безпечний HTML-тег `<img>` для ілюстрацій завдання, варіантів чи пояснення. */
function buildImageTag(src: string, alt: string, imageBaseUrl?: string, compact = false): string {
  const url = resolveImageUrl(src, imageBaseUrl);
  if (!url) return '';
  const style = compact
    ? 'max-width:100%;max-height:180px;height:auto;display:block;margin:4px 0;'
    : 'max-width:100%;height:auto;display:block;margin:10px 0;';
  return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" style="${style}" />`;
}

/**
 * Конвертує розмітку `math-v2` (LaTeX `$$...$$` / `$...$`, `**жирний**`, переноси `\n`)
 * у безпечний HTML-рядок із роздільниками `\[...\]` / `\(...\)`, сумісними з `MathHtml`.
 */
export function convertMathV2MarkupToHtml(raw: string): string {
  if (!raw) return '';

  const mathTokens: string[] = [];
  const stashToken = (token: string): string => {
    const idx = mathTokens.length;
    mathTokens.push(token);
    return `\u0000MATH${idx}\u0000`;
  };

  // Спочатку захищаємо блочні й рядкові формули, щоб Markdown/екранування не змінили LaTeX.
  let text = raw.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) =>
    stashToken(`\\[${inner.trim()}\\]`),
  );
  text = text.replace(/\$([^$\n]+?)\$/g, (_m, inner: string) =>
    stashToken(`\\(${inner.trim()}\\)`),
  );

  // Екрануємо звичайний текст, далі застосовуємо прості Markdown-правила.
  text = escapeHtml(text);
  text = text.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\r?\n/g, '<br />');

  return text.replace(/\u0000MATH(\d+)\u0000/g, (_m, idxStr: string) => {
    const idx = Number(idxStr);
    return mathTokens[idx] ?? '';
  });
}

/**
 * Перевіряє, чи схожий окремий JSON-об'єкт на завдання у форматі `math-v2`.
 */
export function isMathV2Item(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (obj.format === 'math-v2' && typeof obj.kind === 'string') return true;
  if (obj.format === 'physics-v2') return false;
  if (
    typeof obj.testId !== 'string' ||
    typeof obj.kind !== 'string' ||
    !MATH_V2_KINDS.has(obj.kind) ||
    typeof obj.q !== 'string'
  ) {
    return false;
  }
  // Відкидаємо об'єкти, які явно належать до схеми physics-v2.
  if (typeof obj.ans === 'number') return false;
  if (
    Array.isArray(obj.matchRows) &&
    obj.matchRows.some((r) => Boolean(r && typeof r === 'object' && !Array.isArray(r)))
  ) {
    return false;
  }
  if (
    Array.isArray(obj.matchCols) &&
    obj.matchCols.some((c) => Boolean(c && typeof c === 'object' && !Array.isArray(c)))
  ) {
    return false;
  }
  if (obj.matchAns && typeof obj.matchAns === 'object' && !Array.isArray(obj.matchAns)) {
    return false;
  }
  if (typeof obj.qid === 'string' && typeof obj.testLabel !== 'string') {
    return false;
  }
  if (
    typeof obj.exp === 'string' &&
    typeof obj.origExp !== 'string' &&
    typeof obj.method !== 'string'
  ) {
    return false;
  }
  return true;
}

/**
 * Перевіряє, чи є значення JSON-обгорткою формату `{ format: "math-v2", tests/questions/items: [...] }`.
 */
export function isMathV2Wrapped(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return obj.format === 'math-v2' && extractWrappedItems(obj) !== null;
}

/** Витягує масив завдань із обгортки `math-v2` (підтримує ключі `tests`, `questions`, `items`, `data`). */
function extractWrappedItems(obj: Record<string, unknown>): unknown[] | null {
  for (const key of ['tests', 'questions', 'items', 'data']) {
    if (Array.isArray(obj[key])) {
      return obj[key] as unknown[];
    }
  }
  return null;
}

/**
 * Перевіряє, чи є значення масивом завдань `math-v2` або обгорткою `math-v2`.
 */
export function isMathV2Data(raw: unknown): boolean {
  if (isMathV2Wrapped(raw)) return true;
  if (Array.isArray(raw) && raw.length > 0 && raw.every((item) => isMathV2Item(item))) {
    return true;
  }
  return false;
}

/** Склеює текстові поля розв'язання `math-v2` та зображення `imgExps` у єдиний HTML-блок `пояснення`. */
function buildExplanationHtml(item: Record<string, unknown>, imageBaseUrl?: string): string {
  const blocks: string[] = [];

  if (typeof item.method === 'string' && item.method.trim()) {
    blocks.push(`<div><b>Метод:</b> ${convertMathV2MarkupToHtml(item.method.trim())}</div>`);
  }

  const steps: string[] = [];
  for (const key of ['step1', 'step2', 'step3']) {
    const val = item[key];
    if (typeof val === 'string' && val.trim()) {
      steps.push(`<div>${convertMathV2MarkupToHtml(val.trim())}</div>`);
    }
  }
  if (steps.length > 0) {
    blocks.push(`<div style="margin-top:6px;">${steps.join('')}</div>`);
  }

  if (typeof item.origExp === 'string' && item.origExp.trim()) {
    blocks.push(
      `<div style="margin-top:6px;"><b>Розв’язання:</b> ${convertMathV2MarkupToHtml(item.origExp.trim())}</div>`,
    );
  }

  if (typeof item.trick === 'string' && item.trick.trim()) {
    blocks.push(
      `<div style="margin-top:6px;"><b>Лайфхак / підказка:</b> ${convertMathV2MarkupToHtml(item.trick.trim())}</div>`,
    );
  }

  const imgExps = Array.isArray(item.imgExps) ? item.imgExps : [];
  if (imgExps.length > 0) {
    const imgsHtml = imgExps
      .filter((src): src is string => typeof src === 'string' && src.trim() !== '')
      .map((src, idx) => buildImageTag(src, `Ілюстрація до пояснення ${idx + 1}`, imageBaseUrl))
      .join('');
    if (imgsHtml) {
      blocks.push(`<div style="margin-top:6px;">${imgsHtml}</div>`);
    }
  }

  if (blocks.length === 0) {
    return 'Пояснення до цього завдання не додано.';
  }

  return blocks.join('');
}

/** Визначає, чи рядок є просто літерою варіанта (`А`, `Б`, `A`, `B`, ...), щоб не дублювати її поряд із бейджем. */
function isStandaloneLetter(value: string): boolean {
  return /^[АБВГДЕЄЖA-H]$/i.test(value.trim());
}

/** Нормалізує одне завдання `math-v2` у внутрішній тип `TestQuestion`. */
function mapMathV2Question(
  item: Record<string, unknown>,
  index: number,
  subject: SubjectId,
  imageBaseUrl?: string,
): TestQuestion {
  const kind = (typeof item.kind === 'string' ? item.kind : 'choice') as MathV2QuestionKind;
  const qNum =
    typeof item.qNum === 'number' || typeof item.qNum === 'string' ? item.qNum : index + 1;
  const qId =
    typeof item.id === 'string' && item.id.trim()
      ? item.id.trim()
      : `${String(item.testId ?? 'math-v2')}_${qNum}`;

  const stemParts: string[] = [];
  if (typeof item.q === 'string' && item.q.trim()) {
    stemParts.push(convertMathV2MarkupToHtml(item.q.trim()));
  }

  const imgs = Array.isArray(item.imgs) ? item.imgs : [];
  if (imgs.length > 0) {
    const imgsHtml = imgs
      .filter((src): src is string => typeof src === 'string' && src.trim() !== '')
      .map((src, idx) => buildImageTag(src, `Рисунок ${idx + 1} до завдання ${qNum}`, imageBaseUrl))
      .join('');
    if (imgsHtml) {
      stemParts.push(imgsHtml);
    }
  }

  const text = stemParts.join('');
  const explanation = buildExplanationHtml(item, imageBaseUrl);

  if (kind === 'choice') {
    const rawOpts = Array.isArray(item.opts)
      ? item.opts.map((v) => String(v ?? ''))
      : [];
    const rawOptImgs = Array.isArray(item.optImgs)
      ? item.optImgs.map((v) => (typeof v === 'string' ? v : ''))
      : [];
    const optionCount = Math.max(rawOpts.length, rawOptImgs.length);
    const opts: string[] = [];

    for (let i = 0; i < optionCount; i++) {
      const label = rawOpts[i] ?? '';
      const img = rawOptImgs[i] ?? '';
      const imgHtml = img
        ? buildImageTag(img, `Варіант ${i + 1}`, imageBaseUrl, true)
        : '';

      if (imgHtml && (!label.trim() || isStandaloneLetter(label))) {
        opts.push(imgHtml);
      } else if (imgHtml) {
        opts.push(`${convertMathV2MarkupToHtml(label)}${imgHtml}`);
      } else {
        opts.push(convertMathV2MarkupToHtml(label));
      }
    }

    return {
      id: qId,
      num: qNum,
      type: 'radio',
      text,
      opts,
      correct: typeof item.ans === 'string' ? item.ans.trim() : undefined,
      пояснення: explanation,
      subj: subject,
    };
  }

  if (kind === 'match') {
    const rawRows = Array.isArray(item.matchRows)
      ? item.matchRows.map((v) => String(v ?? ''))
      : [];
    const rawRowImgs = Array.isArray(item.matchRowImgs)
      ? item.matchRowImgs.map((v) => (typeof v === 'string' ? v : ''))
      : [];
    const rowCount = Math.max(rawRows.length, rawRowImgs.length);
    const pairs: MatchPair[] = [];

    for (let i = 0; i < rowCount; i++) {
      const rowText = rawRows[i] ? convertMathV2MarkupToHtml(rawRows[i]) : '';
      const rowImg = rawRowImgs[i]
        ? buildImageTag(rawRowImgs[i], `Рядок ${i + 1}`, imageBaseUrl, true)
        : '';
      pairs.push({
        n: i + 1,
        t: rowImg ? `${rowText}${rowImg}` : rowText,
      });
    }

    const opts = Array.isArray(item.matchCols)
      ? item.matchCols.map((col) => convertMathV2MarkupToHtml(String(col ?? '')))
      : [];

    const correctMap: Record<string, string> = {};
    if (Array.isArray(item.matchAns)) {
      item.matchAns.forEach((ansVal, idx) => {
        if (ansVal !== undefined && ansVal !== null && String(ansVal).trim() !== '') {
          correctMap[String(idx + 1)] = String(ansVal).trim();
        }
      });
    }

    return {
      id: qId,
      num: qNum,
      type: 'match',
      text,
      pairs,
      opts,
      correct: Object.keys(correctMap).length > 0 ? correctMap : undefined,
      пояснення: explanation,
      subj: subject,
    };
  }

  if (kind === 'multi_numeric') {
    const multiAns = Array.isArray(item.multiAns) ? item.multiAns : [];
    const correctMap: Record<string, string> = {};
    if (multiAns[0] !== undefined && String(multiAns[0]).trim() !== '') {
      correctMap['1'] = String(multiAns[0]).trim();
    }
    if (multiAns[1] !== undefined && String(multiAns[1]).trim() !== '') {
      correctMap['2'] = String(multiAns[1]).trim();
    }

    return {
      id: qId,
      num: qNum,
      type: 'double_text',
      text,
      correct: Object.keys(correctMap).length > 0 ? correctMap : undefined,
      пояснення: explanation,
      subj: subject,
    };
  }

  if (kind === 'open') {
    const openAns =
      typeof item.openAns === 'string' && item.openAns.trim() ? item.openAns.trim() : undefined;
    const maxScore =
      typeof item.openMaxScore === 'number' && item.openMaxScore >= 0 ? item.openMaxScore : 4;

    return {
      id: qId,
      num: qNum,
      type: 'text',
      text,
      isOpen: true,
      openAnswer: openAns,
      points: maxScore,
      correct: undefined,
      пояснення: explanation,
      subj: subject,
    };
  }

  // За замовчуванням: 'numeric'
  const numAns =
    item.numAns !== undefined && item.numAns !== null && String(item.numAns).trim() !== ''
      ? String(item.numAns).trim()
      : undefined;

  return {
    id: qId,
    num: qNum,
    type: 'text',
    text,
    correct: numAns,
    пояснення: explanation,
    subj: subject,
  };
}

/**
 * Перетворює масив завдань `math-v2` (або обгортку `{ format: "math-v2", ... }`)
 * у масив нормалізованих `TestDefinition`, згрупованих за `testId`.
 */
export function parseMathV2Tests(
  raw: unknown,
  options: Omit<ParseTestOptions, 'format'> = {},
): TestDefinition[] {
  let wrapperMeta: Record<string, unknown> | null = null;
  let rawItems: unknown[] = [];

  if (isMathV2Wrapped(raw)) {
    wrapperMeta = raw;
    rawItems = extractWrappedItems(raw) ?? [];
  } else if (Array.isArray(raw)) {
    rawItems = raw;
  } else if (raw && typeof raw === 'object') {
    rawItems = [raw];
  } else {
    throw new Error('Некоректні дані формату math-v2: очікується масив або обгортка з форматом.');
  }

  const imageBaseUrl =
    typeof wrapperMeta?.imageBaseUrl === 'string' && wrapperMeta.imageBaseUrl.trim()
      ? wrapperMeta.imageBaseUrl.trim()
      : options.imageBaseUrl;

  const wrapperSubject =
    typeof wrapperMeta?.subject === 'string' && wrapperMeta.subject.trim() in SUBJECT_NAMES
      ? (wrapperMeta.subject.trim() as SubjectId)
      : 'math';

  const wrapperDuration =
    typeof wrapperMeta?.durationMinutes === 'number' && wrapperMeta.durationMinutes > 0
      ? Math.round(wrapperMeta.durationMinutes)
      : options.durationMinutes && options.durationMinutes > 0
        ? Math.round(options.durationMinutes)
        : DEFAULT_DURATION_MINUTES;

  const groups = new Map<string, Record<string, unknown>[]>();
  const groupOrder: string[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const testId =
      typeof item.testId === 'string' && item.testId.trim()
        ? item.testId.trim()
        : typeof wrapperMeta?.id === 'string' && wrapperMeta.id.trim()
          ? wrapperMeta.id.trim()
          : 'math-v2-test';

    if (!groups.has(testId)) {
      groups.set(testId, []);
      groupOrder.push(testId);
    }
    groups.get(testId)!.push(item);
  }

  const results: TestDefinition[] = [];
  const isSingleGroup = groupOrder.length === 1;

  for (const groupId of groupOrder) {
    const items = groups.get(groupId)!;
    const sorted = [...items].sort((a, b) => {
      const aNum = typeof a.qNum === 'number' ? a.qNum : Number(a.qNum) || 0;
      const bNum = typeof b.qNum === 'number' ? b.qNum : Number(b.qNum) || 0;
      return aNum - bNum;
    });

    const first = sorted[0];
    const resolvedId =
      isSingleGroup && typeof wrapperMeta?.id === 'string' && wrapperMeta.id.trim()
        ? wrapperMeta.id.trim()
        : groupId;

    const resolvedTitle =
      isSingleGroup && typeof wrapperMeta?.title === 'string' && wrapperMeta.title.trim()
        ? wrapperMeta.title.trim()
        : typeof first.testLabel === 'string' && first.testLabel.trim()
          ? first.testLabel.trim()
          : resolvedId;

    const yearLabel =
      typeof first.year === 'number' || typeof first.year === 'string' ? `Рік: ${first.year} • ` : '';
    const resolvedDescription =
      isSingleGroup && typeof wrapperMeta?.description === 'string' && wrapperMeta.description.trim()
        ? wrapperMeta.description.trim()
        : `${yearLabel}Формат math-v2 • ${sorted.length} завд.`;

    const questions = sorted.map((item, idx) =>
      mapMathV2Question(item, idx, wrapperSubject, imageBaseUrl),
    );

    results.push({
      id: resolvedId,
      title: resolvedTitle,
      subject: wrapperSubject,
      subjectName: SUBJECT_NAMES[wrapperSubject],
      durationMinutes: wrapperDuration,
      description: resolvedDescription,
      questions,
    });
  }

  return results;
}
