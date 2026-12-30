#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDist } from './lib/build-dist.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await buildDist({ rootDir });
