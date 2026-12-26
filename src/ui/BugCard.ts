import Phaser from 'phaser';
import { CONFIG } from '../config';
import { hasLook } from '../look/battleArt';
import { Book } from '../look/book';
import type { BugId } from '../look/bugArt';
import { fontOf } from '../look/fonts';
import { shieldImage } from '../look/signs';
import { SMALL_FONT, TEXT_COLORS } from '../theme';
import { cutPlate, GLASS } from './panelArt';
import type { Rect } from './TowerCard';

/** Что показывает карточка бактерии: рисунок, имя, правило со щитом (если есть) и строка Альманаха. */
export interface BugCardModel {
  id: BugId;
  name: string;
  line: string;
  rule: string;
}

const PIC_R = 38;
const PAD = 14;
const CLOSE_R = 22;
/** Зона касания крестика, как у карточки башни. */
const HIT = 80;
const WIDTH = 900;

/**
 * Карточка бактерии: открывается только нажатием на неё, сама не всплывает. Лежит там же, где карточка башни, над нижней панелью,
 * бой под ней идёт дальше. Нажатия мимо крестика проходят к карте.
 */
export class BugCard {
  private readonly items: Phaser.GameObjects.GameObject[] = [];
  private readonly book: Book;
  private readonly close: Rect = { x: 0, y: 0, w: HIT, h: HIT };
  private shown = false;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Нижний край карточки на экране. */
    private readonly bottom: number,
    private readonly depth: number,
    private readonly onClose: () => void,
  ) {
    this.book = new Book(scene);
  }

  get visible(): boolean {
    return this.shown;
  }

  /** Крестик на экране (для проверок). */
  get closeAt(): { x: number; y: number } | null {
    return this.shown ? { x: this.close.x, y: this.close.y } : null;
  }

  coversPoint(x: number, y: number): boolean {
    return this.shown && Math.abs(x - this.close.x) <= HIT / 2 && Math.abs(y - this.close.y) <= HIT / 2;
  }

  hide(): void {
    for (const item of this.items) item.destroy();
    this.items.length = 0;
    this.shown = false;
  }

  show(m: BugCardModel): void {
    this.hide();
    this.shown = true;
    const { scene, depth } = this;
    const left = (CONFIG.screen.width - WIDTH) / 2;
    const picX = left + PAD + CLOSE_R * 2 + 16 + PIC_R;
    const textX = picX + PIC_R + 24;
    const room = left + WIDTH - PAD - 6 - textX;
    const text = (str: string, size: number, color: string, bold: boolean, x = textX, wrap = room): Phaser.GameObjects.Text => {
      const item = scene.add
        .text(x, 0, str, { fontFamily: fontOf(scene), fontSize: `${size}px`, fontStyle: bold ? 'bold' : 'normal', color, stroke: TEXT_COLORS.stroke, strokeThickness: bold ? 4 : 0, resolution: 2, lineSpacing: 2 })
        .setWordWrapWidth(wrap)
        .setDepth(depth + 2);
      this.items.push(item);
      return item;
    };
    const name = text(m.name, 26, TEXT_COLORS.main, true);
    const rule = m.rule ? text(m.rule, 22, TEXT_COLORS.accent, false, textX + 34, room - 34) : null;
    const line = m.line ? text(m.line, SMALL_FONT, TEXT_COLORS.soft, false) : null;
    const content = name.height + (rule ? 4 + rule.height : 0) + (line ? 4 + line.height : 0);
    const h = Math.max(PIC_R * 2 + 24, content + 24);
    const top = this.bottom - h;
    const cy = top + h / 2;
    let y = cy - content / 2;
    name.setY(y);
    y += name.height + 4;
    if (rule) {
      rule.setY(y);
      const shield = shieldImage(scene).setDepth(depth + 2);
      shield.setScale(shield.scaleX * 0.86).setPosition(textX + 13, y + 14);
      this.items.push(shield);
      y += rule.height + 4;
    }
    line?.setY(y);

    const g = scene.add.graphics().setDepth(depth);
    cutPlate(g, left, top, WIDTH, h, 16, { fill: GLASS.bar, alpha: 0.95, line: GLASS.bronze });
    const closeX = left + PAD + CLOSE_R;
    g.fillStyle(GLASS.card, 1).fillCircle(closeX, cy, CLOSE_R);
    g.lineStyle(2, GLASS.bronze, 1).strokeCircle(closeX, cy, CLOSE_R);
    const cross = text('✕', 22, TEXT_COLORS.soft, true, closeX).setOrigin(0.5).setPosition(closeX, cy);
    const zone = scene.add.zone(closeX, cy, HIT, HIT).setDepth(depth + 3).setInteractive({ useHandCursor: true }).on('pointerdown', this.onClose);
    this.close.x = closeX;
    this.close.y = cy;
    this.items.push(g, cross, zone);
    if (hasLook(scene)) this.items.push(this.book.bug(m.id, PIC_R).setPosition(picX, cy).setDepth(depth + 2));
    this.book.update();
  }
}
