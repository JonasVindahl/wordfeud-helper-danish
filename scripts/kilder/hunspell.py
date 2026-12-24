#!/usr/bin/env python3
"""Folder en stavekontrol ud til en ordliste. Bruges til portugisisk. Kræver: pip install spylls
   python3 scripts/kilder/hunspell.py dictionaries/pt/kilde/pt_PT dictionaries/pt/words.txt
Med: ordformer på 2 til 15 bogstaver med lille begyndelsesbogstav, altså ikke navne."""
import re, sys
from spylls.hunspell import Dictionary

ORD = re.compile(r'[a-záàâãäéèêëíïóôõöúüçñ]{2,15}')
d = Dictionary.from_files(sys.argv[1]); aff = d.aff; ud = set()
UDEN = {aff.ONLYINCOMPOUND, aff.FORBIDDENWORD}

def led(ord_, flag):
    for f in flag:
        for s in aff.SFX.get(f, []):
            if s.cond_regexp.search(ord_) and ord_.endswith(s.strip or ''):
                yield ord_[:len(ord_) - len(s.strip or '')] + s.add, s.flags, s.crossproduct, True
        for p in aff.PFX.get(f, []):
            if p.cond_regexp.search(ord_) and ord_.startswith(p.strip or ''):
                yield p.add + ord_[len(p.strip or ''):], p.flags, p.crossproduct, False

for w in d.dic.words:
    flag = set(w.flags)
    if flag & UDEN: continue
    if aff.NEEDAFFIX not in flag: ud.add(w.stem)
    for form, flere, kryds, endelse in led(w.stem, flag):
        ud.add(form)
        for x in led(form, set(flere)): ud.add(x[0])
        if kryds and endelse:
            for x in led(form, {f for f in flag if f in aff.PFX}): ud.add(x[0])
ud = sorted(w for w in ud if ORD.fullmatch(w))
with open(sys.argv[2], 'w', encoding='utf8') as f: f.write('\n'.join(ud) + '\n')
print(len(ud), 'ord')
