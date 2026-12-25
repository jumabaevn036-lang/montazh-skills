// TUSA — скилл из обучения Нұрсерік (PROXIMA). Один план (plan.js) → два формата.
// node render.mjs 9x16 stills 1 4.5      -> frames/9x16/still_1.jpg … (проверить кадры)
// node render.mjs 16x9 full              -> out/tusa_16x9.mp4 (голос из media/voice.* + звуки)
// node render.mjs 9x16 full 5            -> только первые 5 секунд
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const [fmt = '9x16', mode = 'stills', ...args] = process.argv.slice(2);
if (!['9x16', '16x9'].includes(fmt)) { console.error('Формат: 9x16 или 16x9'); process.exit(1); }
const [W, H] = fmt === '16x9' ? [1920, 1080] : [1080, 1920], DIR = 'frames/' + fmt, OUT = `out/tusa_${fmt}.mp4`;
const FPS = +(process.env.FPS || 60), PAGES = 3;
fs.mkdirSync(DIR, { recursive: true }); fs.mkdirSync('out', { recursive: true });
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(f => fs.existsSync(f));
if (!CHROME) { console.error('Не нашёл Google Chrome. Установи его с google.com/chrome и запусти снова.'); process.exit(1); }
const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, protocolTimeout: 900000,
  args: ['--allow-file-access-from-files', '--disable-web-security', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const open = async () => {
  const p = await browser.newPage();
  await p.setViewport({ width: W, height: H, deviceScaleFactor: +(process.env.DSF || 1) });
  p.on('pageerror', e => console.error('Ошибка на странице:', e.message));
  await p.goto('file:///' + path.resolve('video.html').replace(/\\/g, '/') + '?f=' + fmt, { waitUntil: 'networkidle0' });
  await p.evaluate(() => window.READY);
  return p;
};
const shot = (p, t, file) => p.evaluate(t => render(t), t).then(() => p.screenshot({ path: file, type: 'jpeg', quality: Number(process.env.JPGQ || 92) }));

const page = await open();
const { DUR, SFX } = await page.evaluate(() => ({ DUR: window.DUR, SFX: window.SFX }));

if (mode === 'stills') {
  for (const t of args.map(Number)) await shot(page, t, `${DIR}/still_${t}.jpg`);
  console.log('Кадры в папке ' + DIR);
} else {
  const dur = args[0] ? +args[0] : DUR, n = Math.round(dur * FPS);
  // RESUME=1 node render.mjs full — продолжить с места остановки, готовые кадры не перерисовывать
  if (!process.env.RESUME) fs.readdirSync(DIR).filter(f => f.startsWith('f')).forEach(f => fs.rmSync(DIR + '/' + f));
  // одна вкладка; если кадр завис дольше 30 с — вкладка пересоздаётся и кадр рисуется заново
  let p = page;
  const tryShot = (t, file) => Promise.race([shot(p, t, file), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 30000))]);
  for (let i = 0; i < n; i++) {
    const file = `${DIR}/f${String(i).padStart(5, '0')}.jpg`;
    if (process.env.RESUME && fs.existsSync(file)) continue;
    for (let a = 0; ; a++) {
      try { await tryShot(i / FPS, file); break; }
      catch (e) { if (a > 3) throw e; console.log(`\nкадр ${i} завис, перезапускаю вкладку`); p.close().catch(() => {}); p = await open(); }
    }
    if (i % 30 === 0) process.stdout.write(`\rкадры: ${Math.round(i / n * 100)}%`);
  }
  console.log('\nсклеиваю видео и звук…');
  const inA = [], flt = [], mix = [];
  let k = 1;
  const voice = ['media/voice.m4a', 'media/voice.mp3', 'media/voice.wav'].find(f => fs.existsSync(f));
  if (voice) { inA.push('-i', voice); mix.push(`[${k++}:a]`); }
  if (fs.existsSync('media/music.mp3')) {
    inA.push('-stream_loop', '-1', '-i', 'media/music.mp3');
    flt.push(`[${k}:a]volume=0.07,afade=t=out:st=${(dur - 1.5).toFixed(2)}:d=1.5[mu]`); mix.push('[mu]'); k++;
  }
  SFX.filter(([t, name]) => t >= 0 && t < dur && fs.existsSync(`a/sfx/${name}.wav`)).forEach(([t, name, vol]) => {
    inA.push('-i', `a/sfx/${name}.wav`);
    flt.push(`[${k}:a]adelay=${Math.round(t * 1000)}:all=1,volume=${vol}[s${k}]`); mix.push(`[s${k}]`); k++;
  });
  const a = ['-y', '-framerate', String(FPS), '-i', DIR + '/f%05d.jpg', ...inA];
  if (mix.length) {
    flt.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,atrim=0:${dur},loudnorm=I=-14:TP=-1.5[aout]`);
    a.push('-filter_complex', flt.join(';'), '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  }
  // одно сжатие, сразу в стандартный формат (yuv420p, tv-диапазон) — перекодировать потом не нужно
  a.push('-vf', 'scale=out_range=tv,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', process.env.PRESET || 'medium',
    '-crf', process.env.CRF || '18', '-t', String(dur), '-movflags', '+faststart', OUT);
  execFileSync('ffmpeg', a, { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log('Готово: ' + OUT);
}
await browser.close();
