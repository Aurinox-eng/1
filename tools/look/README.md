# Модели нового образа

Здесь лежат скрипты, которыми сняты картинки из `src/look/`. Все модели построены скриптами, чужих моделей и картинок нет. В игру скрипты не попадают.

## Что нужно
- Python 3.13 и пакеты `bpy==5.3.1` (Blender как модуль), `numpy`, `scipy`, `opencv-python-headless`, `fonttools`, `brotli`.
- Папка `/tmp/bl`: пути записаны в скриптах. Скопировать туда содержимое этой папки и создать в ней `venv`.
- Для логотипа: пакет `@fontsource/unbounded` из npm распаковать в `/tmp/fonts/x-unbounded/` и запустить `conv.py`.

## Порядок
Съёмка кладёт кадры в `/tmp/bl/out` и `/tmp/bl/frames`, скрипты `export_*` проявляют их и пишут WebP в указанную папку.

| Что | Съёмка | В файлы игры |
|---|---|---|
| Бактерия меню | `titan_final.py 1500 40 titan` | `export_menu.py src/look/menu titan` |
| Капсулы, клетки, кнопки | `menu_caps.py a 1.0 44` (`b`, `c`), `cells.py 1050 40`, `buttons.py play 1.0 40` (`small`) | `export_menu.py src/look/menu capa capb capc cells play small sky` |
| Логотип | `logo2.py ru 1.1 36` (`en`) | `export_menu.py src/look/menu logo-ru logo-en` |
| Карта уровня | `map3d.py 1 base 2.0 26`, `map3d.py 1 glass 1.0 20` | `export_map.py src/look/maps 1` |
| Сосуды и туман за краем карты | `map3d_ext.py 1 base 1.0 32 1954,180,560,1120`, `map3d_ext.py 1 glass 1.0 20 1954,180,560,1120` | `export_ext.py src/look/maps` |
| Организм, небо боя | не нужна | `org.py src/look/battle 1.0`, `battle_sky.py src/look/battle throat 11` |
| Бактерия или босс | `bugs.py coccus 1.0 24` | `export_bugs.py src/look/battle coccus` (дополняет `sheets.json`) |
| Башни | `towers.py base 1.0 40`, `towers.py icon 1.0 44 pill 1`, `towers.py head 1.0 32 pill 1,2,3,4,5` | `export_towers.py src/look/battle base icons heads` |
| Снаряды, лужа, монета, сердце, кнопки боя | `props.py 1.0 64 shot-pill coin` | `export_props.py src/look/battle` |
| Едкая лужа Сиропа | не нужна | `puddle_acid.py src/look/battle` |

После новых картинок карты или бактерии меню запустить `solid.py src/look`. Он пишет `src/look/solid.json`: где в большой картинке есть рисунок. Пустые места игра не закрашивает, поэтому без этого шага новая карта обрежется по старым границам.

`graph-1.json` — дорожки уровня 1 из самой игры (`window.__pvb.getGraph()` в режиме проверки). Для другой карты снять её граф в `graph-<номер>.json`: сосуд строится точно по нему.

На четырёх ядрах без видеокарты вид бактерии снимается от 15 секунд до 5 минут, карта около 4 минут.
