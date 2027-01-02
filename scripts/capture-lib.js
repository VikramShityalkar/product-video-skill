// Helpers for a project's capture.js. See references/project-format.md
const path = require('path'), fs = require('fs'), os = require('os')
const HOME = process.env.PRODUCT_VIDEO_HOME || path.join(os.homedir(), '.cache', 'product-video')
const { chromium } = require(path.join(HOME, 'node_modules', 'playwright-core'))
const launch = async (o = {}) => { let e; for (const channel of ['msedge', 'chrome', undefined]) try { return await chromium.launch({ headless: true, channel, ...o }) } catch (x) { e = x } throw e }
// apps on this computer often use a home-made certificate; anywhere else a bad certificate still stops us
const isLocal = (u) => /^https:\/\/([\w.-]+\.)?(localhost|127\.0\.0\.1|[\w-]+\.test)(:|\/|$)/.test(u)
const box = async (l) => {
  if (!l) return null
  if (Array.isArray(l) && l.length === 4 && l.every(Number.isFinite)) return l // already a box: [x, y, width, height]
  if (Array.isArray(l)) { const b = await Promise.all(l.map(box)), x = Math.min(...b.map((v) => v[0])), y = Math.min(...b.map((v) => v[1])); return [x, y, Math.max(...b.map((v) => v[0] + v[2])) - x, Math.max(...b.map((v) => v[1] + v[3])) - y] }
  const v = await l.boundingBox(); if (!v) throw Error('element is not visible: ' + l); return [v.x, v.y, v.width, v.height]
}
async function capture({ base = '', dir, sessions, auth = {}, mask = [], hide = [], locale = 'en-US' }) {
  const only = process.argv[2], work = path.join(dir, 'work'); for (const d of [work, path.join(dir, 'screens')]) fs.mkdirSync(d, { recursive: true })
  const b = await launch(); let bad = 0
  await Promise.all(Object.entries(sessions).filter(([n]) => !only || n === only).map(async ([name, fn]) => {
    const shots = [], errs = []
    try {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale, ignoreHTTPSErrors: isLocal(base), ...(auth[name] && { storageState: path.resolve(dir, auth[name]) }) }), page = await ctx.newPage()
      page.setDefaultTimeout(10000); page.on('pageerror', (e) => errs.push(e.message))
      await page.addInitScript((hide) => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{caret-color:transparent!important;scroll-behavior:auto!important}::-webkit-scrollbar{display:none}' + hide; document.head.appendChild(s) }), mask.map((q) => `${q}{filter:blur(7px)!important}`).join(''))
      const x = {
        ctx, page, base,
        idle: async (ms = 700) => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(ms) },
        go: async (u) => { await page.goto(base + u); await x.idle() },
        top: async (l, y = 40) => { const v = await l.boundingBox(); await page.evaluate((d) => scrollBy(0, d), v.y - y); await page.waitForTimeout(300) },
        must: async (t) => { if (!(await page.getByText(t).first().isVisible().catch(() => false))) throw Error('not on screen: ' + t) },
        // a picture supplied by the user, for software that does not open in a browser. Boxes are [x, y, width, height] in its own pixels
        image: async (scene, at, file, o = {}) => {
          const ext = path.extname(file).slice(1).toLowerCase().replace('jpg', 'jpeg'), src = `data:image/${ext};base64,` + fs.readFileSync(path.resolve(dir, file)).toString('base64')
          await page.setContent(`<body style="margin:0;height:900px;display:grid;place-items:center;background:#e9ecf1"><img src="${src}" style="max-width:1440px;max-height:900px">`)
          const m = await page.locator('img').evaluate(async (i) => { await i.decode(); const q = i.getBoundingClientRect(); return [q.x, q.y, q.width / i.naturalWidth] })
          const at2 = (v) => v && { boundingBox: async () => ({ x: m[0] + v[0] * m[2], y: m[1] + v[1] * m[2], width: v[2] * m[2], height: v[3] * m[2] }) }
          await x.shot(scene, at, { ...o, hl: at2(o.hl), cam: at2(o.cam), cur: at2(o.cur) })
        },
        shot: async (scene, at = 0, { hl, cam, cur, click, call } = {}) => {
          const img = `../screens/${name}-${String(shots.length).padStart(2, '0')}.png`
          // blur every piece of text that contains one of the names in `hide`, wherever it is
          if (hide.length) await page.evaluate((names) => { const w = document.createTreeWalker(document.body, 4); for (let n; (n = w.nextNode()); ) if (names.some((t) => n.data.includes(t)) && n.parentElement.tagName !== 'OPTION') n.parentElement.style.filter = 'blur(6px)' }, hide)
          await page.screenshot({ path: path.join(work, img) })
          shots.push({ scene, at, img, hl: await box(hl), cam: await box(cam), cur: await box(cur), click: !!click, call: call || null })
        },
      }
      await fn(x)
    } catch (e) { bad++; errs.push('FAILED: ' + e.message.slice(0, 400)) }
    fs.writeFileSync(path.join(work, `shots-${name}.json`), JSON.stringify(shots)); console.log(`${name}: ${shots.length} shots`, errs.length ? errs : '')
  }))
  await b.close(); if (bad) process.exitCode = 1
}
const phone = (o) => require('./phone.js').phone(o) // Android phones; see references/phone.md
module.exports = { capture, phone, launch, isLocal, HOME }
