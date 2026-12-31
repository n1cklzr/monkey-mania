// Sets the admin password:  npm run password -- "my new password"
// Only a salted hash is written to js/lock.js. Everyone has to type the new password once after you publish it.
import { writeFileSync } from 'node:fs';
import { randomBytes, pbkdf2Sync } from 'node:crypto';

const pw = process.argv[2]?.trim();
if (!pw || pw.length < 8) { console.error('Usage: npm run password -- "at least 8 characters"'); process.exit(1); }
const salt = randomBytes(16).toString('hex'), rounds = 600000;
const hash = pbkdf2Sync(pw, Buffer.from(salt, 'hex'), rounds, 32, 'sha256').toString('hex');
writeFileSync(new URL('../js/lock.js', import.meta.url), `// Written by tools/set-password.js. Set LOCKED to false to open the game to everyone.\nexport const LOCKED = true;\nexport const SALT = '${salt}';\nexport const ROUNDS = ${rounds};\nexport const HASH = '${hash}';\n`);
console.log('Password changed.');
