# Rapportér et ord

Nogle ord står i ordbogen, men ikke i spillet. Tryk på ordet og så på Rapportér. Så bliver det fjernet.

## Hvad der sker
1. Ordet forsvinder med det samme på din egen enhed, også uden net. Det kan fortrydes.
2. Ordene står under "Ord, du har rapporteret" i hjælpen, hvor de kan kopieres eller hentes tilbage.
3. Er modtageren slået til, sendes ordet og sproget. Ikke andet.
4. Rapporterer du selv et ord, forsvinder det hos alle, næste gang de åbner siden med net. Bagefter er ordet også væk uden net.
5. Fortryder du, kommer ordet tilbage hos alle på samme måde.
6. Rapporterer en anden et ord, forsvinder det kun hos dem selv. Hos dig venter det som et forslag.

En fremmed kan altså aldrig fjerne et ord for andre. De kan kun foreslå det.

## Se andres forslag, og skriv ordene ind i ordbogen
Vis først, hvad der ville ske:

    node scripts/meldinger.mjs --modtager https://wordfeud.jonasvindahl.dev --noegle ~/.config/wordfeud/noegle

Gør det:

    node scripts/meldinger.mjs --modtager https://wordfeud.jonasvindahl.dev --noegle ~/.config/wordfeud/noegle --godkend ORD,ORD --afvis ORD --skriv

Dine egne er valgt på forhånd. Andres vises med et link til Retskrivningsordbogen og tages kun med, hvis du skriver `--godkend ORD,ORD` eller `--godkend-alle`. Et godkendt ord forsvinder hos alle med det samme. Ordene skrives også i `excluded.txt`, så de helt er ude af ordbogen, næste gang der bygges.

Uden modtager kan du kopiere listen fra hjælpen ned i en fil og bruge `--fra liste.txt`.

## Hvad der stopper misbrug
| Forsøg | Hvad der sker |
|---|---|
| Kode eller en kommando i stedet for et ord | Afvises. Kun bogstaver fra sprogets alfabet, 2 til 15 tegn |
| Et ord, der ikke findes | Afvises. Ordet skal stå i ordbogen i forvejen. Omkring 1 ud af 1.700 opdigtede ord slipper forbi det tjek, men gør intet, for siden og kommandoen slår dem op igen |
| Få noget til at køre på serveren | Der startes ingen programmer, og processen har ikke lov til det. Containeren har ingen skal, ingen vej ud på nettet eller til resten af huset, og kan kun skrive i basens mappe |
| Skrive noget andet i `excluded.txt` | Kun ord, som allerede står i ordbogen, skrives |
| Mange meldinger fra én | Højst 30 forskellige ord om dagen, og samme ord tæller én gang. For IPv6 er én hele /48-nettet |
| Fylde køen | Plads til 100.000 ord og højst 10.000 nye om dagen. Det svageste forslag ryger ud først |
| Læse andres forslag | Kræver ejernøglen. Listen over fjernede ord er åben for alle, for siden skal bruge den |
| Bringe et ord tilbage | Kræver ejernøglen |
| Udgive sig for dig | Kræver ejernøglen. Efter fem forkerte afvises alt med en nøgle fra den afsender resten af dagen, og en rigtig telefon prøver selv igen næste dag |
| Lokke dig til at åbne et link med en forkert nøgle | Har enheden en nøgle, skifter den ikke. Har den ingen, glemmes den forkerte, når modtageren afviser den |
| Sende fra en anden side | Afvises på afsenderadressen |
| Spørge løs | Højst to kald i sekundet pr. afsender, med plads til 20 på én gang. Siden selv bliver ikke bremset |
| Lade som om man er en anden afsender | Kun de to proxyer foran siden må fortælle, hvem der spørger. Falske hoveder tæller ikke, prøvet på begge domæner |

IP-adressen gemmes ikke. Der gemmes en kode, som er regnet ud med dagens salt. Saltet findes kun i modtagerens hukommelse, og koderne slettes senest en time efter midnat (UTC). Webserveren skriver heller ikke ned, hvem der besøger siden. Cloudflare og Pangolin foran den har deres egne regler.

Modtageren er prøvet angrebet på en kopi. Ingen af forsøgene fik kørt en kommando eller skrevet andet end et ord fra ordbogen. De svagheder, der blev fundet, er rettet og har hver sin test i `tests/unit/meld.test.mjs`. Fortryd og den del, der kører på NAS'en, kom til bagefter. To ting har vi ladet stå:
- Samme person kan melde det samme ord igen næste dag, og så tæller det to, fordi vi ikke gemmer, hvem der er hvem. Du ser antallet, men det er altid dig, der bestemmer.
- Bliver der sendt 10.000 meldinger på én dag, tages der ikke flere fremmede imod før næste dag. Dine egne kommer stadig igennem, og andres enheder prøver igen senere.

## Sådan ligger den på nettet
Siden og modtageren er én app på NAS'en, `wordfeud-web`, med to containere. Opsætningen står i `server/compose.yaml` og `server/nginx.conf`.

- `wordfeud.jonasvindahl.dk` kommer ind gennem Pangolin.
- `wordfeud.jonasvindahl.dev` kommer ind gennem Cloudflares tunnel.
- Begge ender i den samme nginx. Den viser siden og sender kun `/api/meld` videre til modtageren. Er modtageren nede, virker siden stadig.

Fjernede ord gælder på begge domæner. Ejernøglen og telefonens egen liste hører til det domæne, man åbnede siden på.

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
`node scripts/noegle.mjs ~/.config/wordfeud` laver dem én gang og viser intet på skærmen. En nøgle, der findes, bliver ikke overskrevet. Modtageren kender kun en kontrolsum af nøglen, og uden den starter den ikke. Åbn adressen i filen `link` én gang på din telefon og én gang på din iPad. Så er de to dine.

### Filer, der kun ligger på NAS'en
| Mappe | Indhold |
|---|---|
| `udgaver/` | Hver udgave for sig. `nu` peger på den, der vises |
| `konf/proxyer.conf` | Adresserne på de to proxyer, der må fortælle, hvem afsenderen er. Skifter en af dem adresse, skal den rettes her, ellers tæller alle besøgende derfra som én |
| `modtager/EJER_HASH` | Kontrolsummen af ejernøglen |
| `base/ord.db` | De rapporterede ord |

### Filer, der ikke er i git
Søgemaskinernes kontrolfiler, `static/BingSiteAuth.xml` og `static/google*.html`, ligger kun på den maskine, der udgiver. Læg dem i `static/`, før du udgiver fra en ny kopi, ellers forsvinder de fra siden.
