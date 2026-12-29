/**
 * @fileoverview Екран 20-хвилинної перерви між 1-м і 2-м блоками в режимі повного НМТ (`BreakScreen`).
 */

import React from 'react';
import { formatMs } from '../../trainer';

interface BreakScreenProps {
  breakTimeLeftSeconds: number;
  isBreakReady: boolean;
  onSkipBreak: () => void;
  onStartBlock2: () => void;
}

/** Відображає таймер перерви, правила поведінки та кнопку переходу до 2-го блоку. */
export const BreakScreen: React.FC<BreakScreenProps> = ({
  breakTimeLeftSeconds,
  isBreakReady,
  onSkipBreak,
  onStartBlock2,
}) => {
  return (
    <div id="screen-break" className="overlay-screen">
      <div
        className="prestart-box"
        style={{
          background: '#fff',
          borderColor: 'var(--border-color)',
          width: '100%',
          maxWidth: 600,
          padding: '20px 30px',
          margin: '0 auto',
          textAlign: 'center',
        }}
      >
        <h2
          style={{
            color: 'var(--primary-red)',
            marginTop: 0,
            marginBottom: 10,
            fontSize: 24,
          }}
        >
          ПЕРЕРВА
        </h2>

        <div
          style={{
            fontSize: 48,
            fontWeight: 'bold',
            margin: '10px 0',
            fontVariantNumeric: 'tabular-nums',
          }}
          id="break-timer"
        >
          {formatMs(breakTimeLeftSeconds)}
        </div>

        <p
          style={{
            fontSize: 14,
            lineHeight: 1.4,
            color: '#28a745',
            fontWeight: 'bold',
            background: '#eafaf1',
            padding: 8,
            margin: '10px 0',
            borderRadius: 4,
          }}
        >
          Ваші відповіді до першого предметного блоку успішно збережені!
        </p>

        <div
          style={{
            fontSize: 13,
            lineHeight: 1.4,
            textAlign: 'left',
            background: '#f9f9f9',
            padding: 15,
            borderLeft: '4px solid var(--primary-red)',
            marginBottom: 15,
            borderRadius: 4,
          }}
        >
          <b>Під час перерви ДОЗВОЛЯЄТЬСЯ:</b>
          <br />
          • Залишити своє робоче місце та вийти з аудиторії у кімнату відпочинку.
          <br />
          • Скористатися вбиральнею, випити води та перекусити.
          <br />
          <br />
          <b>СУВОРО ЗАБОРОНЯЄТЬСЯ:</b>
          <br />
          • Користуватися мобільними телефонами, смарт-годинниками чи іншими гаджетами.
          <br />
          • Спілкуватися з іншими учасниками щодо завдань тесту.
          <br />
          • Залишати територію тимчасового екзаменаційного центру.
        </div>

        <p
          style={{
            fontSize: 13,
            color: 'var(--primary-red)',
            marginBottom: 15,
            fontWeight: 600,
          }}
        >
          Наголошуємо, що повертатися до завдань першого блоку після завершення перерви неможливо!
        </p>

        {isBreakReady ? (
          <button
            id="btn-start-block2"
            type="button"
            className="big-btn"
            style={{ width: '100%', padding: 10, fontSize: 16 }}
            onClick={onStartBlock2}
          >
            Розпочати другий блок ➔
          </button>
        ) : (
          <>
            <p id="break-wait-msg" style={{ fontSize: 13, color: '#888', margin: '10px 0 0 0' }}>
              Кнопка продовження з&apos;явиться автоматично по завершенню часу.
            </p>
            <button
              type="button"
              onClick={onSkipBreak}
              style={{
                marginTop: 10,
                background: 'transparent',
                border: '1px solid #ccc',
                color: '#888',
                padding: '4px 10px',
                cursor: 'pointer',
                borderRadius: 4,
                fontSize: 11,
              }}
            >
              Пропустити
            </button>
          </>
        )}
      </div>
    </div>
  );
};
