import { build } from 'esbuild';
import { mkdirSync, copyFileSync, cpSync } from 'node:fs';
mkdirSync('dist/public', { recursive: true });
await build({ entryPoints: ['client/src/main.jsx'], bundle: true, minify: true, format: 'iife', target: 'es2020', jsx: 'automatic', jsxImportSource: 'preact', charset: 'utf8', outfile: 'dist/public/app.js' });
await build({ entryPoints: ['client/src/styles.css'], minify: true, bundle: true, charset: 'utf8', outfile: 'dist/public/styles.css' });
copyFileSync('client/index.html', 'dist/public/index.html');
cpSync('client/img', 'dist/public/img', { recursive: true });
console.log('built');
