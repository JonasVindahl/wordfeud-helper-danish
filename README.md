# Wordfeud Hjælper

Type your letters and what is on the board, and see the Wordfeud words you can play, ranked by points. Danish first, also in English, Swedish, Dutch and Portuguese.

## What it does

- Results appear as you type, once both fields have something in them. No server is involved in the search.
- `?` is a joker. The letter it stands for is marked in every word, and it scores 0.
- **På bordet** is for letters already on the board. `.` is one letter, `*` is any number of letters. Type `*` alone if the board is empty.
- Filter by length, sort by points, length or alphabet.
- 40 points are added when all seven of your own tiles are used. Bonus squares are not counted.
- A word that the game rejects can be reported with one tap, and it is removed from your lists.
- Works offline once the page says "Virker uden internet".

| Board | Finds |
|---|---|
| `M*` | words starting with M |
| `*D` | words ending with D |
| `..A*` | A in third place |
| `M..GE*` | M, two letters, then GE |
| `GE` | words containing GE |
| `*` | every word you can make |

## Privacy

Letters, patterns and results stay on the device. The last search is kept there for 30 minutes, and there is no list of earlier searches. The page makes no requests to other domains.
A reported word, its language and a random undo code are sent to the site's own receiver, and the word disappears for everyone, see [docs/MELDINGER.md](docs/MELDINGER.md). Nothing else is.

## Build and run

Node 24 or newer. No packages.

    node scripts/build.mjs --lokal     # dist-lokal/, all dictionaries, your own machine only
    node scripts/build.mjs             # dist/, only dictionaries that are cleared or chosen by the owner
    node --test tests/unit/
    MAAL=host:/folder sh scripts/udgiv.sh   # test, build and publish

## Documentation (in Danish)

- [TEST.md](TEST.md): preview and tests
- [DESIGN.md](DESIGN.md): colours, spacing and type
- [docs/ORDBOG.md](docs/ORDBOG.md): add or remove words
- [docs/UDEN-NET.md](docs/UDEN-NET.md): offline use, updates and dictionary format
- [docs/MELDINGER.md](docs/MELDINGER.md): reported words

## Licences

The code is MIT, see [LICENSE](LICENSE). The word lists are not covered by it. Each has its own source and terms in `dictionaries/<language>/kilde.json`.

| Language | Source | Terms |
|---|---|---|
| Danish | [Det Centrale Ordregister](https://ordregister.dk/) 1.5.1.0, Dansk Sprognævn. Matches Retskrivningsordbogen 5.1, which Wordfeud uses | See `dictionaries/da/kilde.json` |
| English | ENABLE by Alan Beale and M. Cooper | Public domain |
| Swedish | [SALDOM](https://spraakbanken.gu.se/resurser/saldom), Språkbanken Text, University of Gothenburg | CC BY 4.0 |
| Dutch | [OpenTaal](https://opentaal.org) | Revised BSD or CC BY 3.0, see [LICENSE](dictionaries/nl/LICENSE.txt) |
| Portuguese | [Projecto Natura](https://github.com/LibreOffice/dictionaries/tree/master/pt_PT), Universidade do Minho | GPL 2, see [LICENSE](dictionaries/pt/LICENSE.txt) |

Font: Figtree (OFL). Icons: Phosphor (MIT). Their licences are in [static/licenser.txt](static/licenser.txt).

This is not an official Wordfeud product.

The version from before the redesign is in the history, at commit `d15481e`.

## Author

Jonas Vindahl Bang, [jonasvindahl.dev](https://jonasvindahl.dev/)
