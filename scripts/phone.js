// Films an Android phone, tablet or emulator through adb. See references/phone.md
//   phone.js <project> check | apps [word] | open <package> | look | tap <text> | type <text> | swipe up|down|left|right | back | record <name> [seconds] | stop | restore
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process')
const ADB = process.env.PRODUCT_VIDEO_ADB, FF = process.env.PRODUCT_VIDEO_FFMPEG, FPS = 30
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`

// ---- adb
function adb(args, { raw, ok } = {}) {
  if (!ADB) throw Error('adb is not installed. See "Connect" in references/phone.md')
  const r = spawnSync(ADB, args, { maxBuffer: 1 << 28, timeout: 60000, windowsHide: true }), err = String(r.stderr || '') + (raw ? '' : String(r.stdout || ''))
  if (/INJECT_EVENTS/.test(err)) throw Error('the phone refuses taps from the computer. Ask the user to turn on "USB debugging (Security settings)" in Developer options, then reconnect')
  if (r.error || (r.status && !ok)) throw Error(`adb ${args[0]} failed: ${(r.error?.message || err).trim().slice(0, 300)}`)
  return raw ? r.stdout : String(r.stdout).replace(/\r/g, '')
}
const sh = (c, o) => adb(['shell', c], o)
const devices = () => adb(['devices', '-l']).split('\n').slice(1).filter((l) => l.trim() && !l.startsWith('*')).map((l) => { const [serial, state] = l.split(/\s+/); return { serial, state, model: (l.match(/model:(\S+)/) || [])[1] || '' } })

// Returns the phone when it is ready. Otherwise throws with the next thing to ask the user for
function ready() {
  const all = devices(), want = process.env.ANDROID_SERIAL, d = want ? all.find((x) => x.serial === want) : all[0]
  if (!d) throw Error(want ? `${want} is not connected` : 'NO PHONE. Ask the user to connect it with a data cable, unlock it, and turn on USB debugging (steps in references/phone.md)')
  if (!want && all.length > 1) throw Error(`SEVERAL DEVICES. Ask which one, then set ANDROID_SERIAL to it: ${all.map((x) => `${x.serial} (${x.model || x.state})`).join(', ')}`)
  if (d.state === 'unauthorized') throw Error('NOT ALLOWED YET. Ask the user to unlock the phone and tap Allow on "Allow USB debugging?". If nothing shows, unplug and plug in again')
  if (d.state !== 'device') throw Error(`The phone is "${d.state}". Ask the user to unplug it, plug it in again and choose File transfer`)
  const power = sh('dumpsys power'), lock = sh('dumpsys window')
  if (/mWakefulness=(Asleep|Dozing)/.test(power) || /(mDreamingLockscreen|mShowingLockscreen|isKeyguardShowing|mKeyguardShowing)=true/.test(lock)) throw Error('LOCKED. Ask the user to unlock the phone themselves and leave it on. Never ask for the PIN')
  return { ...d, android: sh('getprop ro.build.version.release').trim(), sdk: +sh('getprop ro.build.version.sdk'), size: sh('wm size').trim().split('\n').pop().replace(/.*: /, '') }
}
const front = () => (sh('dumpsys activity activities | grep ResumedActivity', { ok: true }).match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*? ([\w.]+)\/[\w.$]+/) || [])[1] || 'nothing'
// The user's other apps are private: nothing is read, tapped or pictured unless the app being filmed is in front
function guard(app, allow = []) { const f = front(); if (f !== app && !allow.includes(f)) throw Error(`${f} is in front, not ${app}. Nothing was captured. Open the app again, or add it to \`allow\` if it is part of the story`) }
function open(app, { link, fresh } = {}) {
  if (!/^[\w.]+$/.test(app)) throw Error('not a package name: ' + app)
  if (fresh) sh(`am force-stop ${app}`)
  const act = sh(`cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER ${app}`, { ok: true }).trim().split('\n').pop()
  if (!link && !act.includes('/')) throw Error(`${app} is not installed, or has no launcher icon. Use "phone apps" to find the name`)
  const out = sh(link ? `am start -W -a android.intent.action.VIEW -d ${q(link)} ${app}` : `am start -W -n ${q(act)}`); if (/^Error/m.test(out)) throw Error(out.trim())
}

