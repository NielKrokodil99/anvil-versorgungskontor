import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const runtime=resolve('.sites-runtime');mkdirSync(resolve(runtime,'npm'),{recursive:true});mkdirSync(resolve(runtime,'bin'),{recursive:true});
const response=await fetch('https://registry.npmjs.org/npm/latest',{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('npm-Metadaten nicht erreichbar.');const metadata=await response.json();
const archive=await fetch(metadata.dist.tarball,{signal:AbortSignal.timeout(60000)});if(!archive.ok)throw Error('npm-Paket nicht erreichbar.');
const tarPath=resolve(runtime,'npm.tgz');writeFileSync(tarPath,Buffer.from(await archive.arrayBuffer()));execFileSync('tar',['-xzf',tarPath,'-C',resolve(runtime,'npm'),'--strip-components','1']);
writeFileSync(resolve(runtime,'bin/npm.cmd'),`@echo off\r\n"${process.execPath}" "%~dp0..\\npm\\bin\\npm-cli.js" %*\r\n`);console.log('npm für dieses Projekt vorbereitet.');
