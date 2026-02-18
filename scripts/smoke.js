#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
const cliPath = path.join(root, 'src', 'index.js');

const fail = msg => {
  console.error(`smoke: ${msg}`);
  process.exit(1);
};

if (!fs.existsSync(pkgPath)) fail('package.json is missing');
if (!fs.existsSync(cliPath)) fail('src/index.js is missing');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

if (!pkg.bin || pkg.bin.weathertui !== 'src/index.js') {
  fail('bin.weathertui must point to src/index.js');
}

const cliSource = fs.readFileSync(cliPath, 'utf8');
if (!cliSource.startsWith('#!/usr/bin/env node')) {
  fail('src/index.js is missing a node shebang');
}

console.log('smoke: ok');