// ---- what is on the screen
const plain = (s) => s.replace(/&#(x?)([0-9a-f]+);/gi, (_, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
async function tree() {
  let out
  for (let i = 0; i < 4; i++) {
    out = adb(['exec-out', 'uiautomator dump /dev/tty'], { ok: true })
    if (out.includes('<hierarchy')) return [...out.matchAll(/<node ([^>]*)>/g)].map((m) => {
      const a = Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((v) => [v[1], plain(v[2])])), b = (a.bounds || '').match(/-?\d+/g)?.map(Number) || [0, 0, 0, 0]
      return { text: a.text || '', desc: a['content-desc'] || '', hint: a.hint || '', id: (a['resource-id'] || '').replace(/^.*:id\//, ''), type: (a.class || '').split('.').pop(), tap: a.clickable === 'true', box: [b[0], b[1], b[2] - b[0], b[3] - b[1]] }
    }).filter((n) => n.box[2] > 0 && n.box[3] > 0)
    await sleep(500)
  }
  throw Error(`the phone could not list what is on screen (${out.trim().slice(0, 120)}). This happens while something keeps moving, such as a video or spinner. Wait for it, or give boxes [x, y, width, height]`)
}
const inside = (a, b) => a[0] >= b[0] && a[1] >= b[1] && a[0] + a[2] <= b[0] + b[2] && a[1] + a[3] <= b[1] + b[3]
// A selector is a label, or { text, desc, id, type, nth }. An exact label wins over one that only contains the words
function match(nodes, sel) {
  const s = typeof sel === 'string' ? { label: sel } : sel, low = (v) => v.toLowerCase(), has = (f) => nodes.filter((n) => (s.id == null || n.id === s.id) && (s.type == null || n.type === s.type) && (s.text == null || f(n.text, s.text)) && (s.desc == null || f(n.desc, s.desc)) && (s.label == null || f(n.text, s.label) || f(n.desc, s.label) || f(n.hint, s.label)))
  let r = has((a, b) => a === b); if (!r.length) r = has((a, b) => low(a).includes(low(b)))
  r = r.filter((n, i) => !r.some((m, j) => j !== i && inside(m.box, n.box) && (!inside(n.box, m.box) || j < i)))      // a button and the text inside it are one thing
  return s.nth == null ? r : r.slice(s.nth, s.nth + 1)
}
function png() {
  const b = adb(['exec-out', 'screencap -p'], { raw: true }), i = b.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47])); if (i < 0) throw Error('the phone gave no picture. The app may block screenshots')
  return b.subarray(i)
}
const pngSize = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)]
const ff = (...a) => { const r = spawnSync(FF, ['-y', '-loglevel', 'error', ...a.map(String)], { maxBuffer: 1 << 28, windowsHide: true }); if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().slice(0, 300)); return r.stdout }
function notBlack(file) { if (Math.max(...ff('-i', file, '-frames:v', 1, '-vf', 'crop=iw:ih*0.7,scale=32:32,format=gray', '-f', 'rawvideo', '-')) < 8) throw Error('the picture is black. The app blocks screen capture, as banking and payment apps do. Respect that: film a demo build that allows it, or explain the step with a card') }

