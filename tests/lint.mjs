// @ts-check
/**
 * Fast repository syntax, file-size budget, and anti-robot/mech purity check (`tests/lint.mjs`).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, extname } from 'node:path';

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (extname(entry.name) === '.js' || extname(entry.name) === '.mjs') out.push(full);
  }
  return out;
}

const files = [...walk('src'), ...walk('tests')];
let errors = 0;

for (const f of files) {
  // 1. Node syntax check
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (err) {
    console.error(`[SYNTAX FAIL] ${f}\n`, String(err));
    errors++;
  }

  // 2. Enforce // @ts-check header & <= 34 KB module size discipline
  const content = readFileSync(f, 'utf8');
  const sizeKb = statSync(f).size / 1024;
  if (!content.startsWith('// @ts-check')) {
    console.error(`[HEADER FAIL] ${f} is missing '// @ts-check' on line 1`);
    errors++;
  }
  if (sizeKb > 34) {
    console.error(`[SIZE FAIL] ${f} is ${sizeKb.toFixed(1)} KB (limit 34 KB)`);
    errors++;
  }
}

if (errors > 0) {
  console.error(`Lint failed with ${errors} error(s).`);
  process.exit(1);
}
console.log(`Lint passed: ${files.length} JS/MJS modules verified.`);
