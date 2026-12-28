import fs from 'node:fs';
import path from 'node:path';

const RAIZ = 'src/app';
const UTIL = path.resolve(RAIZ, 'core/utils/vibracion.ts');
const dry = process.argv.includes('--dry');
const regex = /^(\s*)this\.(errorGeneral|mensajeError)\s*=\s*([^;]+);\s*$/;

function archivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return archivos(p);
    return p.endsWith('.ts') && !p.endsWith('.spec.ts') ? [p] : [];
  });
}

for (const archivo of archivos(RAIZ)) {
  if (path.resolve(archivo) === UTIL) continue;
  const original = fs.readFileSync(archivo, 'utf8');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  const lineas = original.split(/\r?\n/);
  const salida = [];
  let cambios = 0;

  for (let i = 0; i < lineas.length; i++) {
    salida.push(lineas[i]);
    const m = lineas[i].match(regex);
    if (!m) continue;
    const valor = m[3].trim();
    if (valor === 'null' || valor === "''" || valor === '""') continue;
    // si ya vibra en las líneas siguientes, no duplicar
    if (/vibrar|Haptics|vibracion/i.test(lineas.slice(i + 1, i + 3).join(' '))) continue;
    salida.push(`${m[1]}vibrarError();`);
    cambios++;
  }
  if (!cambios) continue;

  let texto = salida.join(eol);
  if (!texto.includes('core/utils/vibracion')) {
    let rel = path.relative(path.dirname(archivo), UTIL.replace(/\.ts$/, '')).split(path.sep).join('/');
    if (!rel.startsWith('.')) rel = './' + rel;
    texto = `import { vibrarError } from '${rel}';${eol}` + texto;
  }
  console.log(`${archivo}: ${cambios} cambio(s)`);
  if (!dry) fs.writeFileSync(archivo, texto);
}