// ---- phone settings: kept in a file until they are back, so a crash cannot leave them changed
const WANT = { 'global heads_up_notifications_enabled': 0, 'global stay_on_while_plugged_in': 7, 'global sysui_demo_allowed': 1 }
const demo = (c) => sh(`am broadcast -a com.android.systemui.demo -e command ${c}`, { ok: true })
const saved = (proj) => path.join(proj, 'work', 'phone-settings.json')
function restore(proj) {
  const f = saved(proj); if (!fs.existsSync(f)) return false
  const { serial, old } = JSON.parse(fs.readFileSync(f)), on = (c) => adb(['-s', serial, 'shell', c])
  on('am broadcast -a com.android.systemui.demo -e command exit')
  for (const [k, v] of Object.entries(old)) on(v === 'null' ? `settings delete ${k}` : `settings put ${k} ${q(v)}`)
  fs.rmSync(f); return true
}
function prepare(proj, serial, touches) {
  restore(proj)
  const want = { ...WANT, ...(touches && { 'system show_touches': 1 }) }, old = Object.fromEntries(Object.keys(want).map((k) => [k, sh(`settings get ${k}`).trim()]))
  fs.writeFileSync(saved(proj), JSON.stringify({ serial, old }))
  for (const [k, v] of Object.entries(want)) sh(`settings put ${k} ${v}`)
  // a tidy status bar: no notification icons, full battery, 10:00
  for (const c of ['enter', 'clock -e hhmm 1000', 'battery -e level 100 -e plugged false', 'network -e wifi show -e level 4 -e fully true', 'notifications -e visible false']) demo(c)
}

// ---- recording
async function recorder(seconds = 180) {
  const file = `/data/local/tmp/product-video-${Date.now()}.mp4`, p = spawn(ADB, ['shell', '-tt', `echo pid $$; exec screenrecord --verbose --bit-rate 16000000 --time-limit ${Math.min(180, seconds)} ${file}`], { windowsHide: true })
  let log = '', t0 = 0, done = false; const ended = new Promise((r) => p.on('close', () => { done = true; r() }))
  const hear = (d) => { log += d; if (!t0 && /Content area|Configuring/i.test(log)) t0 = Date.now() }; p.stdout.on('data', hear); p.stderr.on('data', hear)
  for (let i = 0; i < 100 && !t0 && !done; i++) await sleep(50)
  if (done) throw Error('the phone could not start recording: ' + log.trim().slice(-300))
  t0 ||= Date.now(); await sleep(700)
  return { t0, ended, over: () => done, stop: async (to) => {
    const pid = (log.match(/pid (\d+)/) || [])[1]
    if (!done && pid) sh(`kill -INT ${pid}`, { ok: true })
    await Promise.race([ended, sleep(15000)]); p.kill(); await sleep(300)
    try { adb(['pull', file, to]) } finally { sh(`rm -f ${file}`, { ok: true }) }
  } }
}
// Turns a recording into numbered pictures. Waits where nothing moves are cut to 0.8 s, and the touches move with them
function frames(src, dir, { from = 0, to, touches = [] } = {}) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  ff('-i', src, '-vf', `fps=${FPS},trim=start=${from}${to ? `:end=${to}` : ''},setpts=PTS-STARTPTS,scale='min(1080,iw)':-2`, '-q:v', 3, path.join(dir, 'r%05d.jpg'))
  const all = fs.readdirSync(dir).sort(); if (!all.length) throw Error('the recording has no pictures between those times: ' + src)
  const hash = all.map((f) => crypto.createHash('md5').update(fs.readFileSync(path.join(dir, f))).digest('hex')), keep = []
  // small gray copies tell which pictures are the same to the eye; compression alone changes a few shades
  const N = 90 * 200, g = ff('-i', path.join(dir, 'r%05d.jpg'), '-vf', 'scale=90:200,format=gray', '-f', 'rawvideo', '-'), still = all.map(() => 0)
  for (let i = 1, s = 0; i < all.length; i++) { for (let k = 0; k < N; k++) if (Math.abs(g[i * N + k] - g[s * N + k]) > 16) { s = i; break } still[i] = s }      // the first picture of its still stretch
  for (let i = 0; i < all.length; ) { let j = i; while (j < all.length && still[j] === still[i]) j++; for (let k = i; k < j; k++) if (j - i <= 24 || k < i + 9 || k >= j - 15) keep.push(k); i = j }
  // the computer knows the time of a touch only roughly, so move it to where the still screen first reacts
  const react = (t) => { const f = Math.round((t - from) * FPS); for (let i = Math.max(6, f - 24); i < Math.min(all.length, f + 9); i++) if (still[i] === i && still[i - 1] <= i - 6) return from + i / FPS - 0.06; return t - 0.3 }
  const moved = (t) => { const f = Math.round((t - from) * FPS), k = keep.findIndex((x) => x >= f); return (k < 0 ? keep.length - 1 : k) / FPS }
  const held = new Set(keep); all.forEach((f, i) => held.has(i) || fs.rmSync(path.join(dir, f))); keep.forEach((k, i) => fs.renameSync(path.join(dir, all[k]), path.join(dir, String(i).padStart(5, '0') + '.jpg')))
  const first = path.join(dir, '00000.jpg'), size = String(spawnSync(FF, ['-hide_banner', '-i', first], { windowsHide: true }).stderr).match(/, (\d{2,5})x(\d{2,5})/).slice(1).map(Number)
  notBlack(path.join(dir, String(keep.length >> 1).padStart(5, '0') + '.jpg'))
  return { size, n: keep.length, fps: FPS, dur: keep.length / FPS, touches: touches.map((t) => ({ ...t, t: moved(react(t.t)) })), hash: crypto.createHash('md5').update(keep.map((k) => hash[k]).join()).digest('hex') }
}

