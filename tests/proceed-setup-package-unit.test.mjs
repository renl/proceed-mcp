// Static package admission only, not installed-package/upgrade proof.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { computePackedInputs } from '../scripts/release-policy-digest.mjs';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const prebuiltPath = 'prebuilds/win32-x64/proceed-ownership.node';

test('PACKAGE-LIFETIME: ordinary install/replacement has no credential lifecycle hook or bundled state', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  for (const name of [
    'preinstall',
    'install',
    'postinstall',
    'preuninstall',
    'uninstall',
    'postuninstall',
  ])
    assert.equal(
      manifest.scripts?.[name],
      undefined,
      'installation must not invoke secret setup or delete external artifacts',
    );
  for (const entry of ['bin', 'src', 'README.md']) assert.ok(manifest.files.includes(entry));
  for (const entry of manifest.files)
    assert.ok(!/^(\.|\*|\.env|\.proceed-mcp|state|credentials)(\/|$)/.test(entry));
  assert.equal(manifest.bin['proceed-mcp'], 'bin/proceed-mcp.js');
});

test('PACKAGE-ADMISSION: the exact prebuilt is allowlisted and included in the installed-byte digest', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifest.files, ['bin', 'src', 'README.md', prebuiltPath]);
  assert.equal(manifest.os, undefined, 'no root os restriction');
  assert.equal(manifest.cpu, undefined, 'no root cpu restriction');
  assert.equal(manifest.bin['proceed-mcp'], 'bin/proceed-mcp.js');
  assert.deepEqual(manifest.exports, { './tui': './src/harness/tui-entry.js' });
  assert.deepEqual(manifest.engines, { node: '>=24' });

  const scratch = join(packageRoot, '.scratch', 'package-admission');
  await mkdir(scratch, { recursive: true });
  const installDir = await mkdtemp(join(scratch, 'installed-'));
  try {
    for (const path of ['package.json', 'README.md', 'LICENSE']) {
      await cp(join(packageRoot, path), join(installDir, path));
    }
    for (const directory of ['bin', 'src']) {
      await cp(join(packageRoot, directory), join(installDir, directory), { recursive: true });
    }
    await mkdir(join(installDir, 'prebuilds', 'win32-x64'), { recursive: true });
    await cp(join(packageRoot, prebuiltPath), join(installDir, prebuiltPath));

    const bytes = await readFile(join(installDir, prebuiltPath));
    assert.ok(bytes.length > 0, 'the admitted prebuilt carries bytes');
    const expected = {
      path: prebuiltPath,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
    };
    const digest = await computePackedInputs({ installDir, root: packageRoot });
    assert.deepEqual(
      digest.files.find((entry) => entry.path === prebuiltPath),
      expected,
      'the installed-byte digest binds the exact prebuilt path, bytes and hash',
    );
    assert.equal(
      digest.files.filter((entry) => entry.path.startsWith('prebuilds/')).length,
      1,
      'no other prebuilt is admitted',
    );
    for (const entry of digest.files) {
      assert.ok(
        entry.path === prebuiltPath ||
          /^(?:package\.json|README\.md|LICENSE|(?:bin|src)\/[a-zA-Z0-9_./-]+\.js)$/.test(
            entry.path,
          ),
        `unexpected installed path ${entry.path}`,
      );
    }
  } finally {
    await rm(installDir, { recursive: true });
  }
});
