/**
 * @fileoverview Екран «Вступні випробування» (`PrestartScreen`) з поточною датою та часом старту.
 */

import React from 'react';

interface PrestartScreenProps {
  onNext: () => void;
}

/** Проміжний екран підтвердження перед вибором предмета або варіанта тесту. */
export const PrestartScreen: React.FC<PrestartScreenProps> = ({ onNext }) => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');

  return (
    <div id="screen-prestart" className="overlay-screen">
      <div className="prestart-box">
        <div className="prestart-header">Вступні випробування</div>
        <div className="test-row">
          <div id="nmt-date-display" style={{ fontSize: 18, fontWeight: 'bold', color: '#333' }}>
            НМТ, {dd}.{mm}.{yyyy} РОКУ, ЧАС ПОЧАТКУ: {hh}:{min}
          </div>
          <button id="btn-to-rules" type="button" className="big-btn" onClick={onNext}>
            ПЕРЕЙТИ ДО ТЕСТУ
          </button>
        </div>
      </div>
    </div>
  );
};
