/**
 * @fileoverview Парсер і детектор альтернативної схеми тестів `physics-v2`.
 *
 * Відмінності від `math-v2`:
 * - предмет за замовчуванням: `phy` (Фізика);
 * - `choice.ans` — цілий 0-based індекс (`0..4` → `'A'..'E'`);
 * - `matchRows` / `matchCols` — масиви об'єктів `{ k, t, img? }`;
 * - `matchAns` — словник `{ "1": "e", "2": "d", ... }` із малими латинськими літерами;
 * - пояснення зберігається у полі `exp` (+ `imgExps`), підтримує `examType`, `qid`, `tplId`;
 * - підтримується додатковий тип `kind: "info"` (відображається як відкрите завдання для самоперевірки);
 * - заголовки тестів генеруються з `testId`, `year` та `examType`, якщо `testLabel` відсутній.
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

const LETTERS_LATIN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

/** Підтримувані типи завдань у форматі `physics-v2`. */
export type PhysicsV2QuestionKind = 'choice' | 'match' | 'numeric' | 'multi_numeric' | 'info';

const PHYSICS_V2_KINDS = new Set<string>(['choice', 'match', 'numeric', 'multi_numeric', 'info']);

const DEFAULT_DURATION_MINUTES = 60;

const TEST_SUFFIX_LABELS: Record<string, string> = {
  demo: 'Демоваріант',
  osn: 'Основна сесія',
  dod: 'Додаткова сесія',
  prob: 'Пробний тест',
  '1': '1-ша сесія',
  '2': '2-га сесія',
  '3': '3-тя сесія',
  '4': '4-та сесія',
};

/** Декодує типові HTML-сутності зі scraped-даних до екранування. */
function decodeCommonEntities(text: string): string {
  return text
    .replace(/&ordm;/gi, 'º')
    .replace(/&deg;/gi, '°')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&minus;/gi, '−')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&times;/gi, '×')
    .replace(/&middot;/gi, '·');
}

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
 * Прибирає непарний `\begin {gather*}` / `\end{gather*}` всередині одного LaTeX-токена,
 * який інколи трапляється у вихідних JSON-файлах фізики.
 */
function sanitizeLatexToken(inner: string): string {
  let cleaned = inner.trim().replace(/\\begin\s*\{/g, '\\begin{');
  const hasBegin = /\\begin\{gather\*?\}/.test(cleaned);
  const hasEnd = /\\end\{gather\*?\}/.test(cleaned);
  if (hasBegin && !hasEnd) {
    cleaned = cleaned.replace(/\\begin\{gather\*?\}/g, '').trim();
  } else if (!hasBegin && hasEnd) {
    cleaned = cleaned.replace(/\\end\{gather\*?\}/g, '').trim();
  }
  return cleaned;
}

/** Перевіряє, чи рядок схожий на рядок pipe-таблиці (наприклад, `| Довжина хвилі | Частота`). */
function isPipeTableLine(line: string): boolean {
  return line.includes('|') && line.split('|').length >= 2;
}

/** Рендерить блок із кількох послідовних pipe-рядків як компактну HTML-таблицю. */
function renderPipeTable(lines: string[]): string {
  const rows = lines.map((line) => line.split('|').map((cell) => cell.trim()));
  const colCount = Math.max(...rows.map((r) => r.length));

  const renderRow = (cells: string[], isHeader: boolean): string => {
    const tag = isHeader ? 'th' : 'td';
    const baseStyle = isHeader
      ? 'border:1px solid #cbd5e1;padding:6px 10px;background:#f1f5f9;font-weight:600;text-align:left;'
      : 'border:1px solid #cbd5e1;padding:6px 10px;text-align:left;';
    const padded = [...cells];
    while (padded.length < colCount) padded.push('');
    return `<tr>${padded
      .map((cell) => `<${tag} style="${baseStyle}">${formatInlineText(cell)}</${tag}>`)
      .join('')}</tr>`;
  };

  const [head, ...body] = rows;
  return `<table style="border-collapse:collapse;width:100%;max-width:640px;margin:10px 0;font-size:0.95em;"><thead>${renderRow(head, true)}</thead><tbody>${body.map((r) => renderRow(r, false)).join('')}</tbody></table>`;
}

/** Екранує звичайний текст і застосовує базовий інлайн-Markdown (`**жирний**`). */
function formatInlineText(text: string): string {
  return escapeHtml(text).replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
}

/**
 * Конвертує розмітку `physics-v2` (HTML-сутності, LaTeX `$$...$$`, `$...$`, `\begin{...}...\end{...}`,
 * pipe-таблиці, `**жирний**`, переноси `\n`) у безпечний HTML-рядок для `MathHtml`.
 */
export function convertPhysicsV2MarkupToHtml(raw: string): string {
  if (!raw) return '';

  const mathTokens: string[] = [];
  const stashToken = (token: string): string => {
    const idx = mathTokens.length;
    mathTokens.push(token);
    return `\u0000MATH${idx}\u0000`;
  };

  let text = decodeCommonEntities(raw);

  // Захищаємо блочні та рядкові LaTeX-формули до екранування й розбору таблиць.
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) =>
    stashToken(`\\[${sanitizeLatexToken(inner)}\\]`),
  );
  text = text.replace(/\$([^$\n]+?)\$/g, (_m, inner: string) =>
    stashToken(`\\(${sanitizeLatexToken(inner)}\\)`),
  );
  text = text.replace(
    /\\begin\s*\{([a-zA-Z*]+)\}([\s\S]*?)\\end\s*\{\1\}/g,
    (_m, env: string, body: string) =>
      stashToken(`\\[\\begin{${env}}${body}\\end{${env}}\\]`),
  );

  // Розбираємо переноси рядків і перетворюємо блоки pipe-таблиць (≥2 рядки підряд) у <table>.
  const lines = text.split(/\r?\n/);
  const parts: string[] = [];
  let i = 0;

  while (i < lines.length) {
    if (isPipeTableLine(lines[i])) {
      const tableLines: string[] = [];
      while (i < lines.length && isPipeTableLine(lines[i])) {
        tableLines.push(lines[i]);
        i++;
      }
      if (tableLines.length >= 2) {
        parts.push(renderPipeTable(tableLines));
      } else {
        parts.push(formatInlineText(tableLines[0]));
      }
    } else {
      parts.push(formatInlineText(lines[i]));
      i++;
    }
  }

  // З'єднуємо рядки через <br />, але не додаємо зайві <br /> безпосередньо біля <table>.
  let html = '';
  for (let idx = 0; idx < parts.length; idx++) {
    const part = parts[idx];
    if (idx > 0) {
      const prevIsTable = parts[idx - 1].startsWith('<table ');
      const currIsTable = part.startsWith('<table ');
      if (!prevIsTable && !currIsTable) {
        html += '<br />';
      }
    }
    html += part;
  }

  return html.replace(/\u0000MATH(\d+)\u0000/g, (_m, idxStr: string) => {
    const idx = Number(idxStr);
    return mathTokens[idx] ?? '';
  });
}

