/**
 * @fileoverview Універсальний рендерер HTML-тексту, LaTeX-формул (KaTeX) та пропусків `cloze`.
 *
 * Підтримує два формати завдань з пропусками:
 * 1. Сучасний структурований формат із маркерами `{{17}}` і масивом `blanks`;
 * 2. Спадковий формат із `<select class="cloze-select" id="sel-e17">...</select>` (перенесений з HTML-джерела),
 *    перетворюючи його на керовані React-селекти без глобальних `window.*` функцій.
 */

import React, { useMemo } from 'react';
import katex from 'katex';
import type { ClozeBlank } from '../../trainer';

interface MathHtmlProps {
  /** Сирий HTML-рядок, що може містити формули `\\(...\\)` / `\\[...\\]` і маркери пропусків. */
  html: string;
  className?: string;
  /** Поточні вибрані значення пропусків (`{ subId: 'A' }`) для завдань `cloze`. */
  clozeValues?: Record<string, string>;
  /** Коллбек зміни вибраного варіанта в одному з пропусків. */
  onClozeChange?: (subId: string, value: string) => void;
  /** Структурований опис пропусків (використовується разом із маркерами `{{num}}`). */
  blanks?: ClozeBlank[];
}

interface ParsedClozeSelect {
  id: string;
  options: Array<{ value: string; label: string }>;
}

/** Регулярний вираз, що знаходить як одинарні (`\(`), так і подвійно екрановані (`\\(`) LaTeX-роздільники. */
const MATH_TOKEN_REGEX = /(\\\\[\s\S]*?\\\\\]|\\\\\([\s\S]*?\\\\\)|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;

/** Рендерить усі LaTeX-фрагменти всередині HTML-рядка за допомогою KaTeX. */
function renderLatexInsideHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  return rawHtml.replace(MATH_TOKEN_REGEX, (match) => {
    const isDisplay = match.startsWith('\\[') || match.startsWith('\\\\[');
    let inner = match;
    if (match.startsWith('\\\\(') || match.startsWith('\\\\[')) {
      inner = match.slice(3, -3);
    } else {
      inner = match.slice(2, -2);
    }
    try {
      return katex.renderToString(inner, {
        displayMode: isDisplay,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return match;
    }
  });
}

/** Витягує пари `(value, label)` зі спадкового HTML-тегу `<select>...</select>`. */
function parseClozeOptions(selectHtml: string): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [];
  const optionRegex = /<option\b[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi;
  let match: RegExpExecArray | null = optionRegex.exec(selectHtml);
  while (match) {
    const value = match[1];
    const label = match[2].replace(/<[^>]+>/g, '').trim();
    if (value !== '') {
      options.push({ value, label });
    }
    match = optionRegex.exec(selectHtml);
  }
  return options;
}

type Segment =
  | { kind: 'html'; content: string }
  | { kind: 'select'; select: ParsedClozeSelect };

const LEGACY_SELECT_REGEX = /<select\b[^>]*id="sel-([^"]+)"[^>]*>[\s\S]*?<\/select>/gi;
const PLACEHOLDER_REGEX = /\{\{(\d+)\}\}/g;

/**
 * Безпечно рендерить формули, HTML-форматування та інтерактивні випадаючі списки в тексті завдань і пояснень.
 */
export const MathHtml: React.FC<MathHtmlProps> = ({
  html,
  className,
  clozeValues,
  onClozeChange,
  blanks,
}) => {
  const segments = useMemo<Segment[]>(() => {
    if (!html) return [];

    // 1. Сучасний спосіб: заміна маркерів {{17}} за допомогою масиву blanks
    if (blanks && blanks.length > 0 && PLACEHOLDER_REGEX.test(html)) {
      PLACEHOLDER_REGEX.lastIndex = 0;
      const out: Segment[] = [];
      let lastIndex = 0;
      let match: RegExpExecArray | null = PLACEHOLDER_REGEX.exec(html);
      const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

      while (match) {
        if (match.index > lastIndex) {
          out.push({
            kind: 'html',
            content: renderLatexInsideHtml(html.slice(lastIndex, match.index)),
          });
        }
        const num = parseInt(match[1], 10);
        const blank = blanks.find((b) => b.num === num);
        if (blank) {
          out.push({
            kind: 'select',
            select: {
              id: blank.id,
              options: blank.opts.map((opt, idx) => ({
                value: letters[idx] ?? String(idx + 1),
                label: opt,
              })),
            },
          });
        } else {
          out.push({ kind: 'html', content: match[0] });
        }
        lastIndex = match.index + match[0].length;
        match = PLACEHOLDER_REGEX.exec(html);
      }

      if (lastIndex < html.length) {
        out.push({
          kind: 'html',
          content: renderLatexInsideHtml(html.slice(lastIndex)),
        });
      }
      return out;
    }

    // 2. Спадковий спосіб: розбір тегів <select id="sel-..."> із текстів демонстраційних варіантів
    if (LEGACY_SELECT_REGEX.test(html)) {
      LEGACY_SELECT_REGEX.lastIndex = 0;
      const out: Segment[] = [];
      let lastIndex = 0;
      let match: RegExpExecArray | null = LEGACY_SELECT_REGEX.exec(html);
      while (match) {
        if (match.index > lastIndex) {
          out.push({
            kind: 'html',
            content: renderLatexInsideHtml(html.slice(lastIndex, match.index)),
          });
        }
        out.push({
          kind: 'select',
          select: {
            id: match[1],
            options: parseClozeOptions(match[0]),
          },
        });
        lastIndex = match.index + match[0].length;
        match = LEGACY_SELECT_REGEX.exec(html);
      }
      if (lastIndex < html.length) {
        out.push({
          kind: 'html',
          content: renderLatexInsideHtml(html.slice(lastIndex)),
        });
      }
      return out;
    }

    return [{ kind: 'html', content: renderLatexInsideHtml(html) }];
  }, [html, blanks]);

  if (segments.length === 1 && segments[0].kind === 'html') {
    return (
      <span
        className={className}
        dangerouslySetInnerHTML={{ __html: segments[0].content }}
      />
    );
  }

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'html') {
          return <span key={idx} dangerouslySetInnerHTML={{ __html: seg.content }} />;
        }
        const currentValue = clozeValues?.[seg.select.id] ?? '';
        return (
          <select
            key={seg.select.id}
            className="cloze-select"
            id={`sel-${seg.select.id}`}
            value={currentValue}
            onChange={(e) => onClozeChange?.(seg.select.id, e.target.value)}
          >
            <option value="" disabled />
            {seg.select.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        );
      })}
    </span>
  );
};
