/**
 * @fileoverview Конфігурація оформлення та поведінки вебінтерфейсу `/src/web/` (`NmtWebConfig`).
 *
 * Дозволяє зовнішнім проєктам налаштовувати заголовки, логотип, доступні режими іспиту,
 * довідкові PDF-матеріали, водяні знаки та секцію пояснень без редагування компонентів UI.
 */

import React, { createContext, useContext } from 'react';
import type { ExamMode, ReferenceSubject } from '../trainer';
import type { ReferencePdfSheet } from './data/referenceSheets';

/** Параметри налаштування зовнішнього вигляду та модулів вебінтерфейсу `/src/web/`. */
export interface NmtWebConfig {
  /** Заголовок застосунку в шапці (`Header`). За замовчуванням: `'Тренажер НМТ-2026'`. */
  appTitle?: string;
  /** Короткий текст усередині червоного квадрата логотипа (`Header`). За замовчуванням: `'НМТ'`. */
  logoBadge?: string;
  /** Заголовок на екрані входу (`LoginScreen`). */
  loginTitle?: string;
  /** Підзаголовок на екрані входу (`LoginScreen`). */
  loginSubtitle?: string;
  /** Назва сесії в хлібних крихтах тесту (`TestInterface`). */
  breadcrumbTitle?: string;
  /** Назва тесту в прев'ю-правилах (`PreTestRulesScreen`). */
  preTestTitle?: string;
  /** Дозволені режими проходження (якщо масив із 1 елемента, перемикач режимів приховується). */
  allowedModes?: ExamMode[];
  /**
   * Відображення довідкових матеріалів у верхньому меню:
   * - `true`: усі 3 стандартні PDF (Математика, Фізика, Хімія);
   * - `false`: приховати всі довідники;
   * - `ReferenceSubject[]`: показати лише вказані предмети (напр. `['math']`).
   */
  showReferenceMaterials?: boolean | ReferenceSubject[];
  /** Перевизначення PDF-файлів чи заголовків довідкових матеріалів. */
  referenceSheets?: Partial<Record<ReferenceSubject, Partial<ReferencePdfSheet>>>;
  /** Показувати діагональні водяні знаки на білому фоні (`true` за замовчуванням). */
  showWatermarks?: boolean;
  /** Показувати кнопку «Обрати інший тест» на екрані результатів (`true` за замовчуванням). */
  showChooseAnotherTest?: boolean;
  /** Показувати блок «Пояснення» на екрані результатів (`true` за замовчуванням). */
  showExplanations?: boolean;
  /** Підпис кнопки виходу в меню користувача (`'Вийти'` за замовчуванням). */
  exitLabel?: string;
}

/** Значення конфігурації за замовчуванням (1-в-1 із оригінальним тренажером НМТ-2026). */
export const DEFAULT_NMT_WEB_CONFIG: Required<
  Omit<NmtWebConfig, 'referenceSheets'>
> & {
  referenceSheets: Partial<Record<ReferenceSubject, Partial<ReferencePdfSheet>>>;
} = {
  appTitle: 'Тренажер НМТ-2026',
  logoBadge: 'НМТ',
  loginTitle: 'ПРОБНИЙ НАЦІОНАЛЬНИЙ МУЛЬТИПРЕДМЕТНИЙ ТЕСТ — 2026',
  loginSubtitle: 'Будь ласка, впишіть своє ПІБ для початку тестування.',
  breadcrumbTitle: 'Пробний НМТ-2026',
  preTestTitle: 'Пробний НМТ-2026',
  allowedModes: ['full_nmt', 'single_subject'],
  showReferenceMaterials: true,
  referenceSheets: {},
  showWatermarks: true,
  showChooseAnotherTest: true,
  showExplanations: true,
  exitLabel: 'Вийти',
};

export type ResolvedNmtWebConfig = typeof DEFAULT_NMT_WEB_CONFIG;

/** Об'єднує користувацьку конфігурацію підпроєкту зі стандартними значеннями. */
export function resolveNmtWebConfig(config?: NmtWebConfig): ResolvedNmtWebConfig {
  if (!config) return DEFAULT_NMT_WEB_CONFIG;
  return {
    appTitle: config.appTitle ?? DEFAULT_NMT_WEB_CONFIG.appTitle,
    logoBadge: config.logoBadge ?? DEFAULT_NMT_WEB_CONFIG.logoBadge,
    loginTitle: config.loginTitle ?? DEFAULT_NMT_WEB_CONFIG.loginTitle,
    loginSubtitle: config.loginSubtitle ?? DEFAULT_NMT_WEB_CONFIG.loginSubtitle,
    breadcrumbTitle: config.breadcrumbTitle ?? DEFAULT_NMT_WEB_CONFIG.breadcrumbTitle,
    preTestTitle: config.preTestTitle ?? DEFAULT_NMT_WEB_CONFIG.preTestTitle,
    allowedModes:
      config.allowedModes && config.allowedModes.length > 0
        ? config.allowedModes
        : DEFAULT_NMT_WEB_CONFIG.allowedModes,
    showReferenceMaterials:
      config.showReferenceMaterials ?? DEFAULT_NMT_WEB_CONFIG.showReferenceMaterials,
    referenceSheets: config.referenceSheets ?? DEFAULT_NMT_WEB_CONFIG.referenceSheets,
    showWatermarks: config.showWatermarks ?? DEFAULT_NMT_WEB_CONFIG.showWatermarks,
    showChooseAnotherTest:
      config.showChooseAnotherTest ?? DEFAULT_NMT_WEB_CONFIG.showChooseAnotherTest,
    showExplanations:
      config.showExplanations ?? DEFAULT_NMT_WEB_CONFIG.showExplanations,
    exitLabel: config.exitLabel ?? DEFAULT_NMT_WEB_CONFIG.exitLabel,
  };
}

export const NmtWebConfigContext = createContext<ResolvedNmtWebConfig>(DEFAULT_NMT_WEB_CONFIG);

/** React-хук для отримання актуальної конфігурації вебінтерфейсу всередині `/src/web/`. */
export function useNmtWebConfig(): ResolvedNmtWebConfig {
  return useContext(NmtWebConfigContext);
}
