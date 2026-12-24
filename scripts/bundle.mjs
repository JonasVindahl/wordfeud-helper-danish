// Samler ES-moduler til én fil uden afhængigheder. Navne på øverste niveau skal være unikke, ellers stopper bygget.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
export function bundle(entry) {
  const seen = new Set(), out = [], names = new Map();
  const visit = (file) => {
    if (seen.has(file)) return; seen.add(file);
    let src = readFileSync(file, 'utf8'); const spaces = [];
    src = src.replace(/^import\s+(?:\{([^}]*)\}|\*\s+as\s+(\w+))\s+from\s+'([^']+)';?[^\n]*$/gm, (_, list, star, from) => {
      if (list && /\bas\b/.test(list)) throw new Error(file + ': omdøbt import er ikke understøttet');
      const f = resolve(dirname(file), from); visit(f); if (star) spaces.push([star, f]); return '';
    });
    if (/^\s*import\s/m.test(src) || /^export\s+default/m.test(src)) throw new Error(file + ': ukendt import eller export');
    const exported = [...src.matchAll(/^export\s+(?:async\s+)?(?:const|let|function|class)\s+(\w+)/gm)].map((m) => m[1]);
    exportsOf.set(file, exported);
    for (const m of src.matchAll(/^(?:export\s+)?(?:async\s+)?(?:const|let|function|class)\s+(\w+)/gm)) { if (names.has(m[1])) throw new Error(`${m[1]} findes både i ${names.get(m[1])} og ${file}`); names.set(m[1], file); }
    const ns = spaces.map(([n, f]) => `const ${n} = { ${exportsOf.get(f).join(', ')} };\n`).join('');
    out.push(ns + src.replace(/^export\s+/gm, '').trim());
  };
  const exportsOf = new Map(); visit(resolve(entry));
  return `(() => {\n'use strict';\n${out.join('\n')}\n})();\n`;
}
