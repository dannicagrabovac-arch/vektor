import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
for (const d of ['app', 'admin']) {
  console.log(`> build ${d}`);
  execSync('npm run build', { cwd: path.join(root, d), stdio: 'inherit' });
}
