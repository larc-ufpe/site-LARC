// Verificação automática antes de publicar: sintaxe, declarações duplicadas entre scripts,
// arquivos referenciados que não existem e ids repetidos nas páginas.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let erros = 0;
const falha = m => { console.error('✗ ' + m); erros++; };

for (const arq of fs.readdirSync(raiz).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(raiz, arq), 'utf8');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const repetidos = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  if (repetidos.length) falha(`${arq}: ids repetidos: ${repetidos.join(', ')}`);

  for (const m of html.matchAll(/(?:src|href)="(\.\/[^"#?]+)/g)) {
    if (!fs.existsSync(path.join(raiz, m[1]))) falha(`${arq}: arquivo não encontrado: ${m[1]}`);
  }

  const partes = [];
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type="application\/ld\+json"/.test(m[1])) continue;
    const src = /\ssrc="(\.\/[^"?]+)/.exec(m[1]);
    if (src && fs.existsSync(path.join(raiz, src[1]))) partes.push(fs.readFileSync(path.join(raiz, src[1]), 'utf8'));
    else if (!src && m[2].trim()) partes.push(m[2]);
  }
  try { new vm.Script(partes.join('\n;\n'), { filename: arq }); }
  catch (e) { falha(`${arq}: erro de sintaxe ou declaração repetida entre scripts: ${e.message}`); }
}

if (erros) { console.error(`\n${erros} problema(s) encontrado(s).`); process.exit(1); }
console.log('✓ Tudo certo: scripts e páginas verificados.');
