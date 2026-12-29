/**
 * @fileoverview Готова точка підключення тренажера як підпроєкту (`NmtTrainerRoot`).
 *
 * Дозволяє зовнішнім React/Vite-проєктам передати власні JSON-тести (масивом об'єктів,
 * через `import.meta.glob(...)` або у вигляді готового `TestCatalog`), конфігурацію рушія
 * та UI-параметри й одразу отримати повний оригінальний інтерфейс `/src/web/`.
 */

import React, { useEffect, useMemo } from 'react';
import {
  NmtTrainerEngine,
  createTestCatalog,
  extractTestsFromGlob,
} from '../trainer';
import type {
  ExamResults,
  TestCatalog,
  TestFormat,
  TrainerEngineOptions,
} from '../trainer';
import { NmtApp } from './NmtApp';
import type { NmtWebConfig } from './config';

/** Вхідні параметри готового вбудованого компонента `NmtTrainerRoot`. */
export interface NmtTrainerRootProps {
  /**
   * Масив JSON-тестів (формату `nmt-v1`, `math-v2` або `physics-v2`) чи готовий `TestCatalog`.
   * Можна поєднувати або замінювати параметром `globModules`.
   */
  tests?: unknown[] | TestCatalog;
  /**
   * Результат Vite `import.meta.glob('./path/*.json', { eager: true })`,
   * якщо батьківський проєкт хоче автоматично підхоплювати всі JSON-файли зі своєї папки.
   */
  globModules?: Record<string, unknown>;
  /**
   * Явний ідентифікатор схеми вхідних JSON-файлів (`'nmt-v1'`, `'math-v2'`, `'physics-v2'` або `'auto'`).
   * За замовчуванням `'auto'` — формат визначається автоматично.
   */
  format?: TestFormat;
  /** Необов'язковий префікс URL для відносних шляхів до зображень у тестах `math-v2` і `physics-v2`. */
  imageBaseUrl?: string;
  /** Тривалість тесту у хвилинах за замовчуванням (для `math-v2` і `physics-v2`, якщо не задано — 60 хв). */
  defaultDurationMinutes?: number;
  /** Налаштування рушія: тривалість блоків, стартовий екран, режим, початковий тест, античит. */
  options?: TrainerEngineOptions;
  /** Налаштування вигляду вебінтерфейсу `/src/web/` (назва, логотип, довідники, режими). */
  config?: NmtWebConfig;
  /** Коллбек, який викликається після завершення тесту з фінальними результатами. */
  onComplete?: (results: ExamResults) => void;
  /** Коллбек при натисканні «Вийти» у шапці або на екрані результатів. */
  onExit?: () => void;
}

function isTestCatalog(value: unknown): value is TestCatalog {
  return Boolean(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      'tests' in value &&
      'byId' in value &&
      'bySubject' in value,
  );
}

/**
 * Універсальний компонент для вбудовування тренажера НМТ у сторонні проєкти.
 * Автоматично створює `TestCatalog`, ініціалізує `NmtTrainerEngine`,
 * рендерить інтерфейс `/src/web/` і очищає таймери при розмонтуванні.
 */
export const NmtTrainerRoot: React.FC<NmtTrainerRootProps> = ({
  tests,
  globModules,
  format = 'auto',
  imageBaseUrl,
  defaultDurationMinutes,
  options,
  config,
  onComplete,
  onExit,
}) => {
  const catalog = useMemo<TestCatalog>(() => {
    if (isTestCatalog(tests)) {
      return tests;
    }
    const rawList: unknown[] = [];
    if (globModules) {
      rawList.push(...extractTestsFromGlob(globModules));
    }
    if (Array.isArray(tests)) {
      rawList.push(...tests);
    }
    return createTestCatalog(rawList, {
      format,
      imageBaseUrl,
      durationMinutes: defaultDurationMinutes,
    });
  }, [tests, globModules, format, imageBaseUrl, defaultDurationMinutes]);

  const engine = useMemo(() => {
    return new NmtTrainerEngine(catalog, options);
  }, [catalog, options]);

  useEffect(() => {
    return () => {
      engine.destroy();
    };
  }, [engine]);

  return (
    <NmtApp
      engine={engine}
      config={config}
      onComplete={onComplete}
      onExit={onExit}
    />
  );
};
