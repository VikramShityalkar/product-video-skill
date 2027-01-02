# How to use it

[Web app](#web-app) · [Android app](#android-app) · [iPhone app](#iphone-app) · [What happens next](#what-happens-next) · [Problems](#problems)

[Install the skill](../README.md#install) first. Then you talk to the assistant in your own words; you don't run any commands yourself. Typing `/product-video` starts the skill by name in Claude Code.

**Before you start, have ready:**
- A demo account with sample data. Filming taps, types and saves for real.
- Who will watch: customers, managers, new staff?
- Permission to film the app, if it isn't yours.

## Web app

1. **Ask, with the address:**

   > Make product videos of https://demo.example.com for new customers and for admins.

2. **Sign in when a window opens.** Type your password there, never in the chat, then close the window. You do this once for each type of user.
3. **Answer the questions.** The assistant looks through the app, then asks about what it could not work out.

Continue with [What happens next](#what-happens-next).

## Android app

You need a phone or tablet with a USB cable that carries data, or a running emulator. The app must already be installed.

### Connect the phone

The assistant checks the connection and tells you which step is missing. Names vary a little between makers.

1. **Turn on Developer options.** Open Settings > About phone and tap **Build number** seven times.
2. **Turn on USB debugging.** Open Settings > System > Developer options and switch on **USB debugging**.
3. **Plug in the cable** and unlock the phone. If it asks what USB is for, choose **File transfer**.
4. **Tap Allow** when the phone asks "Allow USB debugging?".

On Xiaomi phones, also switch on **USB debugging (Security settings)**, or the phone refuses the taps.

### Make the video

1. **Ask, with the app's name:**

   > My Android phone is connected. Make a product video of the Example Shop app for new customers.

2. **Sign in to the app yourself,** with the demo account.
3. **Leave the phone alone while it films,** unlocked and plugged in. You will see it tap and swipe by itself.
4. **Do the steps only you can do.** For a fingerprint, a one-time code or the camera, the assistant says what to do and when to start. Do it on the phone, then say "done".

Continue with [What happens next](#what-happens-next).

### What it does to your phone

- It uses only the app you name, and stops if another app comes to the front.
- While filming, notification pop-ups are off and the status bar shows 10:00 and a full battery. Your settings are put back afterwards.
- It closes and reopens the app before filming, so save anything you were doing in it.
- It never asks for your PIN.

When you have finished, you can switch USB debugging off again.

## iPhone app

The assistant cannot control an iPhone, so you make the recordings.

1. **Ask for the list:**

   > Make a product video of my iPhone app. Tell me which screens to record.

2. **Record each step** with the iPhone's own Screen Recording, from Control Centre. Use sample data and turn on Do Not Disturb.
3. **Copy the files to the computer** and say where they are.

Screenshots work too.

## What happens next

It is the same for web and mobile. Nothing is rendered until you have said yes twice.

1. **Approve the script.** You get a table of what is on screen and what the voice says. Correct anything, especially promises and numbers.
2. **Approve the pictures and voice.** You get a storyboard and a short voice sample. Look for private data, and check how the product's name is said.
3. **Get the videos** from the `final/` folder: each with the voice, without it, and with a subtitle file. Listen to each one in full before you share it, because the assistant cannot hear.

To change something later, just say so:

> Make the second video shorter, and use a British voice.

## Problems

| What you see | What to do |
|---|---|
| The phone is not found | Try another cable, as some only charge. Unlock the phone and check that USB debugging is on |
| "Allow USB debugging?" never appears | Unplug the phone, unlock it, and plug it in again |
| Several devices are found | Tell the assistant which one to use, or disconnect the others |
| The picture is black | The app blocks screen capture, as most banking apps do. Use a demo build that allows it |
| The phone was unplugged while filming | Plug it in again and ask the assistant to restore the phone settings |
| The sign-in has expired (web) | Ask to sign in again |
| A real name or price is visible | Say which. It can be blurred in pictures; a phone recording has to be filmed again with sample data |
