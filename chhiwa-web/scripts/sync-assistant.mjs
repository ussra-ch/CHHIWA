// Run after editing the backend portable decision layer. Both repositories remain standalone.
import { copyFileSync } from 'node:fs';
copyFileSync(new URL('../../chhiwa-api/src/chatbot/assistant.ts', import.meta.url), new URL('../src/assistant.ts', import.meta.url));
