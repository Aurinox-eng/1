import Phaser from 'phaser';
import { TEXT_COLORS } from './theme';

/**
 * Числа боя: урон над бактерией и «+монеты». Буквы рисуются один раз в общую картинку, число складывается из готовых букв, смена числа ничего не рисует.
 * Надпись движка (`scene.add.text`) при каждой смене числа или цвета заново рисует буквы на холсте и отправляет картинку видеокарте: в плотном бою на скорости ×5 это было
 * до 80 картинок за кадр и больше четверти времени кадра (28 декабря 2026, `docs/performance.md`).
 *
 * Вид тот же, что у надписи движка: сначала обводка всех букв, поверх неё заливка всех букв. Поэтому у буквы два рисунка (обводка и белая заливка, её красит оттенок),
 * а строка из n букв состоит из трёх частей по n знаков: обводки, возврат к началу строки, заливки.
 */

/** Во сколько раз буквы в картинке крупнее, чем на поле (`resolution` прежней надписи). */
const DENSITY = 2;
/** Ширина картинки с буквами, пикселей. */
const SHEET_W = 512;
/** Коды знаков обводки и возврата: буква с номером i в наборе — это `OUTLINE + i` и `BACK + i` (область Юникода для своих знаков). */
const OUTLINE = 0xe000;
const BACK = 0xe400;
/** Знаки, которые нужны всегда; остальные дорисовываются, когда встретятся впервые. */
const DIGITS = '0123456789';

export interface NumberLook {
  family: string;
  /** Размер букв и толщина обводки, пикселей. */
  size: number;
  stroke: number;
}

type Glyph = Phaser.Types.GameObjects.BitmapText.BitmapFontCharacterData & { xAdvance: number };

/** Буквы одного шрифта в общей картинке. */
export class Letters {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly css: string;
  private readonly chars: string[] = [];
  private readonly glyphs: Record<number, Glyph> = {};

  constructor(
    scene: Phaser.Scene,
    readonly key: string,
    readonly look: NumberLook,
    private readonly metrics: Phaser.Types.GameObjects.Text.TextMetrics,
  ) {
    this.css = `bold ${look.size}px ${look.family}`;
    this.texture = scene.textures.createCanvas(key, SHEET_W, 1)!;
    this.texture.customData = { letters: this };
    const data = { font: key, size: look.size * DENSITY, lineHeight: metrics.fontSize * DENSITY, retroFont: false, chars: this.glyphs };
    scene.cache.bitmapFont.add(key, { data, texture: key, frame: null });
    this.need(DIGITS);
  }

  /** Строка движка для числа `text`: обводки, возврат, заливки. */
  line(text: string): string {
    this.need(text);
    const at = [...text].map((char) => this.chars.indexOf(char));
    return at.map((i) => String.fromCharCode(OUTLINE + i)).join('') + at.map((i) => String.fromCharCode(BACK + i)).join('') + text;
  }

  /** Дорисовывает буквы, которых в картинке ещё нет (вся картинка рисуется заново, это бывает несколько раз за игру). */
  private need(text: string): void {
    const fresh = [...new Set(text)].filter((char) => !this.chars.includes(char));
    if (fresh.length === 0) return;
    this.chars.push(...fresh);
    this.draw();
  }

