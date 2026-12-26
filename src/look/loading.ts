import type Phaser from 'phaser';
import { CONFIG } from '../config';

const { width: W, height: H } = CONFIG.screen;
const PILL = { w: 300, h: 44, pad: 5 };

/** Загрузка картинок: пилюля посреди экрана наполняется светом. Если загружать нечего (всё уже в памяти), не появляется. Вызывать в `preload` после постановки файлов в очередь. */
export function loadingPill(scene: Phaser.Scene): void {
  if (scene.load.list.size === 0) return;
  const g = scene.add.graphics();
  const [x, y] = [(W - PILL.w) / 2, (H - PILL.h) / 2];
  const draw = (share: number): void => {
    const [w, h] = [PILL.w - PILL.pad * 2, PILL.h - PILL.pad * 2];
    const fill = h + (w - h) * share;
    g.clear();
    g.fillStyle(0x0a1230, 1).fillRoundedRect(x, y, PILL.w, PILL.h, PILL.h / 2);
    g.lineStyle(2, 0xffcf8a, 0.85).strokeRoundedRect(x, y, PILL.w, PILL.h, PILL.h / 2);
    g.fillStyle(0x2f74ff, 1).fillRoundedRect(x + PILL.pad, y + PILL.pad, fill, h, h / 2);
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(x + PILL.pad + 10, y + PILL.pad + 5, Math.max(6, fill - 20), 6, 3);
  };
  draw(0);
  scene.load.on('progress', draw);
  scene.load.once('complete', () => {
    scene.load.off('progress', draw);
    g.destroy();
  });
}
