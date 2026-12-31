// Inputs in .qa are the Freesound edits credited in public/ALPINE-CREDITS.txt.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('public/sounds', { recursive: true })
for (const [name, source, start, length, pitch, loop] of [
  ['veloce-idle', 457733, 16.4, 3.7, 1, true],
  ['veloce', 457733, 47.1, 3.3, 1, true],
  ['altis', 840649, 0.31, 3.9, 0.985, true],
  ['montclair', 840649, 0.31, 3.9, 1, true],
  ['veloce-horn', 643125, 3.78, 0.8, 1.065, false],
  ['altis-horn', 563897, 0, 0.6, 1, false],
  ['montclair-horn', 322130, 1.11, 0.7, 0.836, false],
]) {
  const rate = 32000
  const b = execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-ss',
    String(start),
    '-t',
    String(length),
    '-i',
    '.qa/' + source + '.mp3',
    '-ac',
    '1',
    '-ar',
    String(rate),
    '-af',
    'highpass=f=38,lowpass=f=' + (loop ? 3400 : 5700),
    '-f',
    'f32le',
    'pipe:1',
  ])
  const pcm = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
  const fade = loop ? Math.round(0.14 * rate) : 0,
    N = pcm.length - fade
  let power = 0
  for (let i = 0; i < N; i++) {
    if (i < fade) {
      const w = 0.5 - 0.5 * Math.cos((i * Math.PI) / fade)
      pcm[i] = pcm[i] * w + pcm[N + i] * (1 - w)
    }
    if (!loop) pcm[i] *= Math.min(1, i / 140, (N - i) / 1400)
    power += pcm[i] ** 2
  }
  const gain = 0.22 / Math.sqrt(power / N)
  for (let i = 0; i < N; i++) pcm[i] = Math.tanh(pcm[i] * gain)
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ac',
      '1',
      '-ar',
      String(Math.round(rate * pitch)),
      '-i',
      'pipe:0',
      '-ar',
      String(rate),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '96k',
      'public/sounds/' + name + '.mp3',
    ],
    { input: b.subarray(0, N * 4) },
  )
}
