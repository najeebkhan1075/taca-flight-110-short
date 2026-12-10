# TACA Flight 110 - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg limiter).
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135, atempo 1.06), gain only. Music +3 dB standard section targets (ducked -3 dB under speech), SFX events -6 dB under naive level, ambience beds unreduced.

## Master
- mix.wav: **-14.0 LUFS** integrated (-13.98 measured), true peak **-1.34 dBTP** (ffmpeg loudnorm verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 63.673 s.
- Premaster -19.75 LUFS / TP -1.36; master gain +6.2 dB into ffmpeg alimiter (limit 0.85, level=false).
- Voice stem reference -19.86 LUFS before master gain. Music dead stop on 'flamed out' (25.01 s).

## Music cues
| time s | cue |
|---|---|
| 0.00 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.85 under grass bank |
| 4.45 | setting: theme A1-A2 light (glock + fife, tuba, horns, light snare) |
| 8.40 | full band: theme A3-A4 under forty-five aboard |
| 12.45 | action march: captain, radar gap, hail (theme repeats 12.45/16.45/20.45) |
| 24.00 | snare roll crescendo into dead stop on flamed out |
| 25.00 | DEAD STOP on flamed out - music silent through glide |
| 27.40 | warm return: pad Bb-Eb/Bb-Bb-F7, soft low brass, vibes through restart/canal/levee/landing |
| 48.35 | analogy: music-box theme over campfire-under-waterfall |
| 53.85 | investigators: march returns, 6 whistlers |
| 57.45 | dead stop, then warm pad: engine changed on site |
| 60.65 | callback: grass-bank runway, relaxed swung vibes, walking bass, brushes |
| 63.05 | final Bb chord on back to work, rings out |

## SFX cues
| time s | frame | cue | what | kind | naive LU | applied LU | measured rel voice |
|---|---|---|---|---|---|---|---|
| 0.00 | 0 | amb_farm | storm air: wind, distant thunder rumble (hook-setting) | bed | -29 | -29.0 | -29.0 |
| 25.01 | 750 | amb_blast | quiet glide bed after flameout | bed | -18 | -18.0 | -18.0 |
| 27.34 | 820 | amb_farm2 | warm air returns (restart, levee, analogy, callback) | bed | -30 | -30.0 | -30.0 |
| 1.09 | 33 | bell_knock | hail knocks on fuselage (hook) | event | -8 | -14.0 | -14.0 |
| 3.90 | 117 | family_murmur | cabin murmur, descending toward New Orleans | event | -10 | -16.0 | -16.1 |
| 21.50 | 645 | warning_clank | heavy hail hammering the jet | event | -7 | -13.0 | -13.0 |
| 27.34 | 820 | release_clank | luckily: auxiliary power hum returns | event | -10 | -16.0 | -16.0 |
| 40.24 | 1207 | exploded_hit | levee spotted: hopeful chime | event | -6 | -12.0 | -12.0 |
| 53.79 | 1614 | house_wreck | investigators: engine-test clinks | event | -5 | -11.0 | -11.0 |
| 29.32 | 880 | doors_smash | unluckily: overheating engines, water and hail | event | -5 | -11.0 | -11.0 |
| 36.04 | 1081 | fall_whistle | canal below: water whoosh | event | -6 | -12.0 | -12.0 |
| 11.65 | 349 | cat_bell | captain introduced: soft chime | event | -16 | -22.0 | -22.0 |
| 57.46 | 1724 | chickens_gone | days later: airfield steps | event | -13 | -19.0 | -19.3 |
| 25.01 | 750 | impact_boom | flameout: soft thud, then quiet | event | -12 | -18.0 | -18.0 |
| 48.28 | 1448 | squeeze_creak | campfire analogy: creak and low rumble | event | -9 | -15.0 | -15.0 |
| 49.54 | 1486 | hands_strain | waterfall over campfire: whoosh | event | -10 | -16.0 | -16.0 |
| 45.94 | 1378 | empty_swell | relief swell: all survived | event | -10 | -16.0 | -16.0 |
| 46.64 | 1399 | empty_pop | survived: soft pop of relief | event | -5 | -11.0 | -11.0 |
| 53.79 | 1614 | survived_clank | certification tests: quiet clinks | event | -11 | -17.0 | -17.0 |
| 60.61 | 1818 | crater_steps | grass-bank callback steps | event | -16 | -22.0 | -22.0 |
| 61.41 | 1842 | theatre_step | quiet grass step 2/3 in callback | event | -16 | -22.0 | -22.0 |
| 62.21 | 1866 | theatre_step | quiet grass step 3/3 in callback | event | -16 | -22.0 | -22.0 |
| 62.77 | 1883 | final_chime | soft triangle chime on the final chord | event | -12 | -18.0 | -18.0 |
