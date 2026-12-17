# PoE2 Leveling Overlay

An always-on-top overlay for the Path of Exile 2 campaign. It follows you zone by zone, tells you the current
step and the next one, and keeps a checklist of permanent buffs and gem rewards so nothing gets missed.

It only reads the game's log file (`Client.txt`). It never touches game memory and never sends input to the game.

## Install

1. Download `PoE2-Leveling-Overlay-Setup-x.y.z.exe` from the [latest release](../../releases/latest).
2. Run it. Windows may show **"Windows protected your PC"** because the app is not code-signed:
   click **More info**, then **Run anyway**.
3. The overlay opens straight away. Run the game in **Windowed** or **Borderless windowed** mode
   (overlays cannot draw over true fullscreen).

The app updates itself: when a new version is out, it downloads in the background and installs the next time you close it.

## Using it

- Steps advance automatically when you change zone.
- **Drag** the panel anywhere to move it. **–** minimizes it to a slim bar.
- Tick checklist items as you get them. **↺ Reset** (click twice) starts over for a new character.
- Hotkeys: `Ctrl+Alt+←/→` previous/next step, `Ctrl+Alt+Z` undo an auto-advance, `Ctrl+Alt+H` hide/show.
- If the panel says *Client.txt not found* (e.g. the game is on another drive), click **Pick Client.txt** and choose
  `…\Path of Exile 2\logs\Client.txt`. It remembers the choice.

## Status

Early test build: **Act 1 only**. Items marked *verify* are not confirmed yet. Feedback welcome: tell us the
version shown at the bottom of the panel (e.g. `v0.1.0`) when you report something.
