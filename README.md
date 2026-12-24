# Wordfeud Hjælper

Type your letters and see the best Wordfeud words, ranked by points. Danish first, also in Dutch.

## What it does

- Results appear as you type. No server is involved in the search.
- `?` is a joker. The letter it stands for is marked in every word, and it scores 0.
- **På bordet** is for letters already on the board. `.` is exactly one square, `*` is any number of squares.
- Filter by length, sort by points, length or alphabet.
- 40 points are added when all seven of your own tiles are used. Bonus squares are not counted.
- A word that the game rejects can be reported with one tap, and it is removed from your lists.
- Works offline once the page says "Virker uden net".

| Board | Finds |
|---|---|
| `M*` | words starting with M |
| `*D` | words ending with D |
| `..A*` | A in third place |
| `M..GE*` | M, two squares, then GE |

## Privacy

Letters, patterns, results and history stay on the device. The page makes no requests to other domains.
A reported word and its language are sent to the site's own receiver, see [docs/MELDINGER.md](docs/MELDINGER.md). Nothing else is.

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

## The previous version

The files from before the redesign are still here: the pages in the root, `src/js`, `src/workers`, `assets`, `translations` and `public`. The build does not use them, and `SECURITY-AUDIT.md`, `docs/SECURITY.md` and `docs/CLOUDFLARE-SETUP.md` describe that version.

## Licences

The code is MIT, see [LICENSE](LICENSE). The word lists are not covered by it. Each has its own source and terms in `dictionaries/<language>/kilde.json`. Only the Danish and Dutch lists are in this repository and in a release. For English, Swedish and Portuguese the pages exist, but search needs a list that may be shared.

The Danish list matches Det Centrale Ordregister (COR) from Dansk Sprognævn. The Dutch list is from [OpenTaal](https://opentaal.org), Revised BSD or CC BY 3.0, see [dictionaries/nl/LICENSE.txt](dictionaries/nl/LICENSE.txt).
Font: Figtree (OFL). Icons: Phosphor (MIT). Their licences are in [static/licenser.txt](static/licenser.txt).

This is not an official Wordfeud product.

## Author

Jonas Vindahl Bang, [jonasvindahl.dev](https://jonasvindahl.dev/)
