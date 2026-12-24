# Rapportér et ord

Nogle ord står i ordbogen, men ikke i spillet. Tryk på ordet og så på Rapportér. Så bliver det fjernet.

## Hvad der sker
1. Ordet forsvinder med det samme på din egen enhed, også uden net. Det kan fortrydes.
2. Ordene står under "Ord, du har rapporteret" i hjælpen, hvor de kan kopieres eller hentes tilbage.
3. Er modtageren slået til, sendes ordet, sproget og en tilfældig kode efter 8 sekunder. Ikke andet. Koden er ny for hvert ord.
4. Så forsvinder ordet hos alle, næste gang de åbner siden eller kommer tilbage til den med net. Bagefter er det også væk uden net.
5. Fortryder man på den samme enhed, kommer ordet tilbage hos alle på samme måde. Det er det, koden er til.

Det gælder alle, der bruger den almindelige side. Der er intet link, ingen konto og intet at sætte op.

Højst 10 ord om dagen pr. afsender og 50 om dagen i alt fjernes for alle, og højst 1.000 kan være væk på én gang. Derover forsvinder ordet kun hos den, der rapporterer, og venter som et forslag. Enheder på samme net tæller som én afsender.

## Se, hvad der er rapporteret, og hent et ord tilbage
Vis først, hvad der ville ske:

    node scripts/meldinger.mjs --modtager https://wordfeud.jonasvindahl.dev --noegle ~/.config/wordfeud/noegle

Gør det:

    node scripts/meldinger.mjs --modtager https://wordfeud.jonasvindahl.dev --noegle ~/.config/wordfeud/noegle --godkend ORD,ORD --afvis ORD --skriv

Hvert ord vises med et link til Retskrivningsordbogen. `fjernet` er væk hos alle, `venter` er kun et forslag. `--afvis ORD` henter ordet tilbage til alle, og `--afvis-alle` henter alt tilbage på én gang. `--godkend ORD,ORD` gør det endeligt: ordet bliver skrevet i `excluded.txt` og er helt ude af ordbogen, næste gang der bygges.

Uden modtager kan du kopiere listen fra hjælpen ned i en fil og bruge `--fra liste.txt`.

## Hvad der stopper misbrug
| Forsøg | Hvad der sker |
|---|---|
| Kode eller en kommando i stedet for et ord | Afvises. Kun bogstaver fra sprogets alfabet, 2 til 15 tegn |
| Et ord, der ikke findes | Afvises. Ordet skal stå i ordbogen i forvejen. Omkring 1 ud af 1.700 opdigtede ord slipper forbi det tjek, men gør intet, for siden og kommandoen slår dem op igen |
| Få noget til at køre på serveren | Der startes ingen programmer, og processen har ikke lov til det. Containeren har ingen skal, ingen vej ud på nettet eller til resten af huset, og kan kun skrive i basens mappe |
| Skrive noget andet i `excluded.txt` | Kun ord, som allerede står i ordbogen, skrives |
| Tømme ordbogen for andre | Højst 10 ord pr. afsender og 50 i alt om dagen fjernes for alle, og alt kan hentes tilbage med én kommando |
| Mange meldinger fra én | Højst 30 forskellige ord om dagen, og samme ord tæller én gang. For IPv6 er én hele /48-nettet |
| Fylde køen | Plads til 100.000 ord og højst 10.000 nye om dagen. Det svageste forslag ryger ud først |
| Læse andres forslag | Kræver ejernøglen. Listen over fjernede ord er åben for alle, for siden skal bruge den |
| Bringe et ord tilbage, en anden har fjernet | Kræver ejernøglen eller den kode, som kun den andens enhed har. Koden ligger ikke i basen, kun et aftryk af den |
| Udgive sig for dig | Kræver ejernøglen, som kun kommandoen bruger. Efter fem forkerte afvises alt med en nøgle fra den afsender resten af dagen |
| Sende fra en anden side | Afvises på afsenderadressen |
| Spørge løs | Højst to kald i sekundet pr. afsender, med plads til 20 på én gang. Siden selv bliver ikke bremset |
| Lade som om man er en anden afsender | Kun de to proxyer foran siden må fortælle, hvem der spørger. Falske hoveder tæller ikke, prøvet på begge domæner |