/**
 * Перевіряє, чи має об'єкт специфічні ознаки схеми `physics-v2`,
 * щоб не плутати її з `math-v2` під час автодетектування.
 */
export function isPhysicsV2Item(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (obj.format === 'physics-v2' && typeof obj.kind === 'string') return true;
  if (obj.format === 'math-v2') return false;

  if (
    typeof obj.testId !== 'string' ||
    typeof obj.kind !== 'string' ||
    !PHYSICS_V2_KINDS.has(obj.kind) ||
    typeof obj.q !== 'string'
  ) {
    return false;
  }

  const hasNumericAns = typeof obj.ans === 'number';
  const hasInfoKind = obj.kind === 'info';
  const hasExp = typeof obj.exp === 'string';
  const hasQid = typeof obj.qid === 'string';
  const hasExamType = obj.examType === 'NMT' || obj.examType === 'ZNO';
  const hasObjectMatchRows =
    Array.isArray(obj.matchRows) &&
    obj.matchRows.some((r) => Boolean(r && typeof r === 'object' && !Array.isArray(r)));
  const hasObjectMatchCols =
    Array.isArray(obj.matchCols) &&
    obj.matchCols.some((c) => Boolean(c && typeof c === 'object' && !Array.isArray(c)));
  const hasObjectMatchAns = Boolean(
    obj.matchAns && typeof obj.matchAns === 'object' && !Array.isArray(obj.matchAns),
  );

  return (
    hasNumericAns ||
    hasInfoKind ||
    hasExp ||
    hasQid ||
    hasExamType ||
    hasObjectMatchRows ||
    hasObjectMatchCols ||
    hasObjectMatchAns
  );
}

/** Витягує масив завдань із обгортки `physics-v2` (підтримує ключі `tests`, `questions`, `items`, `data`). */
function extractWrappedItems(obj: Record<string, unknown>): unknown[] | null {
  for (const key of ['tests', 'questions', 'items', 'data']) {
    if (Array.isArray(obj[key])) {
      return obj[key] as unknown[];
    }
  }
  return null;
}

/**
 * Перевіряє, чи є значення JSON-обгорткою формату `{ format: "physics-v2", tests/questions/items: [...] }`.
 */
export function isPhysicsV2Wrapped(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return obj.format === 'physics-v2' && extractWrappedItems(obj) !== null;
}

/**
 * Перевіряє, чи є значення масивом завдань `physics-v2` або обгорткою `physics-v2`.
 */
