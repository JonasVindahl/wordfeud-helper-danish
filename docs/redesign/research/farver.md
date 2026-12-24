# Farver: hvor de kommer fra, og hvad de betyder

Skrevet 2026-12-24. Værdierne står i `src/app/app.css`. `tests/unit/farver.test.mjs` fejler, hvis kontrasten eller forskellen mellem fladerne bliver for lille.

## Rammen
- Pink, grøn, gul og mint er fravalgt som sidefarver.
- Lyseblå på hvid og blåsort er valgt til.
- Mørkeblå må ikke tage over, især ikke på en telefon.
- Ting, der gør noget forskelligt, skal kunne kendes fra hinanden på farven.

## Kilder
| Farve | Kilde |
|---|---|
| Blå | Sidens eget logo, `#0D5AA8` |
| Gul | Jokerknappen på den gamle side. Nu bruges den kun som en brik med et jokerbogstav |
| Lys fordeling | Yr på telefon: 52 % hvid `#ffffff`, 27 % `#eef5ff`, 8 % `#b2cff5`. Stærk blå kun på små ting |
| Mørke flader | Målt på billeder af rigtige sider på telefon, se nedenfor |

Mørke flader i OKLCH (L er lyshed, C er farvestyrke):

| Side | Flade | L | C |
|---|---|---|---|
| GitHub | `#0d1117` | 0,18 | 0,014 |
| Startpage | `#0f1219` | 0,18 | 0,015 |
| DuckDuckGo | `#181817` og `#30302f` | 0,21 og 0,31 | 0,002 |
| Kagi | `#18181a` og `#2f2f31` | 0,21 og 0,31 | 0,004 |
| MDN | `#212426` | 0,26 | 0,006 |
| Rejseplanen | `#062033` | 0,23 | 0,048 |
| Vores forkastede mørke zone | `#0f3b70` | 0,35 | 0,103 |
| Vores nye mørke zone | `#1f2631` | 0,27 | 0,023 |

Rejseplanens tal er målt på cookieboksen, som dækkede siden.

Den forkastede zone havde dobbelt så meget farve som den kraftigste af de seks sider. Det forklarer, hvorfor den tog over. Reglen er derfor, at en stor mørk flade har C under 0,03.

Vejledninger, kun læst i uddrag via søgning: [Material om mørkt tema](https://m2.material.io/design/color/dark-theme), [One UI om farver](https://developer.samsung.com/one-ui/color/system.html), [Android om farver](https://developer.android.com/design/ui/mobile/guides/styles/color). Fordelingen 60, 30 og 10 procent er en vane i faget. Jeg har ikke fundet en måling, der viser, at den virker.

## Hver farve har én opgave
| Navn | Lys | Mørk | Betyder |
|---|---|---|---|
| zone | `#d8e8fa` | `#1f2631` | Her styrer man |
| bund | `#fcfdfe` | `#101318` | Her er svarene |
| felt | `#ffffff` | `#323c49` | Her skriver man |
| stærk | `#1c5fa8` | `#3573be` | Den vigtigste knap |
| mel | `#b3d0f0` | `#34517a` | Det, der er valgt |
| joker | `#fbdf73` | `#e6c552` | Et bogstav, jokeren står for. Kun som brik |
| ink, ink2 | `#17202d`, `#566170` | `#e8edf3`, `#a3adba` | Ord og point, dernæst resten |

Rød, rav og grøn bruges ikke, fordi siden ikke har noget at advare om.

## Kontrast
| Tekst på flade | Lys | Mørk |
|---|---|---|
| Ord på bund | 16,1 | 15,8 |
| Grå tekst på bund | 6,2 | 8,2 |
| Grå tekst på zone | 5,9 | 8,4 |
| Hvid på Find ord | 6,5 | 4,8 |
| Jokerbogstav på gul | 10,5 | 9,7 |
| Ring om aktivt felt mod zone | 3,7 | 5,6 |

Krav er 4,5 til tekst og 3,0 til ringe og ikoner.
