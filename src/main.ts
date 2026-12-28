import './compat';
import Phaser from 'phaser';
import { COLOR } from './atomParts';
import { initCloud } from './cloud';
import { CONFIG } from './config';
import { ART_SHEET, QA_MODE, QA_NORENDER, TREE_MOCK } from './debug';
import { dropPixelCopies, keepRunning } from './engine';
import { t } from './i18n';
import { getLang, setLang } from './lang';
import { loadFonts } from './look/fonts';
import { sharpen } from './look/sharp';
import { startInMenu } from './progress';
import { initSdk, onGameHold, sdkReady } from './sdk';
import { settleUnfinished } from './unfinished';
import { sfx } from './sound';
import { AlmanacScene } from './scenes/AlmanacScene';
import { GameScene } from './scenes/GameScene';
import { LevelsScene } from './scenes/LevelsScene';
import { ArtSheetScene } from './qaArtSheet';
import { TreeMockScene } from './qaTreeMock';
import { MenuScene } from './scenes/MenuScene';
import { UpgradesScene } from './scenes/UpgradesScene';
import { installFontAudit } from './qaFonts';

async function boot(): Promise<void> {
  // SDK площадки подключается до создания игры: язык берётся из него при запуске (требование 2.14), `LoadingAPI.ready()` — когда игра нарисована (1.19.2)
  await initSdk();
  // Облачное сохранение: прогресс с другого устройства — до засчитывания прерванных попыток и до меню
  await initCloud();

  // Шрифты нужны до первой надписи: движок рисует её один раз тем, что есть
  await loadFonts();

  // Язык страницы (для тега <html lang> и заголовка вкладки)
  setLang(getLang());
  document.title = t('gameTitle');
  const rotateText = document.getElementById('rotate-text');
  if (rotateText) rotateText.textContent = t('rotatePhone');
  // Прерванные попытки (этап 9, раздел 2.2): игру закрыли посреди попытки — запись с границы волны засчитывается сейчас, до меню (очки ДНК в меню уже с ними); строка итога — на языке этого запуска
  settleUnfinished();

  // Режим проверки (?qa&canvas, только в тестовой сборке и dev): рисовать через canvas вместо WebGL — на слабом контейнере без видеокарты
  // это втрое быстрее, бот баланса замеряет партии быстрее. В игровой сборке параметр не работает.
  const useCanvas = QA_MODE && new URLSearchParams(window.location.search).has('canvas');

  const game = new Phaser.Game({
    type: useCanvas ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'game',
    width: CONFIG.screen.width,
    height: CONFIG.screen.height,
    // Цвет вокруг карты и под всеми экранами. Сценам свой фон камеры не задавать: это ещё один полный экран закраски каждый кадр
    backgroundColor: COLOR.night,
    scale: {
      // FIT: игровой экран целиком помещается на любом устройстве, пропорции 16:9 сохраняются
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // Несколько одновременных касаний — нужны два пальца для приближения карты (щипок)
    input: { activePointers: 3 },
    // Пока в игре нет звуков (этап 3), звуковую систему не запускаем: иначе браузер пишет в консоль
    // предупреждение «AudioContext was not allowed to start». На этапе 3 эту строку уберём.
    audio: { noAudio: true },
    render: { antialias: true, powerPreference: 'high-performance' },
    // Эффекты движка (размытие, свечение и другие) игра не использует. Без них запуск быстрее: не собираются 14 шейдеров и не заводятся около 70 запасных картинок в памяти видеокарты
    disablePreFX: true,
    disablePostFX: true,
    // Боты без рисования (?qa&norender): цикл кадров по таймеру (не по requestAnimationFrame), до 120 кадров в секунду
    ...(QA_NORENDER ? { fps: { target: 120, forceSetTimeOut: true } } : {}),
    banner: false,
    // Первая сцена в списке запускается сама: меню или, при адресе с `?level=N` (и в режиме проверки без `&menu`), сразу партия
    scene: ART_SHEET || TREE_MOCK ? [] : startInMenu() ? [MenuScene, LevelsScene, GameScene, UpgradesScene, AlmanacScene] : [GameScene, MenuScene, LevelsScene, UpgradesScene, AlmanacScene],
  });

  keepRunning(game);
  dropPixelCopies(game);

  // Холст плотнее на больших экранах: кадр не растягивается браузером
  game.events.once(Phaser.Core.Events.READY, () => sharpen(game));

  // Перечень надписей с размерами шрифта для проверок (только `?qa`; этап 8, п. 1)
  installFontAudit(game);

  // Лист образцов пилота этапа 8 (только `?qa&artsheet`): в игровой сборке ART_SHEET всегда false, и сцена вместе с файлом qaArtSheet.ts в неё не попадает
  if (ART_SHEET) game.scene.add('ArtSheet', ArtSheetScene, true);
  // Макет радиального древа (только `?qa&treemock`): в игровой сборке TREE_MOCK всегда false
  if (TREE_MOCK) game.scene.add('TreeMock', TreeMockScene, true);

  // Площадка: `LoadingAPI.ready()` после второго шага цикла (меню нарисовано и принимает ввод); пауза и возобновление (требование 1.3) и реклама глушат и возвращают звук, пауза ставит партию на паузу
  let steps = 0;
  game.events.on(Phaser.Core.Events.STEP, function onStep() {
    // пока первая сцена загружает картинки, меню ещё нет
    if (game.scene.getScenes(true).length === 0 || ++steps < 2) return;
    game.events.off(Phaser.Core.Events.STEP, onStep);
    sdkReady();
  });
  // остановка площадкой — пауза (`game_api_pause`) или открытая реклама: звук молчит, партия на паузе; когда закрылось всё — звук возвращается, пауза площадки снимается
  onGameHold((held) => {
    sfx.setSuspended(held);
    if (!game.scene.isActive('Game')) return;
    const scene = game.scene.getScene('Game') as GameScene;
    if (held) scene.pauseByPlatform();
    else scene.resumeByPlatform();
  });

  // Меню браузера («Сохранить картинку» и т. п.) по правой кнопке и долгому нажатию — нигде в игре (требование площадки 1.6.1); сам экран партии отключает его и без этого
  window.addEventListener('contextmenu', (event) => event.preventDefault());

  // Поворот телефона и смена размера окна. Phaser иногда уже знает новый размер страницы, но не
  // перестраивает поле (так было при повороте телефона в эмуляции), поэтому перестраиваем сами:
  // несколько раз с небольшими паузами, потому что браузер обновляет размеры не мгновенно.
  let refitTimers: number[] = [];
  const refit = (): void => {
    game.scale.getParentBounds();
    game.scale.refresh();
  };
  const refitSoon = (): void => {
    refitTimers.forEach((id) => window.clearTimeout(id));
    refitTimers = [0, 150, 500].map((ms) => window.setTimeout(refit, ms));
  };
  window.addEventListener('resize', refitSoon);
  window.addEventListener('orientationchange', refitSoon);
  window.visualViewport?.addEventListener('resize', refitSoon);
}

void boot();
