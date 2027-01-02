# Product video skill

A skill for Claude Code, Google Antigravity and possibly [other AI coding tools](#other-ai-coding-tools) that turns a web app or Android app into short, narrated product videos. You approve the script, then the pictures and voice, before anything is rendered.

![A storyboard made by the skill](docs/storyboard.jpg)

*Part of a storyboard, made from a small made-up booking app.*

**[How to use it: web and mobile, step by step](docs/how-to-use.md)**

## What you get

- One short video for each type of user, usually 60 to 100 seconds
- Real screens from the running app, with zooms, highlights and "what you do / what you get" panels
- A natural voice, quiet music and subtitles
- A second version without the voice, so a person can narrate it

It works from a web address and a login. It does not need the app's code or documentation. Desktop apps can be done from screenshots.

### Android apps

Connect a phone with USB debugging on, or start an emulator. The skill guides you through connecting, opens the app you name, and takes pictures or records the real screen while it taps and swipes. For steps only you can do, such as a fingerprint, it records while you do them. It stops if another app comes to the front, and puts your phone's settings back afterwards. It needs Google's `adb`, which it offers to download if you don't have it. Apps that block screen capture, such as most banking apps, cannot be filmed.

iPhones cannot be driven this way, but your own iPhone screen recordings can be used.

## How it works

| Stage | What happens | Your part |
|---|---|---|
| 1. Learn | Claude explores the app and writes a brief | Answer its questions |
| 2. Script | You get a table of what is on screen and what the voice says | **Correct or approve** |
| 3. Film | The screens are captured and the voice is recorded | |
| 4. Storyboard | You get a picture of every step and a voice sample | **Correct or approve** |
| 5. Final | The videos are rendered and checked | Listen before sharing |

The build script refuses to record or render without the matching approval. If the script or pictures change later, the approval is cancelled.

Each product gets its own folder:

```
script/    the brief and the script
screens/   captures, storyboards and the voice sample; may show private data
final/     finished videos and subtitles
work/      sign-ins and temporary files; keep this private
```

## Install

You need [Claude Code](https://claude.com/claude-code), Python 3.10 or newer, Node.js, and Microsoft Edge or Google Chrome.

Windows (PowerShell):

```powershell
git clone https://github.com/VikramShityalkar/product-video-skill.git "$env:USERPROFILE\.claude\skills\product-video"
```

macOS or Linux:

```bash
git clone https://github.com/VikramShityalkar/product-video-skill.git ~/.claude/skills/product-video
```

The first time, the skill needs voice and video tools: about 500 MB to download and 600 MB on disk. The skill tells the assistant to ask before downloading. To see what is missing, or install it yourself, run these in the skill's folder:

```
python scripts/setup.py check
python scripts/setup.py install
```

To keep the tools on another drive, put that folder's path in a file named `home.txt` beside `SKILL.md`.

## Other AI coding tools

The skill was built with Claude Code. It has also made one complete video in Google Antigravity. It is a standard `SKILL.md` folder with Python and Node scripts, so other tools that read this format should be able to load it, but **those marked "No" have not been tested**. Their paths come from their own documentation.

| Tool | Where to put the skill | Tested |
|---|---|---|
| Claude Code | `~/.claude/skills/product-video` | Yes |
| [Google Antigravity](https://antigravity.google/docs/skills) | `~/.gemini/config/skills/product-video` | Yes, one video |
| [OpenAI Codex CLI](https://developers.openai.com/codex/skills) | `~/.agents/skills/product-video` | No |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) | `~/.agents/skills/product-video` | No |
| [Cursor](https://cursor.com/docs/skills) | `~/.agents/skills/product-video` | No |
| [OpenCode](https://opencode.ai/docs/skills) | `~/.agents/skills/product-video` | No |

`~` is your home folder; on Windows, `%USERPROFILE%`. Clone the repository there, then restart the tool.

The tool must be able to run commands on your computer and look at pictures. When you try a new one, check that it really stops and waits for your approval of the script and the storyboard. If it works, or doesn't, please open an issue and say which tool you used.

## Use

Ask Claude in your own words, or type `/product-video`:

> Make product videos of https://demo.example.com for new customers and for admins.

> My Android phone is connected. Make a product video of the Example Shop app for new customers.

**Step-by-step guide: [How to use it](docs/how-to-use.md)**, for a [web app](docs/how-to-use.md#web-app), an [Android app](docs/how-to-use.md#android-app) or an [iPhone app](docs/how-to-use.md#iphone-app).

Use a demo account with sample data. Filming clicks and saves things in the app.

## Good to know

- Tested on Windows 11 only, with Claude Code and, for one video, Google Antigravity. macOS and Linux are untested. Android filming has been tested on an Android 17 emulator, not yet on a real phone beyond the connection check.
- The voice is made on your own computer, so the script is not sent to a voice service. The AI assistant you use does read the script and the screens.
- `work/` can hold saved sign-ins. Delete them when you finish, and never share that folder.
- `work/`, `screens/` and the videos are kept out of git by default.
- Claude cannot hear the result. Listen to each video before you send it out.

## Credits

None of these tools are included in this repository. The setup step downloads them from their own sources, and each keeps its own licence.

| Tool | Used for | Licence |
|---|---|---|
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | The voice | Apache 2.0 |
| [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) | Running the voice | MIT |
| [ONNX Runtime](https://onnxruntime.ai) | Running the voice | MIT |
| [Phonemizer](https://github.com/bootphon/phonemizer) and [eSpeak NG](https://github.com/espeak-ng/espeak-ng) | Pronunciation | GPL 3.0 or later |
| [Playwright](https://playwright.dev) | The browser | Apache 2.0 |
| [Android platform-tools](https://developer.android.com/tools/releases/platform-tools) | Filming a phone (optional) | Android SDK licence |
| [FFmpeg](https://ffmpeg.org), through [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) | Making the video | GPL 3.0 or later |

If you package these tools together with the skill and pass them on, follow their licences too. The background music is generated by a script in this repository.

## Licence

The skill itself is under the [MIT licence](LICENSE). You may use, change and share it, including commercially, as long as you keep the copyright notice.
