/**
 * @fileoverview Верхня навігаційна панель (`TopNav`) під час тестування:
 * вкладки «Іспит», «Довідкові матеріали» (Математика / Фізика / Хімія) та «Інструкція».
 */

import React from 'react';
import type { NavView, ReferenceSubject } from '../../trainer';

interface TopNavProps {
  navView: NavView;
  activeReference: ReferenceSubject | null;
  onSelectNav: (view: NavView) => void;
  onOpenReference: (subj: ReferenceSubject) => void;
}

/** Панель вкладок швидкого доступу до тесту, довідників та інструкції. */
export const TopNav: React.FC<TopNavProps> = ({
  navView,
  activeReference,
  onSelectNav,
  onOpenReference,
}) => {
  return (
    <div className="top-nav">
      <a
        id="nav-exam"
        className={navView === 'exam' && !activeReference ? 'active' : ''}
        onClick={() => onSelectNav('exam')}
      >
        Іспит
      </a>
      <a id="ref-math" onClick={() => onOpenReference('math')}>
        Математика: довідкові матеріали
      </a>
      <a id="ref-physics" onClick={() => onOpenReference('phy')}>
        Фізика: довідкові матеріали
      </a>
      <a id="ref-chemistry" onClick={() => onOpenReference('che')}>
        Хімія: довідкові матеріали
      </a>
      <a
        id="nav-instruction"
        className={navView === 'instruction' && !activeReference ? 'active' : ''}
        onClick={() => onSelectNav('instruction')}
      >
        Інструкція
      </a>
    </div>
  );
};
