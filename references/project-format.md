# Project files

## project.json

| Key | Meaning |
|---|---|
| `brand` | `name`, `initials` or `logo` (path inside the project), `accent`, `onAccent` (text on the accent), `bg1`, `bg2`, `glow` (background colours), `footer` (source and sample-data note) |
| `voice` | `name`, `speed` (0.9 to 1.1), `lang` |
| `pronounce` | List of `[written, spoken]` replacements, for the voice only |
| `labels` | `do` and `get`: panel titles, for other languages or wording |
| `music` | Music level under the voice, default 0.1; 0 for none |
| `videos` | `id` (also the file name), `title`, `for` (who will watch), `scenes` |

Scene ids must be unique across all videos. Every scene has `id`, `kind`, `head` and `say` (a list of sentences; timing follows them). Optional: `tag`, the small label above the heading.

| `kind` | Use for | Extra keys |
|---|---|---|
| `card` | Opening, closing, one big statement | `sub` |
| `app` | A step on a real screen | `do`, `get`, and/or `items` (ticks); `show` (which screen, for the script review only) |
| `list` | Closing summary | `items` |
| `columns` | Comparing two roles or options | `columns`: `title` with `text` or `items` |

Items and columns appear one by one with the sentences. If there are more sentences than items, the first item appears at the second sentence; set `itemsFrom` to choose another starting sentence (0 is the first).

Keep `head` under about 25 characters for `app` scenes, and `do` / `get` to one short sentence.

Skeleton, with every `<...>` to be replaced by the user's own product:

```json
{
  "brand": { "name": "<Product>", "initials": "<P>", "accent": "#ffbe3b", "onAccent": "#1b1200", "bg1": "#0c1222", "bg2": "#182a4a", "glow": "#2f6fb0", "footer": "<Sample data note>" },
  "voice": { "name": "af_heart", "speed": 1.0, "lang": "en-us" },
  "pronounce": [],
  "videos": [
    { "id": "1-<audience>", "title": "<Product> for <audience>", "for": "<Audience>", "scenes": [
      { "id": "a1", "kind": "card", "tag": "For <audience>", "head": "<Their problem, as a question>", "sub": "<One line>", "say": ["<Sentence>"] },
      { "id": "a2", "kind": "app", "tag": "Step 1", "head": "<The step>", "show": "<Which screen>", "do": "<What you do>", "get": "<What you get>", "say": ["<Before the click>", "<The result>"] },
      { "id": "a3", "kind": "list", "tag": "What you get", "head": "<The outcome>", "items": ["<Benefit>", "<Benefit>"], "say": ["So, what do you get?", "<Benefit>", "<Benefit>"] }
    ] }
  ]
}
```

## capture.js

This is for web pages. For a phone, see `phone.md`.

```js
const { capture } = require(process.env.PRODUCT_VIDEO_LIB)
capture({ dir: __dirname, base: 'http://localhost:3000', sessions: {
  buyer: async (x) => {
    const p = x.page, name = p.getByLabel('<Field>'), save = p.getByRole('button', { name: '<Button>' })   // a Playwright page
    await x.go('/<path>'); await name.fill('<Invented name>')
    await x.shot('a2', 0, { hl: [name, save], cam: [name, save], cur: save, click: true })
    await save.click(); await x.must('<Text that proves it worked>')
    await x.shot('a2', 1, { hl: p.getByText('<Result>'), call: '<Key result>' })
  },
  admin: async (x) => { },
} })
```

Sessions run side by side, each with its own sign-in. Use one per user role, and rerun a single one with `capture <name>`. Session names must not depend on each other's clicks. Sign in through `x.ctx.request` or the login form, using demo accounts, with passwords from environment variables.

Also for `capture({...})`: `auth: { admin: 'work/auth-admin.json' }` starts a session already signed in (from the `login` command), and `mask: ['.email', 'td:nth-child(2)']` blurs those elements in every picture. `hide: ['Acme Ltd', 'Jane']` blurs any text containing those words, which is the easiest way to keep real customers out of a video.

| Helper | Does |
|---|---|
| `x.go(path)` | Opens a page and waits until it settles |
| `x.idle(ms)` | Waits for loading to finish. Also wait for the app's own spinner to go |
| `x.top(locator, y)` | Scrolls so the element sits `y` pixels from the top |
| `x.must(text)` | Stops if the text is not on screen |
| `x.shot(scene, at, opts)` | Takes the picture for a scene |
| `x.image(scene, at, file, opts)` | Uses a picture the user supplied. Same `opts`, but `hl`, `cam` and `cur` are `[x, y, width, height]` in that picture's own pixels |

`at` is the sentence when the picture appears: 0 is the first, 1 the second, 1.5 is halfway through the second. Every `app` scene needs one at 0. Leave at least 1.5 seconds between pictures so the eye can follow.

`opts`: `hl` element to highlight (dims the rest) · `cam` element to zoom to (leave out for the full screen) · `cur` where the pointer goes · `click: true` for a click ripple · `call` large label under the screen. `hl` and `cam` also accept a list of elements, framed together. Where an element is awkward to locate, give the box itself, `[x, y, width, height]`, measured on the 1440 × 900 screen.

The screen is 1440 × 900, so scroll a long page before the shot; an element below the fold cannot be framed. For a form, take one shot with the value typed in and the button highlighted, click it, then a second shot of the result.

To use the same screen in two scenes, call `x.shot` twice.
