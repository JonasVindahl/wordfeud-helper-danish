# Sådan virker siden uden net

Alt regnes ud på telefonen. Der er ingen server, der søger, og bogstaver, mønstre og ord bliver aldrig sendt.

## Hvad der hentes
Første besøg på dansk er omkring 408 kB i alt, hvoraf ordbogen er 322 kB. Den gamle side hentede 1.027 kB.

1. Siden, stilen, skriften og tre små scripts. Det mindste kører, før siden tegnes, så intet blinker eller hopper, når man vender tilbage til en søgning.
2. Ordbogen, `/ordbog/da.<kontrolsum>.wfd`. Workeren kontrollerer summen, før den gemmer og bruger den. Det gælder på https og `localhost`. Over almindelig http, som kun bruges til at se siden på en anden maskine derhjemme, har browseren ingen kontrolsum. Der ses kun på format, udgave og antal.
3. Service workeren gemmer siderne på det sprog, man har åbnet. Et andet sprog gemmes, første gang man åbner det.

"Virker uden internet" vises først, når ordbogen er gemt og kontrolleret, og alle filer til sproget faktisk ligger der. Kan en fil ikke hentes, står der "Kræver internet", og der prøves igen, når nettet er tilbage.

## Dele
| Fil | Opgave |
|---|---|
| `src/sw.js` | Gemmer siderne. Alt eller intet: er én fil forkert, kører den forrige udgave videre |
| `src/app/search.worker.js` | Henter, kontrollerer, gemmer og søger i ordbogen, uden for den tråd der tegner siden |
| `src/app/client.js` | Én søgning ad gangen. Et svar på en gammel søgning når aldrig skærmen |
| `src/engine/` | Ordbogsformat, mønstre, point og søgning. Kender ikke til browseren |
| `src/app/memory.js` | Den sidste søgning i 30 minutter og ord, man har fjernet. Kun på enheden |
| `src/app/foer.js` | Kører, før siden tegnes: er der en gemt søgning, skal eksemplerne ikke nå at blinke |

## Opdatering
Når man er på nettet, spørges `/version.json` i baggrunden. Kun en ændret ordbog hentes. Er den kortere end ventet, ødelagt eller lavet til et andet format, smides den væk, og den gamle bruges videre. Når den nye er taget i brug, søges der igen, så gamle svar ikke bliver stående.

## Hvad vi ikke kan love
- Første besøg kræver net.
- Browseren kan rydde lageret, fx hvis telefonen er fuld. Safari kan også gøre det, hvis siden ikke har været åbnet længe og ikke ligger på hjemmeskærmen. Så siger siden, at ordbogen mangler, og henter den igen, når der er net.
- En kopi til brug helt uden et første besøg findes ikke. Den kan laves som én fil, hvis der bliver brug for den.

## Hvorfor dette ordbogsformat
Samme 403.896 ord (listen før udgave 5.1) og samme 120 søgninger. Målt i Node på en server, ikke på en telefon. Kør selv `node --expose-gc tests/bench/formater.mjs`.

| | Hentes | Klar på | Hukommelse | Søgning p50 / p95 | Andre svar |
|---|---|---|---|---|---|
| JSON som før, pakket | 958 kB | 28 ms | 21,5 MB | 13,6 / 20,0 ms | |
| wf1, valgt | 322 kB | 25 ms | 9,7 MB | 1,8 / 3,1 ms | 0 |
| Binær graf, prøve | 337 kB | 1 ms | 0,9 MB | 0,1 / 2,9 ms | 0 |

Den binære graf bruger mindre hukommelse og er klar med det samme, men den fylder lidt mere at hente og er sværere at rette i. Med wf1 er et ord på skærmen efter 10 ms på en processor, der er gjort fire gange langsommere, og det er under det, man kan mærke. Derfor er wf1 valgt. Bliver hukommelse et problem på gamle telefoner, er grafen næste skridt.

## Fremmede kald
Den gamle side kaldte Umami og Cloudflares måling. Den nye kalder ingen fremmede adresser, og en streng CSP forbyder det. Cloudflare sætter et lille script ind i siderne på `.dev` for at kende robotter. Det bliver blokeret af CSP og giver kun en linje i browserens konsol. På `.dk` er der intet indsat.

## Gamle filer hos Cloudflare
Cloudflare kan have en fil liggende i timevis. Den 24. december lå den gamle sides `favicon.svg` der stadig, og så passede kontrolsummen ikke, og siden blev aldrig klar uden net på `.dev`. Filer uden kontrolsum i navnet hentes nu med summen i adressen, så en gammel aldrig kan komme i vejen. `tests/e2e/uden-net.mjs` prøver det hver gang.