// ---- for capture.js
async function phone({ dir, app, allow = [], hide = [], serial, sessions }) {
  const only = process.argv[2], work = path.join(dir, 'work'), names = Object.keys(sessions).filter((n) => !only || n === only); if (!names.length) return
  for (const d of ['work', 'screens']) fs.mkdirSync(path.join(dir, d), { recursive: true })
  if (serial) process.env.ANDROID_SERIAL = serial
  const undo = () => { try { restore(dir) } catch (e) { console.log('COULD NOT RESTORE the phone settings. Reconnect it and run "phone restore".', e.message); process.exitCode = 1 } }
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => { undo(); process.exit(1) })
  try {
    if (app) prepare(dir, ready().serial)          // without `app`, only supplied pictures and recordings are used
    for (const name of names) {                    // one phone, so one session at a time
      const shots = [], errs = []; let rec = null, screen = [1080, 2160], seen = null
      const need = () => { if (!app) throw Error('give phone({ app: "<package>" }) to use the phone'); guard(app, allow) }
      // reading the screen takes seconds, so one picture uses one reading for everything in it
      const nodes = async () => seen || tree()
      // a label inside a button or a list row stands for the whole button or row
      const row = (n, all) => (n.tap ? n : all.filter((m) => m.tap && inside(n.box, m.box) && m.box[3] < screen[1] * 0.25).sort((a, b) => a.box[2] * a.box[3] - b.box[2] * b.box[3])[0] || n).box
      const find = async (sel, ms = 10000, whole) => {
        if (Array.isArray(sel) && sel.length === 4 && sel.every(Number.isFinite)) return sel
        for (const end = Date.now() + ms; ; await sleep(300)) {
          need(); const all = await nodes(), r = match(all, sel)
          if (r.length === 1) return whole ? row(r[0], all) : r[0].box
          if (seen) seen = await tree()
          if (Date.now() > end) throw Error(r.length ? `${r.length} things match ${JSON.stringify(sel)}; add nth, id or type` : 'not on screen: ' + JSON.stringify(sel))
        }
      }
      const boxOf = async (sel, whole) => {
        if (!sel) return null
        if (!Array.isArray(sel) || sel.every(Number.isFinite)) return find(sel, 10000, whole)
        const b = []; for (const s of sel) b.push(await find(s, 10000, whole)); const l = Math.min(...b.map((v) => v[0])), t = Math.min(...b.map((v) => v[1]))
        return [l, t, Math.max(...b.map((v) => v[0] + v[2])) - l, Math.max(...b.map((v) => v[1] + v[3])) - t]
      }
      const touch = (o, ms = 0) => rec && rec.touches.push({ t: (Date.now() - ms - 60 - rec.t0) / 1000, ms, ...o })
      const names2hide = async () => (hide.length ? (await nodes()).filter((n) => hide.some((h) => (n.text + '\n' + n.desc).includes(h))) : []), next = () => `${name}-${String(shots.length).padStart(2, '0')}`
      // blurs inside the saved picture itself, so the private text is not kept anywhere
      const save = (src, img, boxes) => {
        const ok = boxes.map(([x, y, w, h]) => [Math.max(0, x), Math.max(0, y), Math.max(8, w), Math.max(8, h)])
        if (!ok.length) fs.copyFileSync(src, img)
        else ff('-i', src, '-filter_complex', ok.map(([x, y, w, h], i) => `[0:v]crop=${w}:${h}:${x}:${y},scale='max(2,iw/24)':'max(2,ih/24)',scale=${w}:${h}[b${i}];[${i ? 'v' + (i - 1) : '0:v'}][b${i}]overlay=${x}:${y}[v${i}]`).join(';'), '-map', `[v${ok.length - 1}]`, '-frames:v', 1, img)
      }
      const add = (scene, at, o) => shots.push({ scene, at, phone: true, hl: null, cam: null, cur: null, click: false, call: null, ...o })
      const addClip = (scene, at, src, { cam, call, hl, cur, ...o }) => {
        if (hl || cur) throw Error('hl and cur are for still pictures; a recording shows its own touches')
        const d = `clips/${next()}`, { size, ...clip } = frames(src, path.join(work, d), o), k = o.touches ? size[0] / screen[0] : 1, r = (v) => v.map((n) => n * k)
        clip.touches = clip.touches.map((t) => ({ ...t, a: r(t.a), ...(t.b && { b: r(t.b) }) }))
        add(scene, at, { img: d + '/00000.jpg', size, clip: { dir: d, ...clip }, cam: cam ? r(cam) : null, call: call || null })
      }
      const x = {
        find, wait: sleep,
        open: async (o = {}) => { if (!app) need(); open(app, { fresh: true, ...o }); for (let i = 0; i < 20 && front() !== app; i++) await sleep(250); await x.idle() },
        // settled = two pictures in a row are the same
        idle: async (ms = 300) => { let a = '', b; for (let i = 0; i < 10; i++) { b = sh('screencap | md5sum'); if (b === a) break; a = b; await sleep(250) } await sleep(ms) },
        must: async (t) => { for (let i = 0; i < 4; i++) { need(); if (match(await tree(), t).length) { if (rec) rec.proved = true; return } await sleep(500) } throw Error('not on screen: ' + JSON.stringify(t)) },
        tap: async (sel, { hold = 0 } = {}) => { const [l, t, w, h] = await find(sel), a = [Math.round(l + w / 2), Math.round(t + h / 2)]; need(); sh(hold ? `input swipe ${a.join(' ')} ${a.join(' ')} ${hold}` : `input tap ${a.join(' ')}`); touch({ a }, hold); if (rec) rec.proved = false; await sleep(rec ? 900 : 500) },
        type: async (text) => { if (!/^[\x20-\x7e]*$/.test(text)) throw Error('adb can only type plain English letters, digits and signs. Ask the user to type this by hand: ' + text); need(); for (const w of rec ? text.match(/\S+\s*|\s+/g) || [] : [text]) sh(`input text ${q(w.replace(/ /g, '%s'))}`); await sleep(300) },
        key: async (k) => { need(); sh(`input keyevent ${q(k)}`); await sleep(500) },
        back: () => x.key('BACK'),
        hideKeyboard: async () => { if (/mInputShown=true/.test(sh('dumpsys input_method'))) await x.back() },
        // a direction moves the finger that way: 'up' shows what is further down
        swipe: async (way, { ms = 450, within } = {}) => {
          const [l, t, w, h] = within ? await find(within) : [0, 0, ...pngSize(png())], p = (fx, fy) => [Math.round(l + w * fx), Math.round(t + h * fy)]
          const [a, b] = Array.isArray(way) ? way : { up: [p(0.5, 0.72), p(0.5, 0.32)], down: [p(0.5, 0.32), p(0.5, 0.72)], left: [p(0.85, 0.5), p(0.15, 0.5)], right: [p(0.15, 0.5), p(0.85, 0.5)] }[way]
          need(); sh(`input swipe ${a.join(' ')} ${b.join(' ')} ${ms}`); touch({ a, b }, ms); await sleep(700)
        },
        scrollTo: async (sel, max = 12) => { for (let i = 0; i <= max; i++) { need(); if (match(await tree(), sel).length) return; await x.swipe('up') } throw Error('not found by scrolling: ' + JSON.stringify(sel)) },
        shot: async (scene, at = 0, { hl, cam, cur, click, call } = {}) => {
          if (rec) throw Error('take pictures before or after a clip, not inside it')
          await x.idle(0); let o, blur; need()
          try { if (hl || cam || cur || hide.length) seen = await tree(); o = { hl: await boxOf(hl, true), cam: await boxOf(cam), cur: await boxOf(cur, true), click: !!click, call: call || null }; blur = (await names2hide()).map((n) => n.box) } finally { seen = null }
          need(); const b = png(); need(); const raw = path.join(work, 'phone-raw.png'), img = `../screens/${next()}.png`; fs.writeFileSync(raw, b)
          try { notBlack(raw); save(raw, path.join(work, img), blur) } finally { fs.rmSync(raw, { force: true }) }
          add(scene, at, { img, size: pngSize(b), ...o })
        },
        // records the real screen while fn taps and swipes
        clip: async (scene, at, fn, o = {}) => {
          if (rec) throw Error('a clip cannot contain another clip')
          await x.idle(0); need(); const cam = await boxOf(o.cam), safe = async () => { const n = await names2hide(); if (n.length) throw Error('a name in `hide` is on screen, and a recording cannot blur it. Use sample data or x.shot') }; await safe(); screen = pngSize(png())
          const file = path.join(work, 'phone-clip.mp4'), r = await recorder(); rec = { t0: r.t0, touches: [], proved: true }; const { touches } = rec; let left = 0
          const watch = setInterval(() => { try { const f = front(); if (f !== app && !allow.includes(f)) left = f } catch {} }, 1500)
          try {
            try { await fn(x); if (!rec.proved) throw Error('end the clip with x.must("<text on the new screen>"). An app can pause after a tap, and the recording would stop before the result'); await x.idle(0); await safe(); need(); await sleep(o.hold ?? 900); if (r.over()) throw Error('the clip passed the 3 minute limit') } finally { clearInterval(watch); rec = null; await r.stop(file) }
            if (left) throw Error(`${left} came to the front during the clip, so it was deleted`)
            addClip(scene, at, file, { ...o, cam, touches })
          } finally { fs.rmSync(file, { force: true }) }
        },
        // supplied by the user, or made with "phone record". from and to are seconds; cam is a box in the file's own pixels
        video: async (scene, at, file, o = {}) => addClip(scene, at, path.resolve(dir, file), { ...o, touches: undefined }),
        image: async (scene, at, file, o = {}) => {
          const img = `../screens/${next()}.png`, to = path.join(work, img); ff('-i', path.resolve(dir, file), '-frames:v', 1, to)
          add(scene, at, { img, size: pngSize(fs.readFileSync(to)), hl: o.hl || null, cam: o.cam || null, cur: o.cur || null, click: !!o.click, call: o.call || null })
        },
      }
      try { if (app) await x.open(); await sessions[name](x) } catch (e) { process.exitCode = 1; errs.push('FAILED: ' + e.message.slice(0, 400)) }
      fs.writeFileSync(path.join(work, `shots-${name}.json`), JSON.stringify(shots)); console.log(`${name}: ${shots.length} shots`, errs.length ? errs : '')
    }
  } catch (e) { process.exitCode = 1; console.log('FAILED', e.message) } finally { undo() }
}

