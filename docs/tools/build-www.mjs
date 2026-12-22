// Copies the web game into www/ for Capacitor (native iOS/Android shells).
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
for (const entry of ['index.html', 'styles.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png', 'sw.js', 'src', 'assets']) {
  cpSync(join(root, entry), join(www, entry), { recursive: true });
}
console.log('www/ built for Capacitor');
