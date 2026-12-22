# Сообщение владельца от 22 декабря 2026, 14:35 UTC («Сообщение N»), имена по медицине — дословно

Имена в игре сверены с медициной. Меняются только тексты в src/i18n.ts (ниже RU / EN). Ключи, механики, числа и рисунки прежние. По всем пунктам моё «да», внести до модерации.

1. ВИДЫ, УЛУЧШЕНИЯ, УСЛОВИЯ
1.1. bacNameSpore: «Везикула» / Vesicle. bossSporeMother: «Мать везикул» / Vesicle Mother. В condFilter и upgInfoVitaminKey «споры» заменить на «везикулы», spores на vesicles.
1.2. bossSporeling: «Моракселла» / Moraxella.
1.3. bacNameMerger: «Слипающаяся» / Clumper. almBacMerger: «Две встретившиеся слипаются в одну, крупнее и прочнее» / Two that meet clump into one, bigger and tougher.
1.4. bacNameMutant: «Привыкшая» / Adapted. almBacMutant: «Тот же вид башни бьёт её слабее», EN прежний.
1.5. cardMutations: «Модификации:» / Modifications:. В attemptActions «мутаций» заменить на «модификаций», mutations на modifications. То же слово в Альманахе, если там названа мутация башни, и в описании для каталога: «получают модификации» / gain modifications.
1.6. mutAntibioticSpread: «Широкий спектр» / Broad spectrum.
1.7. upgAntibioticKey: «Эффект свидетеля» / Bystander effect.
1.8. upgSerumKey: «Стойкие антитела» / Lasting antibodies.
1.9. skillSerum8: «Опсонизация» / Opsonization.
1.10. condSneeze: «Аспирация: раз в {sec} с всех бактерий затягивает вперёд» / Aspiration: every {sec} s all bacteria are drawn forward.
1.11. condFlush, только EN: Flush заменить на Irrigation.
1.12. condDetox: «Детокс» заменить на «Желчь», Detox на Bile.
1.13. condHeat: «Жар: кровь течёт быстрее, бактерии и башни быстрее на {pct} %» / Fever heat: blood flows faster, bacteria and towers {pct}% faster.
1.14. upgCoins: «Запас гликогена» / Glycogen store.

2. ФИНАЛЬНЫЕ БОССЫ ПОЛУЧАЮТ ИМЕНА БОЛЕЗНЕЙ
2.1. bossGiantColony: «Ангина» / Tonsillitis.
2.2. bossSilencer: «Синусит» / Sinusitis.
2.3. bossAcidifier: «Язва» / Ulcer.
2.4. bossIngot: «Колит» / Colitis.
2.5. bossSucker: «Цистит» / Cystitis.
2.6. bossLabyrinth: «Пиелонефрит» / Pyelonephritis.
2.7. bossTurncoat: «Холангит» / Cholangitis.
2.8. bossClot: «Сепсис» / Sepsis.
2.9. bossBonebreaker: «Остеомиелит» / Osteomyelitis.
2.10. bossMotor: «Эндокардит» / Endocarditis.
2.11. bossMind: «Менингит» / Meningitis.
Пункты 2.9, 2.10 и 2.11 заменяют имена, утверждённые листами глав 13, 14 и 15. «Цитадель», «Наседка», «Яйцо» и «Кладка» пока прежние.

3. ПРОВЕРКИ
3.1. Проверка names в qa/smoke.mjs сравнивает строку условия целиком, поэтому не видит двух повторов: «Иммунный ответ» (skillSerum8 и condImmune) и Flush (mutSprayFlush и condFlush). Сравнивай имя условия до двоеточия. После пунктов 1.9 и 1.11 повторов не остаётся.
3.2. Новые имена внеси в docs/content-plan-2026-10-26.md и docs/levels30-enemies-plan-2026-10-26.md, решение запиши в docs/decisions.md.
3.3. Проверь на узком телефоне, что в древе, на карточке башни и в Альманахе помещаются «Стойкие антитела», «Эффект свидетеля», Lasting antibodies, Bystander effect, Pyelonephritis.
