import { build } from 'esbuild';
import { readFileSync as file, writeFileSync } from 'node:fs';
const read = (p) => file(p, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2021',
  minify: true,
  write: false,
  legalComments: 'inline',
});
const fonts = [
  ['barlow-condensed', 'Condensed', 900, 'italic'],
  ['barlow', 'Barlow', 600, 'normal'],
  ['barlow', 'Barlow', 800, 'normal'],
];
let css = '';
for (const [folder, family, weight, style] of fonts) {
  for (const set of ['latin-ext', 'latin']) {
    const name = folder + '-' + set + '-' + weight + '-' + style;
    const src = file('node_modules/@fontsource/' + folder + '/files/' + name + '.woff2').toString('base64');
    css +=
      '@font-face{font-family:' +
      family +
      ';font-weight:' +
      weight +
      ';font-style:' +
      style +
      ';font-display:swap;src:url(data:font/woff2;base64,' +
      src +
      ') format("woff2");' +
      (set === 'latin' ? 'unicode-range:U+0000-00FF,U+2000-206F;' : '') +
      '}\n';
  }
}
const licenses = ['three/LICENSE', '@fontsource/barlow/LICENSE', '@fontsource/barlow-condensed/LICENSE']
  .map((p) => read('node_modules/' + p))
  .join('\n');
const html = read('src/index.html')
  .replace('/*STYLES*/', () => css + read('src/game.css'))
  .replace('/*SCRIPT*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script'));
writeFileSync('Emberfall.html', html + '\n<!--\n' + licenses.replaceAll('--', '—') + '\n-->\n');
