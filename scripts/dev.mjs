// Lance l'API, la plateforme du siège et le site public ensemble : npm run dev
// (l'appli tablette se lance à part avec `npm run terrain`, elle a besoin de son propre terminal).
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const apps = [
  ['api', 'apps/api', ['start'], '\x1b[35m'],
  ['siege', 'apps/siege', ['run', 'dev'], '\x1b[34m'],
  ['site', 'apps/site', ['run', 'dev'], '\x1b[32m'],
];

const children = apps.map(([name, dir, args, c]) => {
  const p = spawn(npm, args, { cwd: resolve(root, dir), shell: process.platform === 'win32', env: process.env });
  const out = (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`${c}[${name}]\x1b[0m ${l}`));
  p.stdout.on('data', out);
  p.stderr.on('data', out);
  p.on('exit', (code) => console.log(`${c}[${name}]\x1b[0m arrêté (code ${code})`));
  return p;
});

const stop = () => children.forEach((p) => p.kill());
process.on('SIGINT', () => { stop(); process.exit(0); });
process.on('SIGTERM', () => { stop(); process.exit(0); });
console.log('API http://localhost:4000 | Siège http://localhost:5173 | Site http://localhost:5174 | Ctrl+C pour tout arrêter');
