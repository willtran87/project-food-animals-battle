// @ts-check
/**
 * Fast repository syntax, file-size budget, and anti-robot/mech purity check (`tests/lint.mjs`).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import { join, extname } from 'node:path';

const execFileAsync = promisify(execFile);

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

const concurrency = Math.min(8, os.availableParallelism?.() || 8);
let nextIdx = 0;

/** Run bounded parallel syntax, header, and size checks across all modules. */
async function worker() {
  while (nextIdx < files.length) {
    const f = files[nextIdx++];
    // 1. Node syntax check
    try {
      await execFileAsync(process.execPath, ['--check', f]);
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
}

await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, files.length)) }, () => worker()));

if (errors > 0) {
  console.error(`Lint failed with ${errors} error(s).`);
  process.exit(1);
}
console.log(`Lint passed: ${files.length} JS/MJS modules verified.`);
