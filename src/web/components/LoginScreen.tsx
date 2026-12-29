/**
 * @fileoverview Стартовий екран входу (`LoginScreen`) із введенням ПІБ учасника.
 */

import React from 'react';

interface LoginScreenProps {
  /** Поточне значення поля ПІБ. */
  studentName: string;
  /** Повідомлення про помилку валідації ПІБ з рушія (`null`, якщо помилок немає). */
  nameError: string | null;
  onNameChange: (value: string) => void;
  onSubmit: () => void;
}

/** Перший екран тренажера: введення ПІБ та перехід до інструкції тестування. */
export const LoginScreen: React.FC<LoginScreenProps> = ({
  studentName,
  nameError,
  onNameChange,
  onSubmit,
}) => {
  return (
    <div id="screen-login" className="overlay-screen">
      <h1
        style={{
          color: 'var(--text-dark)',
          fontSize: 32,
          marginBottom: 20,
          textAlign: 'center',
          fontWeight: 'bold',
        }}
      >
        ПРОБНИЙ НАЦІОНАЛЬНИЙ МУЛЬТИПРЕДМЕТНИЙ ТЕСТ — 2026
      </h1>
      <p style={{ fontSize: 18, marginBottom: 20, color: '#555', textAlign: 'center' }}>
        Будь ласка, впишіть своє ПІБ для початку тестування.
      </p>

      {nameError && (
        <div
          id="name-error"
          style={{
            color: 'var(--primary-red)',
            fontSize: 15,
            marginBottom: 10,
            fontWeight: 'bold',
            maxWidth: 500,
          }}
        >
          {nameError}
        </div>
      )}

      <input
        type="text"
        id="student-name"
        className="name-input"
        placeholder="Прізвище Ім'я По батькові"
        autoComplete="off"
        value={studentName}
        onChange={(e) => onNameChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSubmit();
        }}
      />

      <button
        id="btn-to-prestart"
        type="button"
        className="big-btn"
        onClick={onSubmit}
      >
        Підтвердити
      </button>
    </div>
  );
};
