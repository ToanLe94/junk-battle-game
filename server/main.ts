import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { start } from './start';

// npm run host: builds the game and starts this. PORT and HOST say where it listens; HOST=127.0.0.1 keeps it to this computer.

const port = Number(env.PORT ?? 2567);
const hostname = env.HOST;
const site = fileURLToPath(new URL('../dist', import.meta.url));

await start(port, hostname, existsSync(site) ? site : undefined);

const others = hostname ? [] : Object.values(networkInterfaces()).flat().filter((n) => n?.family === 'IPv4' && !n.internal).map((n) => n!.address);
console.log(`Junk Battle server
  Máy này:            http://localhost:${port}
${others.map((address) => `  Máy khác cùng mạng: http://${address}:${port}\n`).join('')}`);
