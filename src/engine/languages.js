// Brikværdier og tastatur pr. sprog. Kilde: https://wordfeud.com/wf/help, "Tile distribution", hentet 2026-12-23.
// Alfabetets rækkefølge bestemmer sorteringen. Bogstaver uden egen brik (fx dansk Q og W) kan kun lægges med joker og giver 0.
// Accenter uden egen brik (fx É og portugisisk Ã) står ikke her. De lægges som grundbogstavet, se toTiles i normalize.js.
export const LANGS = {
  da: {
    alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ',
    keys: ["QWERTYUIOPÅ", "ASDFGHJKLÆØ", "ZXCVBNM"],
    values: { A: 1, B: 3, C: 8, D: 2, E: 1, F: 3, G: 3, H: 4, I: 3, J: 4, K: 3, L: 2, M: 4, N: 1, O: 2, P: 4, R: 1, S: 2, T: 2, U: 3, V: 4, X: 8, Y: 4, Z: 9, Æ: 4, Ø: 4, Å: 4 },
  },
  en: {
    alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    keys: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"],
    values: { A: 1, B: 4, C: 4, D: 2, E: 1, F: 4, G: 3, H: 4, I: 1, J: 10, K: 5, L: 1, M: 3, N: 1, O: 1, P: 4, Q: 10, R: 1, S: 1, T: 1, U: 2, V: 4, W: 4, X: 8, Y: 4, Z: 10 },
  },
  sv: {
    alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ',
    keys: ["QWERTYUIOPÅ", "ASDFGHJKLÖÄ", "ZXCVBNM"],
    values: { A: 1, B: 3, C: 8, D: 1, E: 1, F: 3, G: 2, H: 3, I: 1, J: 7, K: 3, L: 2, M: 3, N: 1, O: 2, P: 4, R: 1, S: 1, T: 1, U: 4, V: 3, X: 8, Y: 7, Z: 8, Å: 4, Ä: 4, Ö: 4 },
  },
  nl: {
    alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    keys: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"],
    values: { A: 1, B: 4, C: 5, D: 2, E: 1, F: 4, G: 3, H: 4, I: 2, J: 4, K: 3, L: 3, M: 3, N: 1, O: 1, P: 4, Q: 10, R: 2, S: 2, T: 2, U: 2, V: 4, W: 5, X: 8, Y: 8, Z: 5 },
  },
  pt: {
    alphabet: 'ABCÇDEFGHIJKLMNOPQRSTUVWXYZ',
    keys: ["QWERTYUIOP", "ASDFGHJKLÇ", "ZXCVBNM"],
    values: { A: 1, B: 4, C: 2, Ç: 3, D: 2, E: 1, F: 5, G: 4, H: 4, I: 1, J: 6, L: 2, M: 1, N: 3, O: 1, P: 2, Q: 8, R: 1, S: 2, T: 2, U: 2, V: 4, X: 10, Z: 10 },
  },
};
