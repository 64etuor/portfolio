# Film audio — sources & licenses

The film score and sampled effects were downloaded 2026-10-13 from Pixabay. Everything is under the **Pixabay Content License**:
free for commercial and non-commercial use, no attribution required, not to be sold or redistributed
as standalone audio files. Summary: https://pixabay.com/service/license-summary/
None of these items is marked "AI generated" on its Pixabay page.

## Score — `film-score.mp3`

198.0 s, 112 kbps CBR, 44.1 kHz stereo. An edit of one track:

| Title | Artist | Source page | License | Notes |
|-------|--------|-------------|---------|-------|
| Reflected Light | SergePavkinMusic | https://pixabay.com/music/beautiful-plays-reflected-light-147979/ | Pixabay Content License | Marked **"Content ID Registered"**: no effect on the website. If the film is uploaded to YouTube or another Content ID platform, dispute any claim with the free Pixabay license certificate. |

The edit is phrase-aligned (13.71 s phrases), with levels and filters automated. The exact recipe is in
`src/lib/sfx/score.ts` and `.omc/score/cands/reflected.json`. It was rendered with an
OfflineAudioContext (Chromium) and encoded with LAME (lameenc).

## Sound effects — `sfx/film-sfx.mp3` + `sfx/film-sfx.json`

The sprite is mono, 128 kbps. Each sample was trimmed, pitched to the score's key where tonal, band-limited,
faded and normalized (`.omc/score/v3/sprite.mjs`).

| Sprite key | Title | Creator | Source page |
|------------|-------|---------|-------------|
| tick | Soft UI Click | Universfield | https://pixabay.com/sound-effects/film-special-effects-soft-ui-click-147352/ |
| type | UI Click Soft | SoundShelfStudio | https://pixabay.com/sound-effects/technology-ui-click-soft-512213/ |
| beep | UI Futuristic HUD Beep | SoundShelfStudio | https://pixabay.com/sound-effects/film-special-effects-ui-futuristic-hud-beep-525658/ |
| data | UI Data Processing Beep | SoundShelfStudio | https://pixabay.com/sound-effects/film-special-effects-ui-data-processing-beep-527474/ |
| scan | UI Tactical Scan Beep | SoundShelfStudio | https://pixabay.com/sound-effects/film-special-effects-ui-tactical-scan-beep-537294/ |
| lock | UI Target Locked Beep | SoundShelfStudio | https://pixabay.com/sound-effects/film-special-effects-ui-target-locked-beep-535369/ |
| confirm | Navigation Confirm Beep | SoundShelfStudio | https://pixabay.com/sound-effects/film-special-effects-navigation-confirm-beep-535096/ |
| chime | Soft Notification | Universfield | https://pixabay.com/sound-effects/film-special-effects-soft-notification-146623/ |
| chime2 | Soft Notification | Universfield | https://pixabay.com/sound-effects/film-special-effects-soft-notification-131438/ |
| pop | Bubble Pop 04 | Universfield | https://pixabay.com/sound-effects/people-bubble-pop-04-323580/ |
| whoosh | Slow Swoosh | Universfield | https://pixabay.com/sound-effects/film-special-effects-slow-swoosh-567191/ |
| swish | Thin Swoosh | Universfield | https://pixabay.com/sound-effects/film-special-effects-thin-swoosh-352756/ |
| impact | Cinematic Impact Hit | Universfield | https://pixabay.com/sound-effects/film-special-effects-cinematic-impact-hit-352702/ |
| thud | Cinematic Impact Boom 05 | Universfield | https://pixabay.com/sound-effects/film-special-effects-cinematic-impact-boom-05-352465/ |
| glitch | Glitch Transition 1 | AleXZavesa | https://pixabay.com/sound-effects/glitch-transition-1-463623/ |
| riser | Short Sweep 01 - BRVHRTZ | BRVHRTZ | https://pixabay.com/sound-effects/film-special-effects-short-sweep-01-brvhrtz-224283/ |

The sprite still contains every key above, but only `tick`, `type`, `whoosh`, `swish`, `impact` and `thud` are played.
All other sounds (`beep`, `data`, `scan`, `lock`, `confirm`, `chime`, `chime2`, `pop`, `glitch`, `riser`, plus `cut`, `boot`,
`reject`, `pulse` and `crack`) are synthesized in `src/lib/sfx/recipes.ts`.
That file also has a synthesized fallback for every sample, used if the sprite fails to load.

## Seoul FM — desk turntable

Six original instrumental arrangements, each 24 bars long. All are mastered with a narrower stereo field,
soft high-frequency roll-off, mild saturation and pitch drift. Files are stereo MP3 at 44.1 kHz.

| File | Weather | Instrumentation | Seconds |
|---|---|---|---:|
| `bgm-clear.mp3` | Clear | Mondo lounge, vibraphone, electric piano, syncopated bass | 64 |
| `bgm-cloudy.mp3` | Overcast, also the fallback | Grand piano with syncopated chords | 84 |
| `bgm-rain.mp3` | Rain | Solo grand piano with a descending inner voice | 96 |
| `bgm-storm.mp3` | Thunderstorm | Half-time drums, minor chords and low pads | 72 |
| `bgm-fog.mp3` | Fog | New age pads and distant mallets | 96 |
| `bgm-snow.mp3` | Snow | New age felt piano arpeggios and sustained pads | 90 |

The rain and overcast pieces use [Salamander Grand Piano V3](https://github.com/sfzinstruments/SalamanderGrandPiano)
by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
The Yamaha C5 samples were trimmed, pitch-shifted, sequenced, reverberated and mastered for these arrangements.

### Record noise — `bgm-vinyl.mp3`

Two [CC0](https://creativecommons.org/publicdomain/zero/1.0/) recordings from Freesound,
trimmed, filtered, levelled and crossfaded. The needle drop is pitched down two semitones.
Both recordings have a low-mid boost around 155 Hz and softened treble. The needle drop plays once. Only the last 25.2 seconds loop.

- [Record Player Needle is dropped & Vinyl crackling](https://freesound.org/people/Breviceps/sounds/556722/) by Breviceps
- [vinyl record groove loop 2](https://freesound.org/people/jupiterr/sounds/721188/) by jupiterr

## MUMU switch recordings

Both recordings are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Excerpts from the Freesound HQ previews were trimmed into press and release samples, faded and levelled.

- [Mechanical Keyboard 'Cherry Blue Switches'](https://freesound.org/people/EricsSoundschmiede/sounds/382057/) by EricsSoundschmiede — `sfx/mx-blue-*.wav`, white front keys.
- [remote.wav](https://freesound.org/people/planetcomedy/sounds/334137/) by planetcomedy — `sfx/deck-*.wav`, LCD keys and dial press. This is a remote-control button recording.

### MUMU switch selector

These additional [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) Freesound recordings were trimmed from HQ previews, converted to mono, faded and levelled. Only the two white keys use this selection.

- [Cherry MX Brown](https://freesound.org/people/majod/sounds/400167/) by majod — `mx-brown`
- [Cherry Red](https://freesound.org/people/handygaber/sounds/499773/) by handygaber — `mx-red`
- [Cherry MX Black](https://freesound.org/people/ujonathan/sounds/628325/) by ujonathan — `mx-black`
- [Gateron Red](https://freesound.org/people/IRF1010N/sounds/583085/) by IRF1010N — `gateron-red`
- [Topre 45g](https://freesound.org/people/grcekh/sounds/546033/) by grcekh — `topre`

The `salt-style` option is an interpretation made from the Gateron Red sample with lower pitch, filtering and EQ. It is not a Sea Salt recording.
