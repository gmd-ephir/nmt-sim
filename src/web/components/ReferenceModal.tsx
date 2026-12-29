/**
 * @fileoverview Модальне вікно перегляду PDF-довідкових матеріалів (`ReferenceModal`) із масштабуванням.
 *
 * Відображає оригінальні PDF-файли з `/data/dodmats/` (Математика, Фізика, Хімія)
 * через вбудований PDF-переглядач браузера з передачею масштабу `#zoom=...` та можливістю завантаження.
 */

import React from 'react';
import type { ReferenceSubject } from '../../trainer';
import { useNmtWebConfig } from '../config';
import { REFERENCE_SHEETS } from '../data/referenceSheets';

interface ReferenceModalProps {
  /** Вибраний довідковий предмет (`'math' | 'phy' | 'che'`) або `null`, якщо вікно закрите. */
  subject: ReferenceSubject | null;
  /** Поточний коефіцієнт масштабування (0.5 .. 3). */
  zoom: number;
  /** Змінює масштаб перегляду PDF на вказаний крок (`+0.25` або `-0.25`). */
  onZoom: (delta: number) => void;
  /** Закриває модальне вікно та повертає користувача до тесту. */
  onClose: () => void;
}

/** Повноекранна модалка довідкових PDF-матеріалів з кнопками зуму `➕` / `➖` та завантаженням. */
export const ReferenceModal: React.FC<ReferenceModalProps> = ({
  subject,
  zoom,
  onZoom,
  onClose,
}) => {
  const config = useNmtWebConfig();
  if (!subject) return null;

  const baseSheet = REFERENCE_SHEETS[subject];
  const sheet = { ...baseSheet, ...(config.referenceSheets[subject] ?? {}) };
  const zoomPercent = Math.round(zoom * 100);
  const pdfSrc = `${sheet.pdfUrl}#zoom=${zoomPercent}&toolbar=1&navpanes=0`;

  return (
    <div id="reference-modal-overlay" className="modal-overlay" style={{ zIndex: 100005, padding: 0 }}>
      <div className="ref-modal-window">
        <div className="ref-modal-header">
          <h3 style={{ margin: 0, color: '#333', fontSize: 17 }}>{sheet.heading}</h3>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: '#666' }}>
              Масштаб ({zoomPercent}%):
            </span>
            <button
              type="button"
              onClick={() => onZoom(0.25)}
              style={{
                padding: '5px 12px',
                fontSize: 16,
                cursor: 'pointer',
                border: '1px solid #ccc',
                borderRadius: 4,
                background: 'white',
              }}
              title="Збільшити"
            >
              ➕
            </button>
            <button
              type="button"
              onClick={() => onZoom(-0.25)}
              style={{
                padding: '5px 12px',
                fontSize: 16,
                cursor: 'pointer',
                border: '1px solid #ccc',
                borderRadius: 4,
                background: 'white',
              }}
              title="Зменшити"
            >
              ➖
            </button>

            <a
              href={sheet.pdfUrl}
              download={sheet.fileName}
              style={{
                padding: '6px 12px',
                fontSize: 13,
                color: '#333',
                textDecoration: 'none',
                border: '1px solid #ccc',
                borderRadius: 4,
                background: 'white',
              }}
              title="Завантажити PDF-файл"
            >
              ⬇ Завантажити PDF
            </a>

            <button
              type="button"
              onClick={onClose}
              className="big-btn"
              style={{ width: 'auto', padding: '8px 16px', fontSize: 14 }}
            >
              Повернутися до тесту ➔
            </button>
          </div>
        </div>

        <div
          id="ref-scroll-container"
          style={{
            flex: 1,
            overflow: 'hidden',
            background: '#525659',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <iframe
            key={`${subject}-${zoomPercent}`}
            src={pdfSrc}
            title={sheet.heading}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              flex: 1,
              background: '#525659',
            }}
          />
        </div>
      </div>
    </div>
  );
};
