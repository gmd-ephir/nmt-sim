/**
 * @fileoverview Фонова сітка водяних знаків (`ID:XXXXX`) поверх інтерфейсу тестування.
 */

import React, { useMemo } from 'react';

interface WatermarksProps {
  /** Випадковий 5-значний ідентифікатор сесії, згенерований у рушії. */
  watermarkId: number;
}

/** Прозорий шар-сітка водяних знаків (`pointer-events: none`), що не перешкоджає клікам. */
export const Watermarks: React.FC<WatermarksProps> = ({ watermarkId }) => {
  const items = useMemo(() => Array.from({ length: 70 }, (_, idx) => idx), []);

  return (
    <div id="watermarks">
      {items.map((idx) => (
        <span key={idx} className="wm-text">
          ID:{watermarkId}
        </span>
      ))}
    </div>
  );
};
