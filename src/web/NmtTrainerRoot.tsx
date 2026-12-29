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
  TrainerEngineOptions,
} from '../trainer';
import { NmtApp } from './NmtApp';
import type { NmtWebConfig } from './config';

/** Вхідні параметри готового вбудованого компонента `NmtTrainerRoot`. */
export interface NmtTrainerRootProps {
  /**
   * Масив JSON-тестів (сирих об'єктів у форматі `/data/test.schema.json`) або готовий `TestCatalog`.
   * Можна поєднувати або замінювати параметром `globModules`.
   */
  tests?: unknown[] | TestCatalog;
  /**
   * Результат Vite `import.meta.glob('./path/*.json', { eager: true })`,
   * якщо батьківський проєкт хоче автоматично підхоплювати всі JSON-файли зі своєї папки.
   */
  globModules?: Record<string, unknown>;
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
    return createTestCatalog(rawList);
  }, [tests, globModules]);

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