// ---- from the command line, to connect and to learn the app
async function main() {
  const [dir, cmd, ...a] = process.argv.slice(2), proj = path.resolve(dir), work = path.join(proj, 'work'), appFile = path.join(work, 'phone-app.txt'), stop = path.join(work, 'phone-stop')
  const app = () => { if (!fs.existsSync(appFile)) throw Error('open the app first: phone open <package>'); const n = fs.readFileSync(appFile, 'utf8'); guard(n); return n }
  const look = async () => {
    app(); await sleep(800); const nodes = (await tree()).filter((n) => n.text || n.desc || n.hint || n.tap), out = path.join(work, 'explore-phone'); fs.mkdirSync(out, { recursive: true })
    const b = png(); app(); const f = path.join(out, String(fs.readdirSync(out).filter((x) => x.endsWith('.png')).length).padStart(2, '0') + '.png'); fs.writeFileSync(f, b); notBlack(f)
    console.log(`Picture: ${f} (${pngSize(b).join(' x ')})\n` + nodes.map((n) => `[${n.box}] ${n.type}${n.tap ? ' (tappable)' : ''} ${JSON.stringify(n.text || n.desc || n.hint)}${n.id ? ' id=' + n.id : ''}`).join('\n'))
  }
  const todo = {
    check: () => { const d = ready(); console.log(`Ready: ${d.model} (${d.serial}), Android ${d.android}, screen ${d.size}${d.sdk < 28 ? '. Older than Android 9: not tested' : ''}`) },
    apps: () => { ready(); const l = sh('pm list packages -3').split('\n').map((s) => s.replace('package:', '').trim()).filter((s) => s && (!a[0] || s.toLowerCase().includes(a[0].toLowerCase()))).sort(); console.log(l.join('\n') || 'No installed app has that in its package name') },
    open: async () => { ready(); open(a[0] || '', { link: a[1] }); fs.writeFileSync(appFile, a[0]); await sleep(1500); await look() },
    look,
    tap: async () => { app(); const r = /^\d+,\d+$/.test(a[0]) ? [{ box: [...a[0].split(',').map(Number), 0, 0] }] : match(await tree(), a[0]); if (r.length !== 1) throw Error(`${r.length} things match "${a[0]}"; use x,y from look`); const [l, t, w, h] = r[0].box; sh(`input tap ${Math.round(l + w / 2)} ${Math.round(t + h / 2)}`); await look() },
    type: async () => { app(); if (!/^[\x20-\x7e]+$/.test(a[0] || '')) throw Error('only plain English letters, digits and signs'); sh(`input text ${q(a[0].replace(/ /g, '%s'))}`); await look() },
    swipe: async () => { app(); const [w, h] = pngSize(png()), m = { up: [0.5, 0.72, 0.5, 0.32], down: [0.5, 0.32, 0.5, 0.72], left: [0.85, 0.5, 0.15, 0.5], right: [0.15, 0.5, 0.85, 0.5] }[a[0]]; if (!m) throw Error('swipe up, down, left or right'); sh(`input swipe ${m.map((v, i) => Math.round(v * (i % 2 ? h : w))).join(' ')} 450`); await look() },
    back: async () => { app(); sh('input keyevent BACK'); await look() },
    // the user does the step by hand; "phone stop" from another command ends it
    record: async () => {
      if (!/^[\w-]+$/.test(a[0] || '')) throw Error('record <name> [seconds]; letters, digits and - only')
      const n = app(), d = ready(), file = path.join(proj, 'screens', a[0] + '.mp4'); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.rmSync(stop, { force: true })
      for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => { restore(proj); process.exit(1) })
      try {
        prepare(proj, d.serial, true); const r = await recorder(+a[1] || 120); console.log('RECORDING. The user can start now.'); let left = ''
        while (!r.over() && !fs.existsSync(stop) && !left) { await sleep(500); const f = front(); if (f !== n) left = f }
        await r.stop(file); fs.rmSync(stop, { force: true }); console.log(left ? `Stopped because ${left} came to the front. Its first moment may be at the end of the file: cut it with \`to\`.` : 'Stopped.', file)
      } finally { restore(proj) }
    },
    stop: () => fs.writeFileSync(stop, ''),
    restore: () => console.log(restore(proj) ? 'The phone settings are back as they were.' : 'Nothing to restore.'),
  }[cmd]
  if (!todo) throw Error('use check, apps, open, look, tap, type, swipe, back, record, stop or restore')
  await todo()
}
module.exports = { phone, frames }
if (require.main === module) main().catch((e) => { console.log(e.message); process.exit(1) })
