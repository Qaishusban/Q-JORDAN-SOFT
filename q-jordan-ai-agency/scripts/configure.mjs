// Server configuration is read only by api/agency.js at runtime.
import {writeFileSync} from 'node:fs';
writeFileSync('dist/cloud-config.js','window.QJA_CONFIG={};\n');
