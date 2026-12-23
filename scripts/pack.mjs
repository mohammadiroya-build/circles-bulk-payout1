import fs from 'node:fs';
import archiver from 'archiver';

const mode = process.argv[2];
if (mode !== 'source' && mode !== 'build') {
  console.error('Usage: node scripts/pack.mjs <source|build>');
  process.exit(1);
}
if (mode === 'build' && !fs.existsSync('dist')) {
  console.error('dist folder not found. Run "npm run build" first.');
  process.exit(1);
}

fs.mkdirSync('release', { recursive: true });
const out = mode === 'source' ? 'release/circles-bulk-payout-source.zip' : 'release/circles-bulk-payout-build.zip';
const output = fs.createWriteStream(out);
const zip = archiver('zip', { zlib: { level: 9 } });

zip.pipe(output);
if (mode === 'source') {
  zip.glob('**/*', {
    cwd: process.cwd(),
    dot: true,
    ignore: ['node_modules/**', 'dist/**', 'release/**', '.git/**', '.env', '.env.local', ...fs.readdirSync('.', { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith('.')).map((e) => `${e.name}/**`)],
  });
} else {
  zip.directory('dist', 'dist');
  zip.file('scripts/RUN.txt', { name: 'RUN.txt' });
}

await new Promise((resolve, reject) => {
  output.on('close', resolve);
  zip.on('error', reject);
  zip.finalize();
});
const kb = (fs.statSync(out).size / 1024).toFixed(1);
console.log(`${out} (${kb} KB)`);
