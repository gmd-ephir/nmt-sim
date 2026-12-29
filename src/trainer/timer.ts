/**
 * @fileoverview Стійкий до дрейфу таймер зворотного відліку та форматувальники часу.
 *
 * Відлік рахується від абсолютного timestamp завершення (`Date.now() + duration`),
 * тому затримки інтервалів у фонових вкладках не спотворюють залишок часу.
 */

/** Форматує кількість секунд у формат `Г:ХХ:СС` (для основного таймера тесту). */
export function formatHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${h}:${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
}

/** Форматує кількість секунд у формат `ХХ:СС` (для таймера перерви). */
export function formatMs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
}

/**
 * Простий керований таймер зворотного відліку без прив'язки до DOM.
 */
export class CountdownTimer {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private endTimestamp = 0;

  /**
   * Запускає новий відлік часу, зупиняючи попередній (якщо він був активний).
   *
   * @param durationSeconds Тривалість у секундах.
   * @param onTick Коллбек що ~250 мс з актуальним залишком секунд.
   * @param onComplete Коллбек після досягнення нуля.
   */
  start(
    durationSeconds: number,
    onTick: (secondsLeft: number) => void,
    onComplete: () => void,
  ): void {
    this.stop();
    const safeSeconds = Math.max(0, Math.round(durationSeconds));
    this.endTimestamp = Date.now() + safeSeconds * 1000;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((this.endTimestamp - Date.now()) / 1000));
      onTick(remaining);
      if (remaining <= 0) {
        this.stop();
        onComplete();
      }
    };

    tick();
    this.intervalId = setInterval(tick, 250);
  }

  /** Зупиняє активний таймер і очищує інтервал. */
  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
