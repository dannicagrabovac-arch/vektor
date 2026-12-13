import { execSync } from 'node:child_process';
import fs from 'node:fs';
const run = (c) => { console.log('> ' + c); execSync(c, { stdio: 'inherit' }); };
run('npx prisma generate --schema server/prisma/schema.prisma');
for (const d of ['app', 'admin']) run(`npm --prefix ${d} ci && npm --prefix ${d} run build`);
fs.rmSync('public', { recursive: true, force: true });
fs.cpSync('server/public/app', 'public', { recursive: true });
fs.cpSync('server/public/admin', 'public/admin', { recursive: true });
