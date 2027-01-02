---
name: product-video
description: Make polished, marketing-style explainer, demo, walkthrough or how-to videos of a web app, website or Android phone app, with a natural AI voice, zooms, highlights, step-by-step "what you do / what you get" panels, music and subtitles. Use whenever the user wants a product video, demo video, promo, pitch or stakeholder video, tutorial, onboarding or training video, a screen recording with narration, or a video explaining how different users (customer, admin, buyer, seller) use their product, and also when they say an earlier video was unclear, boring or robotic. Works with any app that opens in a browser, even with no access to its code or documentation, with Android apps filmed live on a connected phone or emulator, and with iPhone or desktop apps from recordings or screenshots. Use it too when the user wants to record their phone's screen for a demo. Not for editing existing footage, filming people, or generating AI film clips.
---

# Product video

Turn a working web or phone app into short narrated videos that someone who has never seen it can follow. The user usually sends these to stakeholders or customers, so an unclear video or a robotic voice wastes their work.

What makes these videos work:
- **One audience per video.** An owner, a buyer and an admin care about different things. Several videos of 60 to 100 seconds beat one long tour.
- **One idea per scene**, shown as a step: what you do, what you get. Viewers remember outcomes, not menus.
- **Real screens, real results.** Pictures come from the running app, so nothing shown is faked.

## Tools

Scripts are in `scripts/` beside this file. Run `python scripts/setup.py check` first. If something is missing, tell the user what will be downloaded, from where and how big (the check prints it), and get a yes before `setup.py install`. It needs Python 3.10+ and Node. The tools take about 600 MB; to keep them on another drive, put that folder's path in `home.txt` beside this file. The voice runs on the user's computer, so the script is not sent anywhere.

One folder per product holds everything. Agree with the user where it goes (their repo's `videos/`, or its own folder), and create it with `new` at the very start, so they can look in at any time:

```
<Product> Videos/
  script/    brief.md (what you learned)  script.md (for approval, later the narration)
  screens/   the captures, storyboards and voice sample
  final/     the finished videos and subtitles
  work/      sign-ins and temporary files; private, never shared
  project.json, capture.js
```

Read `references/project-format.md` before writing the last two; it has a skeleton of each. The video is always about the user's own product: don't build a sample app or a practice video unless they ask for one.

`python scripts/build.py <project> <command> [video id ...]`

| Command | Does |
|---|---|
| `new` | Makes the product's folder: `script/`, `screens/`, `final/`, `work/` |
| `login <url> <name>` | Opens a window where the user signs in; saves the session |
| `map <url> [name]` | Visits the app's pages and writes `map.md` with pictures |
| `phone <command>` | Connects to an Android phone, explores an app and records it; see `references/phone.md` |
| `capture [session]` | Runs capture.js: high-resolution screens, with measured positions |
| `script` | Writes `script/script.md`, a table a person can read and correct |
| `approve script` / `approve pictures` | Records the user's yes. `voice` and `render` refuse to run without it |
| `voice` | Narration and exact sentence timings |
| `check` | Finds scenes without screens, or a script changed since the voice was made |
| `stills` | `screens/storyboard-*.jpg`, one picture for every step, and `screens/voice-sample.m4a` |
| `render` | Final videos, no-voice versions and subtitles in `<project>/final` |

## Workflow

The user is in the loop at two stops, because each catches what is expensive to fix later: a wrong message after steps 1 to 3, a wrong picture or voice after steps 4 and 5. At a stop, end your turn and wait. Silence or a general "looks nice" about something else is not a yes. When they correct something, change it, show what changed, and ask again. If they told you beforehand to do it all without stopping, run the approvals yourself and say so at the end.

**1. Understand the product.** First settle where it runs: browser, phone, or both. For a phone app, read `references/phone.md` and guide the user through connecting, one step at a time. No code or documents are needed. If you have only a web address, or screenshots of a desktop app, follow `references/unknown-software.md`. If you do have them, read the README and main screens, then open the app and read what the screens show today: documents go out of date, screens don't. Note who uses it, what each person does in order, and what they walk away with. Ask the user only what you cannot find out, typically who will watch.

Write `script/brief.md`: who the viewers are, each role's job, the planned videos, what you saw, what you guessed, and your questions.

**2. Get a safe, steady app to film.** Filming means clicking, saving and inviting. If the app holds real data, has background jobs, or its figures may change while you work, film a temporary copy with demo data, and disable jobs and outgoing email in the copy. If you cannot copy it, use a demo or trial account; `references/unknown-software.md` covers filming a live system safely. Never show real customers, passwords, keys or invitation links. Remove the copy at the end, and stop anything you started.

**3. Write the script.** Usual set: an overview, then one video per type of user, including whoever runs the platform. For each video:
- Open with the viewer's question or problem, not the product's name.
- Then 4 to 6 steps. Close with "what you get".
- Write for the ear: short sentences, everyday words, "you". One number per sentence at most.
- Every claim must be visible on screen or true in the product. Check who can really do each thing before writing "everyone" or "always". Say so in the footer if names or costs are invented. If something is not built or not licensed yet, don't imply that it is; an overview for stakeholders should say what comes next.

Give each `app` scene a `show`: a few words on which screen it will use. If a figure is not known until filming, write "about" or leave it to a `call`, so the script needn't change afterwards.

**STOP 1: the script.** Run `script`, send `script/script.md`, and list your guesses as direct questions along with anything a viewer might take as a promise. After their yes: `approve script`.

**4. Capture.** On a phone, choose a picture or a short recording for each step, and let the user do by hand what only they can. Point at elements by role or label. Use `x.must('text')` for every figure the narration mentions, so a changed number stops the capture instead of making the video wrong. Give key numbers a `call` (a large label), because table text is small in a video.

**5. Voice, check, stills. Then look at the contact sheets.** This catches nearly everything before the slow step. Look for: the highlight on the wrong thing, text that wraps badly, a screen that doesn't match its sentence, spinners, error messages, private data. Compare the numbers in the narration, the labels and the screen.

Fix what you find before showing anyone.

**STOP 2: pictures and voice.** Send the storyboards and `voice-sample.m4a`. Ask about the voice and how it says the product's name, since you cannot hear it. After their yes: `approve pictures`. Changing the words, the voice or a picture later cancels the approval, so ask again about just that change.

**6. Render, and check the result line.** It reports length, loudness and peak, and marks problems `BAD`. Look at a few frames from the finished file too. Run long renders in the background.

**7. Hand over.** Send the videos from `final/`. Be honest that you cannot hear: ask the user to listen to one in full before sending any out, and mention the accent. Offer the no-voice version and `script.md` if they would rather use their own voice. `new` keeps `.mp4` files, `screens/` and `work/` out of git, because the screens can show private data; in a folder made another way, add those lines to `.gitignore` yourself. Delete saved sign-ins and passwords from `work/`.

## Voice

Default `af_heart`, a warm American female voice and the most natural of the set. Others: `af_bella`, `am_michael`, `am_fenrir`; British `bf_emma`, `bm_george` with `"lang": "en-gb"`. Never fall back to the voices built into Windows or macOS: they are what makes a video sound robotic. If names are misread, add a respelling to `pronounce`; subtitles keep the real spelling. If the user is unsure, make short samples in two or three voices.

For another language, check that Kokoro supports it first. If it doesn't, offer the no-voice version for a person to read.
