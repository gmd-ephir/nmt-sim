/**
 * @fileoverview Верхня шапка застосунку (`Header`) з логотипом тренажера НМТ, ПІБ учасника та меню виходу.
 */

import React, { useEffect, useRef, useState } from 'react';

interface HeaderProps {
  /** ПІБ учасника, введене на екрані входу. */
  studentName: string;
  /** Коллбек натискання кнопки «Вийти». */
  onLogout: () => void;
  /** Чи малювати товстішу нижню межу (використовується на екрані правил перед стартом). */
  showBottomBorder?: boolean;
}

/** Відображає логотип тренажера ліворуч та випадаюче меню користувача праворуч. */
export const Header: React.FC<HeaderProps> = ({
  studentName,
  onLogout,
  showBottomBorder = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Закриваємо меню виходу при кліку поза межами блоку ПІБ.
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  return (
    <div
      className="header"
      style={
        showBottomBorder
          ? {
              borderBottom: '2px solid #e0e0e0',
              background: 'white',
              position: 'relative',
              zIndex: 9999,
            }
          : undefined
      }
    >
      <div className="header-logo">
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 35,
            height: 35,
            borderRadius: 6,
            background: 'var(--primary-red)',
            color: '#fff',
            fontWeight: 700,
            fontSize: 13,
            flexShrink: 0,
          }}
        >
          НМТ
        </span>
        <span>Тренажер НМТ-2026</span>
      </div>

      <div
        ref={menuRef}
        className="header-user"
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        <span>{studentName}</span> ▼
        {menuOpen && (
          <div
            className="logout-menu"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onLogout();
            }}
          >
            Вийти
          </div>
        )}
      </div>
    </div>
  );
};