  private draw(): void {
    const { stroke } = this.look;
    const { ascent, fontSize } = this.metrics;
    const { texture } = this;
    const c = texture.getContext();
    c.font = this.css;
    const width = (text: string): number => c.measureText(text).width;
    const own = this.chars.map(width);
    // вокруг буквы — место под обводку и пустая кромка, чтобы соседние буквы не просвечивали при уменьшении
    const pad = Math.ceil(stroke / 2) + 2;
    const h = Math.ceil(fontSize + pad * 2) * DENSITY;
    const cells: { x: number; y: number; w: number }[] = [];
    let [x, y] = [0, 0];
    for (const w of own.flatMap((advance) => Array<number>(2).fill(Math.ceil(advance + pad * 2) * DENSITY))) {
      if (x + w > SHEET_W) [x, y] = [0, y + h];
      cells.push({ x, y, w });
      x += w;
    }
    texture.setSize(SHEET_W, y + h);
    c.clearRect(0, 0, SHEET_W, y + h);
    c.font = this.css;
    c.textBaseline = 'alphabetic';
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = TEXT_COLORS.stroke;
    c.fillStyle = '#ffffff';
    for (const [i, char] of this.chars.entries()) {
      const code = char.charCodeAt(0);
      for (const [cell, put] of [[cells[i * 2], OUTLINE + i], [cells[i * 2 + 1], code]] as const) {
        c.setTransform(DENSITY, 0, 0, DENSITY, cell.x + pad * DENSITY, cell.y + pad * DENSITY);
        if (put === code) c.fillText(char, 0, ascent);
        else this.paintOutline(c, char, ascent);
        this.set(put, cell, h, -pad * DENSITY, own[i] * DENSITY, y + h);
      }
      this.set(BACK + i, { x: 0, y: 0, w: 0 }, 0, 0, -own[i] * DENSITY, y + h);
      for (const [j, before] of this.chars.entries()) {
        const kern = (width(before + char) - own[j] - own[i]) * DENSITY;
        if (Math.abs(kern) < 0.02) continue;
        this.glyphs[OUTLINE + i].kerning[OUTLINE + j] = kern;
        this.glyphs[BACK + i].kerning[BACK + j] = -kern;
        this.glyphs[code].kerning[before.charCodeAt(0)] = kern;
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    texture.refresh();
  }

  /** Обводка пустая внутри: гаснущее число полупрозрачно, и тёмная обводка под заливкой была бы видна. Край буквы обведён ещё раз тонко, чтобы между обводкой и заливкой не было щели. */
  private paintOutline(c: CanvasRenderingContext2D, char: string, ascent: number): void {
    c.lineWidth = this.look.stroke;
    c.strokeText(char, 0, ascent);
    c.globalCompositeOperation = 'destination-out';
    c.fillText(char, 0, ascent);
    c.globalCompositeOperation = 'source-over';
    c.lineWidth = 2 / DENSITY;
    c.strokeText(char, 0, ascent);
  }

  /** Знак с местом в картинке; прежний объект знака остаётся (на него ссылаются уже показанные числа). */
  private set(code: number, { x, y, w }: { x: number; y: number; w: number }, h: number, offset: number, xAdvance: number, sheetH: number): void {
    const place = { x, y, width: w, height: h, centerX: w / 2, centerY: h / 2, xOffset: offset, yOffset: offset, xAdvance, u0: x / SHEET_W, v0: y / sheetH, u1: (x + w) / SHEET_W, v1: (y + h) / sheetH };
    this.glyphs[code] = Object.assign(this.glyphs[code] ?? { data: {}, kerning: {} }, place);
  }
}

/** Буквы такого вида: рисуются при первом обращении, дальше общие для всех сцен. */
export function lettersOf(scene: Phaser.Scene, look: NumberLook): Letters {
  const probe = scene.make.text({ text: '0', style: { fontFamily: look.family, fontSize: `${look.size}px`, fontStyle: 'bold' } }, false);
  // Шрифт мог загрузиться позже первого боя. У запасного шрифта другая ширина нуля, значит и другой ключ: буквы нарисуются заново
  const key = `numbers-${look.size}-${look.stroke}-${probe.context.measureText('0').width.toFixed(2)}`;
  const letters = scene.textures.exists(key)
    ? (scene.textures.get(key).customData as { letters: Letters }).letters
    : new Letters(scene, key, look, probe.style.getTextMetrics() as Phaser.Types.GameObjects.Text.TextMetrics);
  probe.destroy();
  return letters;
}

/** Число из готовых букв. Место, размер и прозрачность — как у любой картинки. */
export class NumberText extends Phaser.GameObjects.BitmapText {
  /** Что показано сейчас. */
  shown = '';

  constructor(
    scene: Phaser.Scene,
    private readonly letters: Letters,
  ) {
    super(scene, 0, 0, letters.key, '', letters.look.size);
    this.setOrigin(0.5);
  }

  /** Новое число и цвет. Размер (`setScale`) задавать после: движок верно находит середину новой строки только в размере 1. */
  show(text: string, color: number): this {
    if (text !== this.shown) {
      this.shown = text;
      this.setScale(1).setText(this.letters.line(text));
      // оттенок красит только заливку, обводка остаётся своего цвета
      this.setCharacterTint(0, -1).setCharacterTint(0, text.length, false, 0xffffff);
    }
    return this.setTint(color);
  }
}
