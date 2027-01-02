# Filming an Android phone

Works with a phone, tablet or emulator, for native apps and for websites in the phone's browser. The app's code is not needed. For an iPhone, see the end.

Commands are `python scripts/build.py <project> phone <command>`.

## 1. Connect, with the user

Ask: "Is your Android phone connected by USB, with USB debugging on?" Then run `phone check`. It names the one thing that is missing; pass that on, wait, and check again. Give only the step they need:

1. **Turn on Developer options:** Settings > About phone > tap **Build number** seven times. On some phones it is under Software information.
2. **Turn on USB debugging:** Settings > System > Developer options > **USB debugging**.
3. **Connect** with a cable that carries data, unlock the phone, and choose **File transfer** if asked.
4. **Tap Allow** on "Allow USB debugging?".

- `adb is not installed`: after a yes, `python scripts/setup.py install phone`.
- `SEVERAL DEVICES`: ask which, then set the environment variable `ANDROID_SERIAL` for every later command.
- `LOCKED`: the user unlocks it. Never ask for a PIN, and never type one.
- Taps refused (often Xiaomi): also turn on **USB debugging (Security settings)**.

Before touching the phone, tell the user: you will open and use only the app they name; while filming, notification pop-ups are off and the status bar shows 10:00 and a full battery; their settings are put back afterwards. Ask them not to touch it while you film. Ask for a demo account with sample data, and have them sign in by hand.

If filming is interrupted, for example by a pulled cable, reconnect and run `phone restore`. When finished, suggest turning USB debugging off.

## 2. Learn the app

`phone apps [word]` lists installed apps by package name; confirm the right one with the user. `phone open <package>` opens it, saves a picture in `work/explore-phone/`, and lists every label with its position. Then move with `phone tap "<label>"` (or `x,y`), `swipe up`, `type "<text>"`, `back`, and `look`. Look at each picture.

Unlike `map`, these really press things. Follow "Film without causing harm" in `unknown-software.md`: nothing that buys, sends, deletes or posts without the user's yes for that exact step.

Everything refuses to run when another app is in front, because the rest of the phone is private. If the story really leaves the app (a browser sign-in, the permission question), add that package to `allow` in capture.js.

## 3. Choose picture or recording for each step

- **Picture** (`x.shot`): for reading something. Sharp, can highlight, zoom and blur. The default.
- **Recording** (`x.clip`): when the movement is the point, such as scrolling, swiping, or a result appearing. Keep it to one action, 3 to 8 seconds. After a tap, end it with `x.must`, so the recording waits for the result; the waiting itself is cut out. A loading spinner is movement and stays in, so open a slow screen once before filming it; most load faster the second time.

```js
const { phone } = require(process.env.PRODUCT_VIDEO_LIB)
phone({ dir: __dirname, app: '<package>', sessions: {
  customer: async (x) => {
    await x.shot('a2', 0, { hl: '<Button>', cur: '<Button>', click: true })
    await x.tap('<Button>'); await x.must('<Text that proves it worked>')
    await x.shot('a2', 1, { hl: '<Result>', call: '<Key result>' })
    await x.clip('a3', 0, async () => { await x.swipe('up'); await x.tap('<Item>'); await x.must('<Text on the new screen>') }, { call: '<Key result>' })
  },
} })
```

Each session closes the app and opens it again, so it starts from its first screen. Sessions run one after another. `hide: ['Jane']` blurs matching text in pictures; a recording cannot be blurred, so it stops instead. `hide` only finds text the phone lists in `look`, not words inside images: check the storyboard.

| Helper | Does |
|---|---|
| `x.tap(sel)`, `x.tap(sel, { hold: 800 })` | Tap, long press |
| `x.type(text)` | Types into the field in focus; plain English characters only |
| `x.swipe('up')` | Moves the finger up, which shows what is below. Also `down`, `left`, `right`, or `[[x, y], [x, y]]`; `{ within: sel }` for one part |
| `x.scrollTo(sel)` | Swipes up until it is on screen |
| `x.back()`, `x.hideKeyboard()`, `x.key('ENTER')` | Keys |
| `x.open({ link, fresh: false })` | Opens the app again, or a link in it |
| `x.must(sel)`, `x.idle()`, `x.wait(ms)` | Stops if missing; waits until nothing moves; waits |
| `x.shot(scene, at, opts)` | Picture, with the same `opts` as for web pages |
| `x.clip(scene, at, fn, opts)` | Records while `fn` runs. `opts`: `cam`, `call`, `hold` (ms to stay on the result) |
| `x.video(scene, at, file, opts)` | Uses a recording from a file. Also `from` and `to`, in seconds |
| `x.image(scene, at, file, opts)` | Uses a screenshot from a file, in the phone frame |

`sel` is a label as shown by `look`, or `{ text, desc, id, type, nth }`, or a box `[x, y, width, height]` in the phone's own pixels. If several things match, it stops and asks for `nth`. `hl` and `cur` grow to the whole button or row around a label.

Waits where nothing moves are cut from recordings. One that is longer than its sentences plays faster, and `check` refuses more than 1.6 times; shorten it or add a sentence. Don't mix phone and web in one scene; different scenes are fine. For both in one project, call `capture` and `phone` in the same capture.js with different session names.

## 4. Steps only the user can do

For a fingerprint, a one-time code, a camera or a real gesture, let them do it while you record:

1. `phone open <package>`, and get to the screen just before the step.
2. Tell them exactly what to do: "When I say go, tap Pay and use your fingerprint. Say done when you see the receipt."
3. Run `phone record <name> [seconds]` in the background (up to 180). When it prints RECORDING, say go.
4. On "done", run `phone stop`. The file is `screens/<name>.mp4`. Watch a few frames for private data, then use `x.video`, with `from` and `to` to leave out codes or passwords.

It stops by itself if another app comes to the front.

## When it goes wrong

- **Black picture:** the app blocks screen capture, as banking apps do. Don't try to get around it. Use a demo build that allows it, or a card.
- **Labels missing from `look`:** games, maps and some apps draw their own screen. Use boxes measured from the picture.
- **"could not list what is on screen":** something keeps moving. Wait for it, or use boxes.

## iPhone

An iPhone cannot be driven this way. Give the user a numbered list of short recordings to make (Settings > Control Centre > add Screen Recording), with sample data and Do Not Disturb on. Put the files in `screens/`, and use `phone({ dir: __dirname, sessions: {...} })` without `app`, with `x.video` and `x.image`.
