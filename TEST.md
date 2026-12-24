# Prøv den selv, og kør testene

## Se siden
    node scripts/build.mjs --lokal
    npx --yes serve dist-lokal        # eller en anden simpel webserver

Åbn adressen på `localhost`. Uden net virker kun på `localhost` eller https.

På en telefon eller iPad i samme netværk åbner du `http://<maskinens adresse>:3000`. Der kan du søge og bruge alle valg. At gemme siden til brug uden net og at kopiere et ord kræver https, så de to ting kan ikke prøves på den måde.

## Krav
Node 24 eller nyere. Selve siden har ingen pakker. Browsertestene bruger Playwright, som ligger uden for projektet:

    export PW=/sti/til/node_modules/playwright/index.mjs

## Test
| Kommando | Dækker |
|---|---|
| `node --test tests/unit/` | Søgning, point, mønstre, ordbog, sider, farver, afstande, meldinger |
| `ORAKEL=400 node --test tests/unit/orakel.test.mjs` | 400 tilfældige søgninger mod en uafhængig udregning |
| `sh scripts/test-alt.sh /mappe/til/svar` | De tre næste og modtageren i alle browsermotorer, fem processer ad gangen. Tager omkring fem minutter. Lad ikke andet tungt køre imens |
| `node tests/e2e/funktioner.mjs` | Hver funktion på seks størrelser, og om noget hopper, mens siden henter. `--motor=webkit` eller `firefox`, `--enhed=telefon`, `--kun=joker` |
| `node tests/e2e/uden-net.mjs` | Slukket server, ny browser med samme profil, nyt sprog, opdatering, afbrudt og ødelagt opdatering, ryddet lager. Sprog, udgave og overskrift skal være sidens egne |
| `node tests/e2e/opgradering.mjs` | Fra den gamle side (d15481e) til den nye i samme browser |
| `node tests/e2e/modtager.mjs /mappe` | Rapporterede ord med den rigtige modtager og to telefoner på den almindelige side. Kræver en udgave bygget med `--meld=/api/meld`. `test-alt.sh` gør det selv |
| `node tests/e2e/udgivet.mjs https://siden --noegle=fil` | Den side, der ligger på nettet: alle sider, lagring, søgning, uden net og Rapportér. Rydder op efter sig |
| `node tests/e2e/maal.mjs` | Gammel mod ny på samme vilkår. Skriver `docs/redesign/maalinger.json` |
| `node --expose-gc tests/bench/formater.mjs` | Tre ordbogsformater med samme søgninger |

Alle browsertest undtagen `udgivet.mjs` starter deres egen server. Testordene er opdigtede, så ingen rigtige ord ændres.

## Hvad testene ikke siger noget om
Alt er emuleret. Ingen rigtige brugere har prøvet den nye side, og ingen fysisk telefon eller VoiceOver er brugt. iPad-simulatoren på Mac er kun prøvet i lyst tema, stående og liggende.