IP-adressen gemmes ikke. Der gemmes en kode, som er regnet ud med dagens salt. Saltet findes kun i modtagerens hukommelse, og koderne slettes senest en time efter midnat (UTC). Webserveren skriver heller ikke ned, hvem der besøger siden. Cloudflare og Pangolin foran den har deres egne regler.

Modtageren er prøvet angrebet på en kopi. Ingen af forsøgene fik kørt en kommando eller skrevet andet end et ord fra ordbogen. De svagheder, der blev fundet, er rettet og har hver sin test i `tests/unit/meld.test.mjs`. Fortryd og den del, der kører på NAS'en, kom til bagefter. Tre ting har vi ladet stå:
- En fremmed kan fjerne et rigtigt ord for alle, op til loftet. Det er prisen for, at ingen skal sætte noget op.
- Samme person kan melde det samme ord igen næste dag, og så tæller det to, fordi vi ikke gemmer, hvem der er hvem.
- Bliver der sendt 10.000 meldinger på én dag, tages der ikke flere imod før næste dag. Enhederne prøver selv igen.

## Sådan ligger den på nettet
Siden og modtageren er én app på NAS'en, `wordfeud-web`, med to containere. Opsætningen står i `server/compose.yaml` og `server/nginx.conf`.

- `wordfeud.jonasvindahl.dk` kommer ind gennem Pangolin.
- `wordfeud.jonasvindahl.dev` kommer ind gennem Cloudflares tunnel.
- Begge ender i den samme nginx. Den viser siden og sender kun `/api/meld` videre til modtageren. Er modtageren nede, virker siden stadig.

Fjernede ord gælder på begge domæner. Enhedens egen liste, hvor man kan fortryde, hører til det domæne, man åbnede siden på.

### Læg en ny udgave ud
    MAAL=truenas:/mnt/ssd/Apps/wordfeud-web sh scripts/udgiv.sh

Den kører enhedstestene, bygger, kopierer, kontrollerer filerne og skifter på ét øjeblik. Er modtageren eller `server/nginx.conf` ændret, siger den til, og så skal appen genstartes. Bagefter:

    PW=... node tests/e2e/udgivet.mjs https://wordfeud.jonasvindahl.dev --noegle=~/.config/wordfeud/noegle

Skifter du til et nyere Node end 24 i `server/compose.yaml`, skal `--allow-net` med i `command`. Node 24 kender det ikke og starter ikke med det.

### Gå tilbage
    MAAL=truenas:/mnt/ssd/Apps/wordfeud-web sh scripts/udgiv.sh --tilbage            # viser udgaverne
    MAAL=truenas:/mnt/ssd/Apps/wordfeud-web sh scripts/udgiv.sh --tilbage UDGAVE

Den helt gamle side ligger urørt i `/mnt/ssd/Apps/wordfeud` med sin egen app, `wordfeud-helper`, som er stoppet. Stop `wordfeud-web` og start den, så er alt som før.

### Nøglerne
`node scripts/noegle.mjs ~/.config/wordfeud` laver dem én gang og viser intet på skærmen. En nøgle, der findes, bliver ikke overskrevet. Modtageren kender kun en kontrolsum af nøglen, og uden den starter den ikke. Den bruges kun af `scripts/meldinger.mjs`. Siden kender den ikke.

### Filer, der kun ligger på NAS'en
| Mappe | Indhold |
|---|---|
| `udgaver/` | Hver udgave for sig. `nu` peger på den, der vises |
| `konf/proxyer.conf` | Adresserne på de to proxyer, der må fortælle, hvem afsenderen er. Skifter en af dem adresse, skal den rettes her, ellers tæller alle besøgende derfra som én |
| `modtager/EJER_HASH` | Kontrolsummen af ejernøglen |
| `base/ord.db` | De rapporterede ord |

### Filer, der ikke er i git
Søgemaskinernes kontrolfiler, `static/BingSiteAuth.xml` og `static/google*.html`, ligger kun på den maskine, der udgiver. Læg dem i `static/`, før du udgiver fra en ny kopi, ellers forsvinder de fra siden.
