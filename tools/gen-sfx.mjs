// Makes the sound files of the game with ElevenLabs, from the list in tools/sfx.json.
//
//   npm run sfx                 make every sound that has no file yet in assets/audio/sfx
//   npm run sfx -- --list       only say what is there and what is missing; nothing is sent
//   npm run sfx -- <name> ...   make these again, replacing their files
//   npm run sfx -- --board      only write tools/soundboard.html again: every sound with a play button, to listen through
//
// The list has two parts. What is under `unused` was made and paid for, but nothing plays it any more: those files are in
// assets/audio/unused, where the game does not look. To use one again, move its entry back to `sounds` and its file back to sfx.
//
// What is under `menu` is heard in the menu and the lobby: the click of a button, and the music. Those files are in
// assets/audio/menu, which only src/audio/menuAudio.ts reads. An entry with `music` is made by the music model of ElevenLabs
// (MUSIC_MODEL), which is paid for in another way than sounds are.
//
// Each sound that is made costs ElevenLabs credits, by the second. A sound that has a file is never made again unless it
// is named. The key comes from ELEVENLABS_API_KEY: of this shell, or on Windows of the user's own environment. It is
// never printed and never written anywhere. Settings and prices: design/systems/effects.md, section 3.7.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const folder = new URL('assets/audio/sfx/', root);
const menuFolder = new URL('assets/audio/menu/', root);
const { model, format, sounds, unused, menu = [] } = JSON.parse(readFileSync(new URL('tools/sfx.json', root), 'utf8'));
const MUSIC_MODEL = 'music_v2_5';
const args = process.argv.slice(2);
const named = args.filter((a) => !a.startsWith('--'));
const all = [...sounds, ...menu];
const file = (name) => new URL(`${name}.mp3`, menu.some((s) => s.name === name) ? menuFolder : folder);

const unknown = named.filter((name) => !all.some((s) => s.name === name));
if (unknown.length) {
  console.error(`Not under \`sounds\` or \`menu\` in tools/sfx.json: ${unknown.join(', ')}`);
  process.exit(1);
}

/** A page to listen through all of them: open it in a browser, straight from the folder. */
function board() {
  const plain = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const table = (list, from, use) => `<table><tr><th>Tên</th><th>Nghe</th><th>${use}</th><th>Câu mô tả đã gửi</th></tr>
${list.map((s) => `<tr><td><code>${s.name}</code><br>${s.seconds} s${s.loop ? ', chạy vòng' : ''}</td>
<td>${existsSync(new URL(`${from}${s.name}.mp3`, root)) ? `<audio controls preload="none"${s.loop ? ' loop' : ''} src="../${from}${s.name}.mp3"></audio>` : 'chưa có file'}</td>
<td>${plain(s.use)}</td><td class="prompt">${plain(s.prompt)}</td></tr>`).join('\n')}
</table>`;
  writeFileSync(new URL('tools/soundboard.html', root), `<!doctype html>
<html lang="vi"><meta charset="utf-8"><title>Junk Battle: nghe thử âm thanh</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:24px;max-width:1100px}table{border-collapse:collapse;width:100%}
td,th{border-top:1px solid #8884;padding:8px 10px;vertical-align:top;text-align:left}audio{width:260px}.prompt{color:#777;font-size:13px}</style>
<h1>Junk Battle: nghe thử âm thanh</h1>
<p>File trong <code>assets/audio/sfx/</code>, gen từ <code>tools/sfx.json</code>. Âm nào chưa đúng: sửa câu mô tả rồi chạy
<code>npm run sfx -- &lt;tên&gt;</code>. Trang này do <code>tools/gen-sfx.mjs</code> viết ra, đừng sửa tay.</p>
${table(sounds, 'assets/audio/sfx/', 'Dùng cho')}
<h2>Menu</h2>
<p>File trong <code>assets/audio/menu/</code>: tiếng bấm nút và nhạc nền của menu, phòng chờ.</p>
${table(menu, 'assets/audio/menu/', 'Dùng cho')}
<h2>Không dùng nữa</h2>
<p>Game không phát và không tải các file này. Chúng nằm trong <code>assets/audio/unused/</code>, giữ lại để dùng cho skill khác.</p>
${table(unused, 'assets/audio/unused/', 'Từng dùng cho')}
</html>
`);
}

if (args.includes('--board')) {
  board();
  console.log('tools/soundboard.html is written.');
  process.exit(0);
}

if (args.includes('--list')) {
  for (const s of all) console.log(`${existsSync(file(s.name)) ? 'there  ' : 'MISSING'}  ${s.name.padEnd(16)} ${s.seconds} s${s.loop ? ', loop' : ''}${s.music ? ', music' : ''}`);
  process.exit(0);
}

const wanted = all.filter((s) => (named.length ? named.includes(s.name) : !existsSync(file(s.name))));
if (wanted.length === 0) {
  console.log('Every sound in tools/sfx.json has its file. Name one to make it again.');
  process.exit(0);
}

/** The key, without ever showing it. A shell that was opened before the key was set does not have it, so Windows is asked too. */
function key() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  if (process.platform === 'win32') {
    try {
      const found = /ELEVENLABS_API_KEY\s+REG_\w+\s+(\S+)/.exec(execFileSync('reg', ['query', 'HKCU\\Environment', '/v', 'ELEVENLABS_API_KEY'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
      if (found) return found[1];
    } catch {
      // not set there either
    }
  }
  console.error('ELEVENLABS_API_KEY is not set. Nothing was sent.');
  process.exit(1);
}

mkdirSync(folder, { recursive: true });
mkdirSync(menuFolder, { recursive: true });
const secret = key();
let seconds = 0;
let failed = 0;
// One after the other: the plan allows only a few requests at a time.
for (const s of wanted) {
  const response = await fetch(`https://api.elevenlabs.io/v1/${s.music ? 'music' : 'sound-generation'}?output_format=${format}`, {
    method: 'POST',
    headers: { 'xi-api-key': secret, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify(s.music
      ? { prompt: s.prompt, model_id: MUSIC_MODEL, music_length_ms: Math.round(s.seconds * 1000), force_instrumental: true }
      : { text: s.prompt, model_id: model, duration_seconds: s.seconds, prompt_influence: s.influence ?? 0.6, loop: !!s.loop }),
  });
  if (!response.ok) {
    failed++;
    // What the service says about a refusal can hold nothing secret, but is cut short all the same.
    console.error(`${s.name}: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
    if (response.status === 401 || response.status === 402 || response.status === 403) break; // the key or the credits: the rest would fail the same way
    continue;
  }
  writeFileSync(file(s.name), Buffer.from(await response.arrayBuffer()));
  seconds += s.seconds;
  console.log(`${s.name}: ${s.seconds} s asked for, ${statSync(file(s.name)).size} bytes`);
}
board();
console.log(`Made ${wanted.length - failed} of ${wanted.length} sounds, ${seconds.toFixed(1)} seconds in all. Listen: tools/soundboard.html`);
process.exit(failed ? 1 : 0);
