import { mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
mkdirSync('backups', { recursive: true, mode: 0o700 });
const filename = `backups/chhiwa-${new Date().toISOString().replaceAll(':', '-')}.dump`;
const fd = openSync(filename, 'wx', 0o600);
let result;
try {
  result = spawnSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'db',
      'sh',
      '-c',
      'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc',
    ],
    { stdio: ['ignore', fd, 'inherit'] },
  );
} finally {
  closeSync(fd);
}
if (result.error || result.status !== 0) {
  unlinkSync(filename);
  throw (
    result.error ?? new Error(`Backup failed with exit code ${result.status}`)
  );
}
console.log(`Backup saved to ${filename}`);
