import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const cikti = 'dist';
fs.rmSync(cikti, { recursive: true, force: true });
const ortak = { bundle: true, minify: !process.argv.includes('--acik'), logLevel: 'warning', charset: 'utf8', legalComments: 'none' };

await Promise.all([
  build({ ...ortak, entryPoints: { ana: 'src/ana/ana.js' }, outdir: cikti, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'], define: { 'import.meta.dirname': '__dirname' } }),
  build({ ...ortak, entryPoints: { onyukleme: 'src/ana/onyukleme.js' }, outdir: cikti, outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', external: ['electron'] }),
  // three.js yalnızca bir model açılınca yüklenir: ayrı parçaya bölünür.
  build({ ...ortak, entryPoints: { app: 'src/ui/app.js' }, outdir: path.join(cikti, 'ui'), format: 'esm', splitting: true, target: 'chrome140', loader: { '.svg': 'text', '.woff2': 'file' }, assetNames: 'yazi/[name]', external: ['cizim/*'] }),
]);

fs.copyFileSync('src/ui/index.html', path.join(cikti, 'ui/index.html'));
if (fs.existsSync('src/ui/simge.ico')) fs.copyFileSync('src/ui/simge.ico', path.join(cikti, 'ui/simge.ico'));
fs.cpSync('src/ui/cizim', path.join(cikti, 'ui/cizim'), { recursive: true });
const draco = 'node_modules/three/examples/jsm/libs/draco/gltf';
fs.mkdirSync(path.join(cikti, 'ui/draco'), { recursive: true });
for (const d of ['draco_decoder.wasm', 'draco_wasm_wrapper.js']) fs.copyFileSync(path.join(draco, d), path.join(cikti, 'ui/draco', d));
