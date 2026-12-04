/**
 * Музыка (план звука 4 декабря 2026, п. 3, вариант Б; решение владельца 4 декабря 2026, сообщение 2, п. 5) — без файлов, кодом (WebAudio), как звуки.
 *
 * Секвенсор из трёх голосов: бас, аккорды, мелодия. Ноты — пентатоника от тоники темы, поэтому любые сочетания звучат согласно. Тема — петля из `music.bars` тактов по 4 доли;
 * рисунок мелодии и баса задаётся зерном темы (одинаковый при каждом запуске). Тоника, темп, тембр и зерно каждой темы (меню и 15 глав) — таблица `music.themes` в `config.ts`.
 * Ноты планируются на `music.aheadSec` вперёд таймером страницы: работа идёт в звуковом потоке браузера, кадры игры не нагружает.
 * Тишина: громкость «Музыка» 0 %, пауза площадки (общий звук остановлен), скрытая вкладка. На волне с боссом темп × `music.bossTempoMul`; на паузе, в «Улучшениях» и на экране конца — тише (× `music.duckMul`).
 */
import { CONFIG } from './config';
import { sfx } from './sound';

type ThemeId = 'menu' | number;

interface Theme {
  /** Тоника, герц. */
  root: number;
  /** Темп, долей в минуту. */
  bpm: number;
  /** Тембр мелодии. */
  wave: OscillatorType;
  /** Зерно рисунка. */
  seed: number;
}

/** Пентатоника (полутоны от тоники) на две октавы. */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
/** Аккорды петли по тактам (ступень пентатоники для баса и аккорда): I – vi – IV – V в пентатонике. */
const PROGRESSION = [0, 4, 3, 1];

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    s ^= s >>> 13;
    return (s >>> 0) / 4294967296;
  };
}

const freq = (root: number, semis: number): number => root * Math.pow(2, semis / 12);

interface Pattern {
  /** На каждую восьмую: индекс ступени мелодии или −1 (пауза). */
  melody: number[];
}

class Music {
  private theme: Theme | null = null;
  private themeId: ThemeId | null = null;
  private pattern: Pattern | null = null;
  /** Номер следующей восьмой и время её начала (время аудио). */
  private step = 0;
  private nextAt = 0;
  private timer: number | null = null;
  private boss = false;
  private ducked = false;
  /** Сколько нот запланировано (для проверок). */
  scheduled = 0;

  /** Включить тему: 'menu' — меню, число — глава (1–15). Та же тема — ничего не меняется. */
  play(id: ThemeId): void {
    if (this.themeId === id) return;
    const table = CONFIG.music.themes;
    const t = id === 'menu' ? table.menu : table.chapters[Math.max(0, Math.min(table.chapters.length - 1, id - 1))];
    this.themeId = id;
    this.theme = t;
    this.pattern = this.makePattern(t);
    this.step = 0;
    this.nextAt = 0;
    this.boss = false;
    this.ducked = false;
    this.applyGain();
    if (this.timer === null) this.timer = window.setInterval(() => this.tick(), CONFIG.music.tickMs);
  }

  /** Волна с боссом: темп выше. */
  setBoss(on: boolean): void {
    this.boss = on;
  }

  /** Тише (пауза, «Улучшения», экран конца) или обычно. */
  duck(on: boolean): void {
    if (this.ducked === on) return;
    this.ducked = on;
    this.applyGain();
  }

  /** Сейчас звучащая тема (для проверок). */
  get current(): string | null {
    return this.themeId === null ? null : String(this.themeId);
  }

  get isDucked(): boolean {
    return this.ducked;
  }

  /** Громкость музыки по ползунку и приглушению. */
  applyGain(): void {
    sfx.setMusicGain(this.ducked ? CONFIG.music.duckMul : 1);
  }

  private makePattern(t: Theme): Pattern {
    const r = rng(t.seed);
    const bars = CONFIG.music.bars;
    const melody: number[] = [];
    let deg = 5;
    for (let i = 0; i < bars * 8; i++) {
      // каждая восьмая: пауза с долей music.restShare, иначе шаг на соседнюю ступень (−2…+2), в пределах верхней октавы
      if (r() < CONFIG.music.restShare) {
        melody.push(-1);
        continue;
      }
      deg = Math.max(3, Math.min(PENTA.length - 1, deg + Math.round((r() - 0.5) * 4)));
      melody.push(deg);
    }
    // первая и последняя четверть фразы повторяют начало: петля узнаётся
    for (let i = 0; i < 8; i++) melody[bars * 4 + i] = melody[i];
    return { melody };
  }

  private tick(): void {
    const audio = sfx.musicAudio();
    const t = this.theme;
    const p = this.pattern;
    if (!audio || !t || !p) return;
    const { ctx, bus } = audio;
    // тишина: 0 %, пауза площадки, скрытая вкладка — ноты не планируются (в фоне таймер редкий, ноты собрались бы пачкой)
    if (sfx.musicMuted || ctx.state !== 'running' || document.hidden) {
      this.nextAt = 0;
      return;
    }
    const now = ctx.currentTime;
    if (this.nextAt < now) this.nextAt = now + 0.05;
    const eighth = 30 / (t.bpm * (this.boss ? CONFIG.music.bossTempoMul : 1));
    const bars = CONFIG.music.bars;
    while (this.nextAt < now + CONFIG.music.aheadSec) {
      const i = this.step % (bars * 8);
      const bar = Math.floor(i / 8);
      const chordDeg = PROGRESSION[bar % PROGRESSION.length];
      const at = this.nextAt;
      // бас — на первую и третью доли такта
      if (i % 4 === 0) this.note(ctx, bus, freq(t.root / 2, PENTA[chordDeg] + (i % 8 === 4 ? 7 : 0)), at, eighth * 3.6, 'triangle', CONFIG.music.bassGain);
      // аккорд — на первую долю такта, держится такт
      if (i % 8 === 0) for (const d of [0, 2, 4]) this.note(ctx, bus, freq(t.root, PENTA[Math.min(PENTA.length - 1, chordDeg + d)]), at, eighth * 7.6, 'sine', CONFIG.music.padGain);
      const m = p.melody[i];
      if (m >= 0) this.note(ctx, bus, freq(t.root, PENTA[m]), at, eighth * 0.9, t.wave, CONFIG.music.leadGain);
      this.nextAt += eighth;
      this.step++;
    }
  }

  private note(ctx: AudioContext, bus: AudioNode, hz: number, at: number, dur: number, type: OscillatorType, gain: number): void {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.03, dur / 4));
    amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(amp).connect(bus);
    osc.start(at);
    osc.stop(at + dur + 0.02);
    this.scheduled++;
  }
}

export const music = new Music();

/** Тема главы для уровня (по два уровня на главу). */
export function chapterOfLevel(level: number): number {
  return Math.max(1, Math.ceil(level / 2));
}
