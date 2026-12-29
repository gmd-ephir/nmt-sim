/**
 * @fileoverview Інформаційна плашка (`InfoPlashka`) з таймером, перемикачем ока та кнопкою завершення.
 */

import React from 'react';
import { formatHms } from '../../trainer';

interface InfoPlashkaProps {
  isPlashkaVisible: boolean;
  timeLeftSeconds: number;
  isTimerVisible: boolean;
  onHidePlashka: () => void;
  onToggleTimerVisibility: () => void;
  onOpenFinishModal: () => void;
}

/** Верхня сіра панель із нагадуванням «Зберегти відповідь», таймером і кнопкою завершення блоку/тесту. */
export const InfoPlashka: React.FC<InfoPlashkaProps> = ({
  isPlashkaVisible,
  timeLeftSeconds,
  isTimerVisible,
  onHidePlashka,
  onToggleTimerVisibility,
  onOpenFinishModal,
}) => {
  return (
    <div className="info-plashka-container" id="plashka-container">
      <div className="info-plashka">
        {isPlashkaVisible ? (
          <div className="info-text" id="plashka-text">
            <span style={{ color: 'var(--primary-red)' }}>Пробний НМТ-2026</span> обмежений у часі. Таймер праворуч показує, скільки хвилин залишилося до кінця роботи. Вибравши відповідь, не забудьте натиснути &quot;Зберегти відповідь&quot;.{' '}
            <a
              href="#hide"
              className="hide-link"
              id="hide-plashka-btn"
              onClick={(e) => {
                e.preventDefault();
                onHidePlashka();
              }}
            >
              Сховати
            </a>
          </div>
        ) : (
          <div />
        )}

        <div className="timer-controls">
          <button type="button" className="btn-finish" onClick={onOpenFinishModal}>
            Завершити роботу над тестом
          </button>

          {isTimerVisible && (
            <div
              className="timer-display"
              id="main-timer"
              style={{
                color: timeLeftSeconds <= 600 ? 'var(--primary-red)' : 'rgb(51, 51, 51)',
              }}
            >
              {formatHms(timeLeftSeconds)}
            </div>
          )}

          <button
            type="button"
            className="btn-eye"
            id="toggle-timer-btn"
            title="Сховати/Показати таймер"
            onClick={onToggleTimerVisibility}
          >
            {isTimerVisible ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