export function isPhysicsV2Data(raw: unknown): boolean {
  if (isPhysicsV2Wrapped(raw)) return true;
  if (Array.isArray(raw) && raw.length > 0 && raw.every((item) => isPhysicsV2Item(item))) {
    return true;
  }
  return false;
}

/** Визначає, чи рядок є просто літерою варіанта (`А`, `Б`, `A`, `B`, ...). */
function isStandaloneLetter(value: string): boolean {
  return /^[АБВГДЕЄЖA-H]$/i.test(value.trim());
}

/** Формує HTML-рядок для одного елемента `matchRows` або `matchCols` (`{ k, t, img? }` або рядок). */
function formatMatchEntry(
  entry: unknown,
  fallbackAlt: string,
  imageBaseUrl?: string,
): { key: string | null; html: string } {
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    const obj = entry as Record<string, unknown>;
    const key = obj.k !== undefined && obj.k !== null ? String(obj.k).trim() : null;
    const rawText = typeof obj.t === 'string' ? obj.t : '';
    const imgSrc = typeof obj.img === 'string' ? obj.img : '';
    const textHtml = rawText.trim() ? convertPhysicsV2MarkupToHtml(rawText.trim()) : '';
    const imgHtml = imgSrc.trim() ? buildImageTag(imgSrc, fallbackAlt, imageBaseUrl, true) : '';

    if (imgHtml && (!rawText.trim() || isStandaloneLetter(rawText))) {
      return { key, html: imgHtml };
    }
    if (imgHtml) {
      return { key, html: `${textHtml}${imgHtml}` };
    }
    return { key, html: textHtml };
  }

  const str = String(entry ?? '');
  return { key: null, html: str.trim() ? convertPhysicsV2MarkupToHtml(str.trim()) : '' };
}

