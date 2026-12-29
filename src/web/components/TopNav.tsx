/**
 * @fileoverview Верхня навігаційна панель (`TopNav`) під час тестування:
 * вкладки «Іспит», «Довідкові матеріали» (Математика / Фізика / Хімія) та «Інструкція».
 */

import React from 'react';
import type { NavView, ReferenceSubject } from '../../trainer';
import { useNmtWebConfig } from '../config';

interface TopNavProps {
  navView: NavView;
  activeReference: ReferenceSubject | null;
  onSelectNav: (view: NavView) => void;
  onOpenReference: (subj: ReferenceSubject) => void;
}

const REFERENCE_TABS: Array<{ id: string; subject: ReferenceSubject; label: string }> = [
  { id: 'ref-math', subject: 'math', label: 'Математика: довідкові матеріали' },
  { id: 'ref-physics', subject: 'phy', label: 'Фізика: довідкові матеріали' },
  { id: 'ref-chemistry', subject: 'che', label: 'Хімія: довідкові матеріали' },
];

/** Панель вкладок швидкого доступу до тесту, довідників та інструкції. */
export const TopNav: React.FC<TopNavProps> = ({
  navView,
  activeReference,
  onSelectNav,
  onOpenReference,
}) => {
  const { showReferenceMaterials } = useNmtWebConfig();

  const visibleRefs =
    showReferenceMaterials === false
      ? []
      : Array.isArray(showReferenceMaterials)
        ? REFERENCE_TABS.filter((tab) => showReferenceMaterials.includes(tab.subject))
        : REFERENCE_TABS;

  return (
    <div className="top-nav">
      <a
        id="nav-exam"
        className={navView === 'exam' && !activeReference ? 'active' : ''}
        onClick={() => onSelectNav('exam')}
      >
        Іспит
      </a>
      {visibleRefs.map((tab) => (
        <a key={tab.id} id={tab.id} onClick={() => onOpenReference(tab.subject)}>
          {tab.label}
        </a>
      ))}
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
