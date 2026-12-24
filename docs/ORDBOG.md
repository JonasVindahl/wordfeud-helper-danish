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
| Dansk | 403.899 | 403.896 | 0 | 360.969 |
| Engelsk | 416.292 | 416.292 | 0 | 404.965 |
| Svensk | 259.503 | 259.449 | 45 | 229.807 |
| Hollandsk | 391.948 | 391.292 | 656 | 341.507 |
| Portugisisk | 412.673 | 386.589 | 26.084 | 375.132 |

Dansk mangler PH, KV og KJ, som du har bedt om. Svensk har 9 dubletter i kilden. Reglen er vores egen læsning af brikkerne på wordfeud.com. Wordfeud skriver ikke selv, hvad der sker med accenter.

Den sidste kolonne er det tal, siden viser: 2 til 15 bogstaver, som alle er brikker eller kan være joker. Resten ligger stadig i filen. Tages de ud, bliver den danske 30 kB mindre, og ingen søgning ændrer sig. Det er ikke gjort, for ord fjernes kun efter et bevidst valg.

Ord, du har rapporteret i appen, kan fjernes på én gang. Se [MELDINGER.md](MELDINGER.md).

## Når ordbogen er lagt ud
En ændret ordbog kommer på nettet med `sh scripts/udgiv.sh`, se [MELDINGER.md](MELDINGER.md).

Hver ordbog får sit eget filnavn ud fra indholdet. Telefonen spørger i baggrunden, om navnet er skiftet, henter kun den ordbog, der er ændret, og kontrollerer den, før den tages i brug. Går noget galt, bruger den den gamle videre.

## Må listen deles?
`node scripts/build.mjs` uden `--lokal` laver en udgave til nettet. Den tager kun ordlister med, hvor der i `kilde.json` står `"rettigheder": "afklaret"` eller `"ejerens valg"`. Hollandsk er afklaret. Dansk er ejerens valg: listen svarer til COR 1.5.0.0, men der er ingen skriftlig bekræftelse på licensen. Engelsk, svensk og portugisisk er ikke afgjort. Kilden og vilkårene for hver liste står i dens `kilde.json`. OpenTaals licens ligger i `dictionaries/nl/LICENSE.txt` og skal følge med listen.

Engelsk, svensk og portugisisk `words.txt` er ikke i git, for det er ikke afklaret, om de må deles. Bygningen springer sprog uden `words.txt` over.

Udgaven i `dist-lokal/` har alle fem og må ikke lægges ud.
