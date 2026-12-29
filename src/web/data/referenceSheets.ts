/**
 * @fileoverview Реєстр офіційних PDF-файлів довідкових матеріалів із папки `/data/dodmats/`.
 *
 * Замість текстового перепису формул використовує оригінальні PDF-документи НМТ/ЗНО
 * з математики, фізики та хімії. Імпорт із суфіксом `?url` дозволяє Vite коректно
 * обслуговувати файли в dev-режимі та копіювати їх у `dist/assets/` під час продакшн-збірки.
 */

import type { ReferenceSubject } from '../../trainer';
import mathPdfUrl from '../../../data/dodmats/math.pdf?url';
import phyPdfUrl from '../../../data/dodmats/phy.pdf?url';
import chePdfUrl from '../../../data/dodmats/che.pdf?url';

/** Опис одного PDF-довідника для модального вікна `ReferenceModal`. */
export interface ReferencePdfSheet {
  /** Код предмета (`'math' | 'phy' | 'che'`). */
  subject: ReferenceSubject;
  /** Заголовок у верхній панелі модального вікна. */
  heading: string;
  /** Ім'я файлу при завантаженні користувачем. */
  fileName: string;
  /** Кількість сторінок у PDF (для довідки та документації). */
  pages: number;
  /** URL до PDF-ресурсу, сформований збирачем Vite. */
  pdfUrl: string;
}

/**
 * Словник PDF-довідників для вкладок «Довідкові матеріали» у верхній навігації.
 * Для додавання або оновлення довідника достатньо замінити відповідний `.pdf`-файл у `/data/dodmats/`.
 */
export const REFERENCE_SHEETS: Record<ReferenceSubject, ReferencePdfSheet> = {
  math: {
    subject: 'math',
    heading: 'Довідкові матеріали — Математика',
    fileName: 'dovidkovi-materialy-math.pdf',
    pages: 3,
    pdfUrl: mathPdfUrl,
  },
  phy: {
    subject: 'phy',
    heading: 'Довідкові матеріали — Фізика',
    fileName: 'dovidkovi-materialy-phy.pdf',
    pages: 4,
    pdfUrl: phyPdfUrl,
  },
  che: {
    subject: 'che',
    heading: 'Довідкові матеріали — Хімія',
    fileName: 'dovidkovi-materialy-che.pdf',
    pages: 3,
    pdfUrl: chePdfUrl,
  },
};
