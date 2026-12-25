# Design

Værdierne bor i `src/app/app.css`. Denne fil siger, hvorfor de er sådan, og hvad der ikke må ændres ved et uheld.

## Idé
Man skriver sine bogstaver og ser straks de bedste ord. Øverst styrer man, nedenunder er svarene. Alt på siden er enten det ene eller det andet.

Opbygningen: to felter med tekst over, én kort tegnlinje under brætfeltet, én samlet kontrolrække med Længde, Sortér og Ryd, og en rolig tabel med Ord, Point, Pr. brik og Længde.

Det særlige er jokeren og brættet. Det bogstav, jokeren står for, ligger på en gul brik midt i ordet, så man ser, hvor den skal ligge. Gul findes ikke andre steder. Bogstaver fra bordet er understreget, og `+40` vises, når alle syv egne brikker bruges.

## Farver
Se `docs/redesign/research/farver.md` for kilder og målinger.

- `zone` er der, hvor man styrer. `bund` er der, hvor svarene står.
- `staerk` er den vigtigste knap og de to ender af et længdevalg.
- `mel` er det, der er valgt.
- `joker` er et bogstav, jokeren står for. Kun som brik.
- Store mørke flader holder sig under 0,03 i farvestyrke. Ellers tager den blå over på en telefon.
- Ingen pink, mint eller grøn. Ingen gradienter. Ingen kanter om ting.

## Mål
Afstande (margin, padding, gap) er kun **3 5 8 13 21 34 55 89**. Skriften er Figtree. Indtil den er hentet, bruges Arial skaleret til samme bredde, så intet flytter sig. Størrelser er kun **13 17 21 27 34**, og ord på iPad er 23. Trykflader (42, 44 og 47 px, hvor 47 = 55 - 8) er bevidste touch-mål. `tests/unit/farver.test.mjs` fejler, hvis der kommer et tal udenfor, også i `calc`, eller en streg om noget.

Det gyldne snit (1,618 til 1) styrer de to spalter på liggende iPad og bredden af ordene mod tallene.

Koncentriske Fibonacci-radier: brik `8 px`, knap `--r` `13 px`, luft `--luft` `8 px`, felt og svævende lag `--R` `21 px` (`ydre = indre + luft`).

| Navn | Telefon | iPad | Bruges til |
|---|---|---|---|
| `--k` | 47 | 55 | højden på alle knapper |
| `--luft` | 8 | 13 | mellem knap og feltets kant |
| `--kant` | 21, 13 under 360 px | 34 | sidens yderkant |
| `--mellem` | 8 | 13 | mellem ting, der hører sammen |
| `--rk` | 47 | 55 | rækkens højde |

En rundings ydre mål er det indre plus luften imellem. Derfor er feltet rundere end knappen i det.

To lodrette linjer går gennem hele siden. Titel, felter, knapper, tabel og hjælp begynder på den venstre og slutter på den højre.

## Skrift
Figtree (OFL), hentet lokalt. Tal har samme bredde, så kolonnerne flugter. Tegnene `.` og `*` i brætfeltet, tegnlinjen og hjælpen er centrerede SVG-ikoner, så de sidder præcist i midten.

## iPad
- Stående: én spalte, større knapper, ord i 23.
- Liggende: valg til venstre, svar til højre, delt i det gyldne snit. Længde og Sortér står fremme, så man ikke skal åbne noget.
- Delt skærm: følger bredden, ikke navnet på apparatet.
- Knapperne `?`, `.` og `*` lukker ikke tastaturet. `.` og `*` har ingen tekst, kun et navn til skærmlæsere.
- To hurtige tryk zoomer ikke. To fingre zoomer stadig.

## Bevægelse
Kun ved skift af tilstand, 100 til 160 ms. Slået fra, hvis telefonen beder om mindre bevægelse. Intet må flytte sig, fordi noget andet dukker op.

## Tekst
Så lidt tekst som muligt, i hele, enkle sætninger. Kan noget vises med et eksempel, skal det ikke forklares. Ingen udråbstegn og ingen lange tankestreger. Tegnene hedder det samme overalt: joker, ét valgfrit bogstav, nul eller flere bogstaver. Rettet efter Wikipedias liste over tegn på AI-tekst (Wikipedia:Signs of AI writing): ingen lister med ikon, fed overskrift og forklaring, ingen remser på tre, intet, der bliver sagt to gange.

## Før du ændrer noget
1. `node --test tests/unit/`
2. `node tests/e2e/funktioner.mjs`
3. Se siden på 320, 390, 820 og 1180 px i lys og mørk. Kig på billedet, ikke på koden.
