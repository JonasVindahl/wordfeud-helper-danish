#!/usr/bin/env python3
"""Laver dictionaries/sv/words.txt af SALDOM, Språkbanken Text, Göteborgs universitet, CC BY 4.0.
   python3 scripts/kilder/saldom.py saldom.xml dictionaries/sv/words.txt
Med: ordformer på 2 til 15 bogstaver. Ikke med: navne, forkortelser, dele af sammensætninger og udtryk på flere ord."""
import re, sys

FELT = re.compile(r'<feat att="(\w+)" val="([^"]*)"')
ORD = re.compile(r'[a-zåäöéèàüçñêëôæøáíóú]{2,15}')
DEL = re.compile(r'(c|ci|cm|sms)\b')          # led i sammensætninger, som ikke kan stå alene
UDEN = re.compile(r'pm.*|.*[ah]|.*m|sxc|ssm')  # navne, forkortelser, efterled og flerord

ord_, klasse, form, i_lemma = set(), '', None, False
with open(sys.argv[1], encoding='utf8') as f:
    for linje in f:
        if '<Lemma>' in linje: i_lemma = True
        elif '</Lemma>' in linje: i_lemma = False
        m = FELT.search(linje)
        if not m: continue
        navn, v = m.groups()
        if i_lemma:
            if navn == 'partOfSpeech': klasse = v
        elif navn == 'writtenForm': form = v
        elif navn == 'msd' and form and ORD.fullmatch(form) and not DEL.match(v) and not UDEN.fullmatch(klasse): ord_.add(form)
with open(sys.argv[2], 'w', encoding='utf8') as f: f.write('\n'.join(sorted(ord_)) + '\n')
print(len(ord_), 'ord')
