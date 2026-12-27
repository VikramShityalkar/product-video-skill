// render.js <project> <video> frames <worker> <workers>   |   render.js <project> <video> stills <t,t,...>
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), { launch } = require('./capture-lib.js')
const [proj, vid, mode, a, n] = process.argv.slice(2), work = path.resolve(proj, 'work'), FPS = 30
;(async () => {
  const b = await launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
  p.on('pageerror', (e) => { console.log('ERROR', e.message); process.exitCode = 1 })
  await p.goto(pathToFileURL(path.join(__dirname, '..', 'assets', 'player.html')).href)
  const d = JSON.parse(fs.readFileSync(path.join(work, vid + '.json'))), shots = JSON.parse(fs.readFileSync(path.join(work, 'shots.json')))
  await p.evaluate(([d, s, u]) => init(d, s, u), [d, shots, pathToFileURL(work).href + '/'])
  const dir = path.join(work, mode === 'stills' ? 'stills' : 'frames', vid); fs.mkdirSync(dir, { recursive: true })
  const snap = (f, quality) => p.screenshot({ path: path.join(dir, f), type: 'jpeg', quality })
  if (mode === 'stills') for (const [i, t] of a.split(',').entries()) { await p.evaluate((t) => { draw(t) }, +t); await snap(String(i).padStart(3, '0') + '.jpg', 85) }
  else {
    const N = Math.ceil(d.total * FPS), list = []; let last, f
    for (let i = Math.floor(N * a / n); i < Math.floor(N * (+a + 1) / n); i++) { const s = await p.evaluate((t) => draw(t), i / FPS); if (s !== last) { f = String(i).padStart(5, '0') + '.jpg'; await snap(f, 93); last = s } list.push(f) }   // unchanged pictures are reused
    fs.writeFileSync(path.join(dir, `list-${a}.txt`), list.map((f) => `file '${f}'\nduration ${(1 / FPS).toFixed(6)}\n`).join(''))
  }
  await b.close()
})().catch((e) => { console.log('FAILED', e.message); process.exit(1) })
