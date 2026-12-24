# Ret i ordbogen

Hvert sprog har sin mappe i `dictionaries/`:

| Fil | Hvad |
|---|---|
| `words.txt` | Kilden. Ret den aldrig i hånden |
| `added.txt` | Ord, du vil have med. Ét pr. linje |
| `excluded.txt` | Ord, du vil have væk. Ét pr. linje. Vinder altid |
| `kilde.json` | Hvor listen kommer fra, og om den må deles |

Store og små bogstaver er lige meget. En linje, der starter med `#`, springes over.

## Sådan gør du
1. Skriv ordet i `added.txt` eller `excluded.txt`.
2. Kør `node scripts/build.mjs --lokal`.
3. Læs linjen for sproget. Den siger, hvor mange ord der kom til og røg ud, og nævner ord, der står begge steder, var der i forvejen eller slet ikke findes.
4. Kør `node --test tests/unit/`.

Er begge filer tomme, kommer hvert ord fra `words.txt` med i ordbogen. Det er testet for alle fem sprog.

## Accenter
Der er ingen brik til É eller til portugisisk Ã. Derfor skrives ordene med de brikker, der er: NÃO bliver til NAO, CAFÉ til CAFE. Å, Ä, Ö og Ç har deres egne brikker, hvor sproget bruger dem, og bliver stående. Det samme sker med det, spilleren skriver. To ord, der bliver ens, tæller som ét. Fjerner du NÃO, er NAO også væk.

| Sprog | Ord ind | Ord ud | Faldt sammen | Kan ligge på et bræt |
|---|---|---|---|---|
| Dansk | 403.899 | 404.644 | 0 | 361.578 |
| Engelsk | 172.823 | 172.823 | 0 | 168.551 |
| Svensk | 711.470 | 711.219 | 251 | 711.205 |
| Hollandsk | 391.948 | 391.292 | 656 | 341.507 |
| Portugisisk | 398.096 | 372.550 | 25.546 | 372.550 |

Dansk er bragt op på Retskrivningsordbogen 5.1 fra 2025: 818 ord er lagt til og 70 fjernet. PH, KV og KJ er også fjernet, for spillet afviser dem. Reglen om accenter er vores egen læsning af brikkerne på wordfeud.com. Wordfeud skriver ikke selv, hvad der sker med accenter.

Den sidste kolonne er det tal, siden viser: 2 til 15 bogstaver, som alle er brikker eller kan være joker. Resten ligger stadig i filen. Tages de ud, bliver den danske 30 kB mindre, og ingen søgning ændrer sig. Det er ikke gjort, for ord fjernes kun efter et bevidst valg.

Ord, du har rapporteret i appen, kan fjernes på én gang. Se [MELDINGER.md](MELDINGER.md).

## Når ordbogen er lagt ud
En ændret ordbog kommer på nettet med `sh scripts/udgiv.sh`, se [MELDINGER.md](MELDINGER.md).

Hver ordbog får sit eget filnavn ud fra indholdet. Telefonen spørger i baggrunden, om navnet er skiftet, henter kun den ordbog, der er ændret, og kontrollerer den, før den tages i brug. Går noget galt, bruger den den gamle videre.

## Når der kommer en ny udgave af kilden
- **Dansk:** Hent den nye COR fra [ordregister.dk](https://ordregister.dk/), sammenlign ordformerne med `words.txt`, og skriv forskellen i `added.txt` og `excluded.txt`. Så kan man altid se, hvad der er ændret.
- **Svensk:** `python3 scripts/kilder/saldom.py saldom.xml dictionaries/sv/words.txt`
- **Portugisisk:** `python3 scripts/kilder/hunspell.py dictionaries/pt/kilde/pt_PT dictionaries/pt/words.txt`. Kræver pakken `spylls`.
- **Engelsk og hollandsk:** Kildens egen liste. ENABLE er uændret, og fra OpenTaal er kun ord af rene bogstaver med.

## Må listen deles?
`node scripts/build.mjs` uden `--lokal` laver en udgave til nettet. Den tager kun ordlister med, hvor der i `kilde.json` står `"rettigheder": "afklaret"` eller `"ejerens valg"`. Engelsk, svensk, hollandsk og portugisisk er afklaret. Dansk er ejerens valg, for der er ingen skriftlig bekræftelse på licensen til netop den udgave.

Kilderne står også i `static/licenser.txt`, som følger med siden. En test fejler, hvis en mangler. Den portugisiske liste er under GPL 2. Derfor ligger originalen i `dictionaries/pt/kilde/` og licensen i `dictionaries/pt/LICENSE.txt` og på siden som `/gpl-2.0.txt`.
