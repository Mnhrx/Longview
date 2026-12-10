#!/usr/bin/env node
// Builds neonlanes/index.html: embeds art/*.png as base64 and inlines all scripts into src/shell.html.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const order = ['cards', 'engine', 'ai', 'economy', 'art', 'ui', 'battle', 'tests'];
const art = fs.readdirSync(path.join(root, 'art')).filter(f => f.endsWith('.png')).sort()
  .map(f => `${JSON.stringify(f.replace(/\.png$/, ''))}:"data:image/png;base64,${fs.readFileSync(path.join(root, 'art', f)).toString('base64')}"`).join(',\n');
let js = order.map(n => `/* ===== ${n}.js ===== */\n` + fs.readFileSync(path.join(root, 'src', n + '.js'), 'utf8')).join('\n');
if (!js.includes('/*ART_DATA*/')) throw new Error('ART_DATA marker missing');
js = js.replace('/*ART_DATA*/', () => art);
const shell = fs.readFileSync(path.join(root, 'src', 'shell.html'), 'utf8');
if (!shell.includes('/*SCRIPTS*/')) throw new Error('SCRIPTS marker missing');
const out = shell.replace('/*SCRIPTS*/', () => js.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(path.join(root, 'index.html'), out);
console.log('index.html', (out.length / 1024).toFixed(0) + ' KB');