/** Збирає HTML-блок `пояснення` із поля `exp` та масиву `imgExps`. */
function buildExplanationHtml(item: Record<string, unknown>, imageBaseUrl?: string): string {
  const blocks: string[] = [];

  if (typeof item.exp === 'string' && item.exp.trim()) {
    blocks.push(`<div>${convertPhysicsV2MarkupToHtml(item.exp.trim())}</div>`);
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

/** Будує зрозумілу українську назву тесту з `testId`, `year` та `examType`. */
function formatPhysicsV2Title(testId: string, year: unknown, examType: unknown): string {
  const examLabel =
    examType === 'NMT' ? 'НМТ' : examType === 'ZNO' ? 'ЗНО' : typeof examType === 'string' ? examType : '';
  const match = testId.match(/^(\d{4})_(.+)$/);
  if (match) {
    const [, idYear, suffix] = match;
    const suffixLabel = TEST_SUFFIX_LABELS[suffix] ?? suffix;
    const displayYear = year !== undefined && year !== null ? String(year) : idYear;
    return [displayYear, suffixLabel, examLabel].filter(Boolean).join(' ');
  }
  const parts = [
    year !== undefined && year !== null ? String(year) : '',
    testId,
    examLabel,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : testId;
}

/** Нормалізує одне завдання `physics-v2` у внутрішній тип `TestQuestion`. */
function mapPhysicsV2Question(
  item: Record<string, unknown>,
  index: number,
  subject: SubjectId,
  imageBaseUrl?: string,
): TestQuestion {
  const kind = (typeof item.kind === 'string' ? item.kind : 'choice') as PhysicsV2QuestionKind;
  const qNum =
    typeof item.qNum === 'number' || typeof item.qNum === 'string' ? item.qNum : index + 1;
  const qId =
    typeof item.id === 'string' && item.id.trim()
      ? item.id.trim()
      : `${String(item.testId ?? 'physics-v2')}_${qNum}`;

  const stemParts: string[] = [];
  if (typeof item.q === 'string' && item.q.trim()) {
    stemParts.push(convertPhysicsV2MarkupToHtml(item.q.trim()));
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
    const rawOpts = Array.isArray(item.opts) ? item.opts.map((v) => String(v ?? '')) : [];
    const rawOptImgs = Array.isArray(item.optImgs)
      ? item.optImgs.map((v) => (typeof v === 'string' ? v : ''))
      : [];
    const optionCount = Math.max(rawOpts.length, rawOptImgs.length);
    const opts: string[] = [];

    for (let i = 0; i < optionCount; i++) {
      const label = rawOpts[i] ?? '';
      const img = rawOptImgs[i] ?? '';
      const imgHtml = img ? buildImageTag(img, `Варіант ${i + 1}`, imageBaseUrl, true) : '';

      if (imgHtml && (!label.trim() || isStandaloneLetter(label))) {
        opts.push(imgHtml);
      } else if (imgHtml) {
        opts.push(`${convertPhysicsV2MarkupToHtml(label)}${imgHtml}`);
      } else {
        opts.push(convertPhysicsV2MarkupToHtml(label));
      }
    }

    let correct: string | undefined;
    if (typeof item.ans === 'number' && Number.isInteger(item.ans) && item.ans >= 0 && item.ans < LETTERS_LATIN.length) {
      correct = LETTERS_LATIN[item.ans];
    } else if (typeof item.ans === 'string' && item.ans.trim()) {
      correct = item.ans.trim();
    }

    return {
      id: qId,
      num: qNum,
      type: 'radio',
      text,
      opts,
      correct,
      пояснення: explanation,
      subj: subject,
    };
  }

  if (kind === 'match') {
    const rawRows = Array.isArray(item.matchRows) ? item.matchRows : [];
    const pairs: MatchPair[] = [];
    const validRowKeys = new Set<string>();

    rawRows.forEach((row, idx) => {
      const formatted = formatMatchEntry(row, `Рядок ${idx + 1}`, imageBaseUrl);
      const numericKey = formatted.key !== null && /^\d+$/.test(formatted.key)
        ? Number(formatted.key)
        : idx + 1;
      validRowKeys.add(String(numericKey));
      if (formatted.key !== null) {
        validRowKeys.add(formatted.key);
      }
      pairs.push({
        n: numericKey,
        t: formatted.html,
      });
    });

    const rawCols = Array.isArray(item.matchCols) ? item.matchCols : [];
    const opts = rawCols.map((col, idx) => formatMatchEntry(col, `Варіант ${idx + 1}`, imageBaseUrl).html);

    const correctMap: Record<string, string> = {};
    if (Array.isArray(item.matchAns)) {
      item.matchAns.forEach((ansVal, idx) => {
        if (ansVal !== undefined && ansVal !== null && String(ansVal).trim() !== '') {
          correctMap[String(idx + 1)] = String(ansVal).trim().toUpperCase();
        }
      });
    } else if (item.matchAns && typeof item.matchAns === 'object') {
      for (const [k, v] of Object.entries(item.matchAns as Record<string, unknown>)) {
        const key = k.trim();
        const val = v !== undefined && v !== null ? String(v).trim().toUpperCase() : '';
        // Пропускаємо хибні ключі рядків, яких немає в matchRows (напр. ключ "5" у 4-рядковому 2007_osn_q26).
        if (!val || (validRowKeys.size > 0 && !validRowKeys.has(key))) continue;
        correctMap[key] = val;
      }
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

  if (kind === 'info') {
    const openAns =
      typeof item.numAns === 'string' && item.numAns.trim()
        ? item.numAns.trim()
        : typeof item.openAns === 'string' && item.openAns.trim()
          ? item.openAns.trim()
          : undefined;

    return {
      id: qId,
      num: qNum,
      type: 'text',
      text,
      isOpen: true,
      openAnswer: openAns,
      points: typeof item.openMaxScore === 'number' && item.openMaxScore >= 0 ? item.openMaxScore : 0,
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
 * Перетворює масив завдань `physics-v2` (або обгортку `{ format: "physics-v2", ... }`)
 * у масив нормалізованих `TestDefinition`, згрупованих за `testId`.
 */
export function parsePhysicsV2Tests(
  raw: unknown,
  options: Omit<ParseTestOptions, 'format'> = {},
): TestDefinition[] {
  let wrapperMeta: Record<string, unknown> | null = null;
  let rawItems: unknown[] = [];

  if (isPhysicsV2Wrapped(raw)) {
    wrapperMeta = raw;
    rawItems = extractWrappedItems(raw) ?? [];
  } else if (Array.isArray(raw)) {
    rawItems = raw;
  } else if (raw && typeof raw === 'object') {
    rawItems = [raw];
  } else {
    throw new Error('Некоректні дані формату physics-v2: очікується масив або обгортка з форматом.');
  }

  const imageBaseUrl =
    typeof wrapperMeta?.imageBaseUrl === 'string' && wrapperMeta.imageBaseUrl.trim()
      ? wrapperMeta.imageBaseUrl.trim()
      : options.imageBaseUrl;

  const wrapperSubject =
    typeof wrapperMeta?.subject === 'string' && wrapperMeta.subject.trim() in SUBJECT_NAMES
      ? (wrapperMeta.subject.trim() as SubjectId)
      : 'phy';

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
          : 'physics-v2-test';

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
          : formatPhysicsV2Title(resolvedId, first.year, first.examType);

    const yearLabel =
      typeof first.year === 'number' || typeof first.year === 'string' ? `Рік: ${first.year} • ` : '';
    const resolvedDescription =
      isSingleGroup && typeof wrapperMeta?.description === 'string' && wrapperMeta.description.trim()
        ? wrapperMeta.description.trim()
        : `${yearLabel}Формат physics-v2 • ${sorted.length} завд.`;

    const questions = sorted.map((item, idx) =>
      mapPhysicsV2Question(item, idx, wrapperSubject, imageBaseUrl),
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
