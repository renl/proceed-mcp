#!/usr/bin/env node
// Build the Windows x64 Node-API prebuilt for the ownership addon.
//
// Row 13 of recover-unreachable-broker-ownership. Run it inside an MSVC x64
// developer shell with the pinned Node 24.22.2 headers and import library:
//
//   node scripts/build-native-win32-x64.mjs \
//     --nodedir <node-v24.22.2-headers-root> --node-lib <win-x64/node.lib>
//
// The addon targets stable Node-API 8 explicitly. This recipe ships no
// binding.gyp, install hook, download or compiler fallback: it refuses when
// cl.exe is not already on PATH and never installs or changes a global
// environment. Object files stay in the ignored project scratch directory.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

const NAPI_VERSION = '8';
const SOURCE = 'native/ownership/proceed-ownership.cc';
const DEFAULT_OUT = 'prebuilds/win32-x64/proceed-ownership.node';
const DEFAULT_OBJ_DIR = '.scratch/native-ownership-build';

function fail(message) {
  console.error(`build-native-win32-x64: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const options = { out: DEFAULT_OUT, objDir: DEFAULT_OBJ_DIR };
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index];
    const value = argv[index + 1];
    if (!['--nodedir', '--node-lib', '--out', '--obj-dir'].includes(name)) {
      fail(`unknown argument ${name}`);
    }
    if (value === undefined) fail(`${name} needs a value`);
    index += 1;
    if (name === '--nodedir') options.nodedir = value;
    if (name === '--node-lib') options.nodeLib = value;
    if (name === '--out') options.out = value;
    if (name === '--obj-dir') options.objDir = value;
  }
  if (!options.nodedir) fail('--nodedir is required');
  if (!options.nodeLib) fail('--node-lib is required');
  return options;
}

const options = parseArgs(process.argv.slice(2));
const includeDir = resolve(options.nodedir, 'include', 'node');
const nodeApiHeader = join(includeDir, 'node_api.h');
const nodeLib = resolve(options.nodeLib);
const source = resolve(SOURCE);
const outFile = resolve(options.out);
const objDir = resolve(options.objDir);

if (!existsSync(nodeApiHeader)) {
  fail(`missing Node-API header ${nodeApiHeader}`);
}
if (!existsSync(nodeLib)) fail(`missing import library ${nodeLib}`);
if (!existsSync(source)) fail(`missing source ${source}`);

mkdirSync(dirname(outFile), { recursive: true });
mkdirSync(objDir, { recursive: true });

const args = [
  '/nologo',
  '/LD',
  '/MD',
  '/O2',
  '/W3',
  '/EHsc',
  '/std:c++17',
  '/utf-8',
  `/DNAPI_VERSION=${NAPI_VERSION}`,
  `/I${includeDir}`,
  `/Fo${objDir}${sep}`,
  `/Fd${join(objDir, 'proceed-ownership.pdb')}`,
  source,
  '/link',
  '/DLL',
  `/OUT:${outFile}`,
  `/IMPLIB:${join(objDir, 'proceed-ownership.lib')}`,
  nodeLib,
  'ntdll.lib',
];

console.log(`cl ${args.join(' ')}`);
const result = spawnSync('cl.exe', args, { stdio: 'inherit', shell: false });
if (result.error) {
  fail(
    `cl.exe could not run (${result.error.code || result.error.message}); ` +
      'open an MSVC x64 developer shell first'
  );
}
if (result.status !== 0) fail(`cl.exe exited ${result.status}`);
if (!existsSync(outFile)) {
  fail(`cl.exe reported success but ${outFile} is absent`);
}

console.log(`artifact: ${outFile}`);
console.log(`bytes: ${statSync(outFile).size}`);
