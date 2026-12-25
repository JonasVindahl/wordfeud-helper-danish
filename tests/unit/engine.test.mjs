import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeWord,normalizeRack} from '../../src/engine/normalize.js';
import {parsePattern,matchTokens,patternToString} from '../../src/engine/pattern.js';
import {encodeDictionary,decodeDictionary} from '../../src/engine/format.js';
import {createSearcher} from '../../src/engine/search.js';
import {LANGS} from '../../src/engine/languages.js';

// Håndregnede eksempler. Danske værdier: A E N R =1, D L O S T =2, B F G I K U =3, H J M P V Y Æ Ø Å =4, C X =8, Z =9
const WORDS=['FX','EX','TRÆNER','TRÆNE','NÆREST','MONETÆR','MONETÆRE','ANANAS','ÅRSDAG','ÆØ','GRØD','BRØD','ØD','D','HUND','MÆNGES','MANGEL','FLASKE','KATTEKILLINGERNES','ZIGZAG','ÅL','LÅ','PIZZA','ET-TAL','SE'];
const S=(w=WORDS,lang='da')=>createSearcher(decodeDictionary(encodeDictionary(w,{lang,alphabet:LANGS[lang].alphabet,version:'t'})),LANGS[lang]);
const run=(rack,f={},s=S())=>s.search({rack,...f}).slice(0,1000);
const one=(rack,word,f={})=>run(rack,f).find(r=>r.word===word);

