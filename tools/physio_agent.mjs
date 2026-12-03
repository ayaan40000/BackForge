// Writes agents/physio/PROMPT.md from app/js/engine/physio.js (the single source).
//   node tools/physio_agent.mjs           → print it
//   node tools/physio_agent.mjs --write   → write the file (tests/landmarks.test.mjs checks it is in sync)
import fs from 'fs';
import { PHYSIO_PROMPT } from '../app/js/engine/physio.js';
const out = new URL('../agents/physio/PROMPT.md', import.meta.url);
if (process.argv.includes('--write')) { fs.writeFileSync(out, PHYSIO_PROMPT.trim() + '\n'); console.log('wrote agents/physio/PROMPT.md'); }
else process.stdout.write(PHYSIO_PROMPT);