test('normalisering: NFC, store bogstaver, æøå, dekomponeret å',()=>{
  assert.equal(normalizeWord(' åre\u0301 '.trim()),'ÅRÉ');
  assert.equal(normalizeWord('A\u030Arsdag'),'ÅRSDAG');
  assert.equal(normalizeWord('æøå'),'ÆØÅ');
  assert.deepEqual(normalizeRack('tr æ?_*n',LANGS.da),{letters:'TRÆN',jokers:3,rejected:[]});
  assert.deepEqual(normalizeRack('ab1!',LANGS.da),{letters:'AB',jokers:0,rejected:['1','!']});
});
test('point uden joker',()=>{
  assert.equal(one('NÆRESTX','NÆREST').score,1+4+1+1+2+2);         // 11
  assert.equal(one('ÅRSDAG','ÅRSDAG').score,4+1+2+2+1+3);           // 13
});
test('joker giver 0 for det bogstav, jokeren faktisk dækker',()=>{
  const fx=one('X?','FX');assert.equal(fx.score,8);assert.deepEqual(fx.jokerAt,[0]);
  assert.equal(one('X?','EX').score,8);
  const t=one('TRÆNOE?','TRÆNER');                                   // joker er det andet R
  assert.equal(t.score,2+1+4+1+1);assert.equal(t.jokers,1);assert.deepEqual(t.jokerAt,[5]);
  const mon = one('TRÆNOE?','MONETÆR');
  assert.equal(mon.score,2+1+1+2+4+1+40); assert.equal(mon.bingo,true);       // M er joker, 11, og alle syv egne brikker giver +40
  const z=one('ZIGAG?','ZIGZAG');assert.equal(z.score,9+3+3+1+3);assert.equal(z.bingo,false);    // ét rigtigt Z, ét jokerZ
});
test('+40 bonus gives kun når alle syv egne brikker bruges, aldrig med brætbogstaver talt med',()=>{
  const seks = one('TRÆNOE?','MONETÆR',{pattern:'M*'});                        // M ligger på brættet -> kun 6 egne brikker brugt
  assert.equal(seks.score,4+2+1+1+2+4+1); assert.equal(seks.bingo,false); assert.deepEqual(seks.boardAt,[0]);
  const syv = one('TRÆNOE?','MONETÆRE',{pattern:'M*'});                        // M på brættet + alle 7 egne brikker (joker=E) -> +40
  assert.equal(syv.score,4+2+1+1+2+4+1+0+40); assert.equal(syv.bingo,true); assert.deepEqual(syv.boardAt,[0]); assert.deepEqual(syv.jokerAt,[7]);
  const kunSeks = one('TRÆNOE','MONETÆR',{pattern:'M*'});                      // kun 6 brikker på hånden -> aldrig +40
  assert.equal(kunSeks.score,15); assert.equal(kunSeks.bingo,false);
});
test('dobbelte bogstaver kræver nok brikker',()=>{
  assert.equal(one('ANAS','ANANAS'),undefined);
  assert.equal(one('ANANAS','ANANAS').score,7);
  assert.equal(one('ANAS??','ANANAS').jokers,2);
});
test('kun joker finder ord, og de giver 0',()=>{
  const r=run('??');assert.ok(r.some(x=>x.word==='FX'&&x.score===0));
  assert.ok(!r.some(x=>x.word.length!==2));
});
test('joker kan ikke være bindestreg, og ord uden for 2 til 15 vises ikke',()=>{
  assert.equal(one('ETTAL?','ET-TAL'),undefined);
  assert.equal(one('D','D'),undefined);
  assert.equal(run('KATTEKILLINGERN??').some(r=>r.word==='KATTEKILLINGERNES'),false);
});
test('bræt: faste bogstaver kommer ikke fra stativet, men tæller med i point',()=>{
  const r=one('HUN','HUND',{pattern:'*D'});assert.equal(r.score,4+3+1+2);assert.deepEqual(r.boardAt,[3]);
  const g=one('GR','GRØD',{pattern:'*ØD'});assert.equal(g.score,3+1+4+2);assert.deepEqual(g.boardAt,[2,3]);
  assert.equal(one('GR','ØD',{pattern:'*ØD'}),undefined);            // intet eget bogstav brugt
  assert.equal(one('MNGES','MÆNGES',{pattern:'M..GE*'}),undefined);
  assert.equal(one('ÆNS','MÆNGES',{pattern:'M..GE*'}).score,4+4+1+3+1+2);
  assert.equal(one('?NS','MÆNGES',{pattern:'M..GE*'}).score,4+0+1+3+1+2);
});
test('mønster: . er præcis ét, * er nul eller flere, mellemrum ignoreres, ? på brættet er ét felt',()=>{
  const m=(w,p)=>!!matchTokens([...w],parsePattern(p,LANGS.da).tokens);
  assert.ok(m('MAND','M*'));assert.ok(m('M','M*'));assert.ok(!m('AM','M*'));
  assert.ok(m('GRATIS','..A*'));assert.ok(!m('GRYTIS','..A*'));assert.ok(m('GRA','..A*'));
  assert.ok(m('KÆMPER','*MP*'));assert.ok(m('ABAB','*AB'));assert.ok(!m('MANE','M..'));
  assert.ok(m('MANE','M ? . e'));assert.ok(m('AAAAAAAAAAAAAAB','*A*A*A*A*A*A*A*B'));
  assert.equal(patternToString(parsePattern(' m**..ge* ',LANGS.da).tokens),'M*..GE*');
  assert.deepEqual(parsePattern('M1*',LANGS.da).rejected,['1']);
});
test('længde og sortering',()=>{
  const a=run('ÅLSE',{sort:'alpha'}).map(r=>r.word);assert.deepEqual(a,['LÅ','SE','ÅL']);   // dansk rækkefølge: Å til sidst
  assert.deepEqual(run('TRÆNER',{sort:'length'}).map(r=>r.word),['TRÆNER','TRÆNE']);
  assert.ok(run('TRÆNERS',{min:6,max:6}).every(r=>r.word.length===6));
});
test('tomt eller ugyldigt input giver intet og kaster ikke',()=>{
  for(const q of ['','   ','123'])assert.equal(S().search({rack:q}).total,0);
  assert.equal(S().search({rack:'TRÆNE',pattern:'QX*'}).total,0);
});
test('format: rundtur bevarer alle ord, dubletter efter normalisering samles',()=>{
  const d=decodeDictionary(encodeDictionary(['æble','ÆBLE','Åby','zebra'],{lang:'da',alphabet:LANGS.da.alphabet,version:'v1'}));
  assert.equal(d.count,3);assert.equal(d.version,'v1');assert.deepEqual([0,1,2].map(i=>d.word(i)),['ZEBRA','ÆBLE','ÅBY']);
});
test('format: ødelagt data afvises',()=>{
  const t=encodeDictionary(WORDS,{lang:'da',alphabet:LANGS.da.alphabet,version:'v'});
  assert.throws(()=>decodeDictionary(t.slice(0,-10)),/ordbog/i);
  assert.throws(()=>decodeDictionary(t.replace(/^wf1/,'wf9')),/format/i);
  assert.throws(()=>decodeDictionary('<!doctype html><html>'),/format/i);
});
