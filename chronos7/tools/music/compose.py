#!/usr/bin/env python3
"""Writes the LMMS projects of CHRONOS-7 (open them in LMMS 1.2 to keep composing by hand):

  tools/music/chronos_theme.mmp  – sleek synth theme for title, lab and cockpit (A minor, 84 BPM, 24 bars ≈ 69 s, loops)
  tools/music/travel_whoosh.mmp  – the time jump: filtered noise sweep + rising saw swell (≈ 3.5 s)

Only built-in LMMS plugins are used (TripleOscillator, ReverbSC), so the projects render headless on any
LMMS 1.2 install: tools/music/render.sh → assets/audio/music/*.ogg and assets/audio/sfx/travel.ogg.
"""
import os
from xml.sax.saxutils import quoteattr

HERE = os.path.dirname(os.path.abspath(__file__))
TICKS_PER_BAR = 192           # LMMS: 48 ticks per quarter note
A4 = 57                       # LMMS key numbering (MIDI note − 12)


def note_key(name: str) -> int:
    """'A3', 'C#4', 'Eb2' → LMMS key."""
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    base, rest = names[name[0]], name[1:]
    if rest[0] in "#b":
        base += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return int(rest) * 12 + base


def osc(wave=(2, 2, 2), vol=(33, 33, 33), coarse=(0, 0, 0), fine=(0, 7, -7), pan=(0, 30, -30)):
    """TripleOscillator settings. Waves: 0 sine, 1 triangle, 2 saw, 3 square, 4 moog saw, 5 exp, 6 noise."""
    attrs = {"modalgo1": 2, "modalgo2": 2}
    for i in range(3):
        attrs.update({f"wavetype{i}": wave[i], f"vol{i}": vol[i], f"coarse{i}": coarse[i], f"finel{i}": fine[i],
                      f"finer{i}": -fine[i] if i else 0, f"pan{i}": pan[i], f"phoffset{i}": 0, f"stphdetun{i}": 0,
                      f"userwavefile{i}": ""})
    return "<tripleoscillator %s/>" % " ".join(f'{k}="{v}"' for k, v in attrs.items())


def env(att=0.0, dec=0.5, sus=0.5, rel=0.1, amt=1.0, hold=0.0):
    return f'lpdel="0" amt="{amt}" rel="{rel}" latt="0" sus="{sus}" lspd="0.1" att="{att}" pdel="0" lamt="0" dec="{dec}" x100="0" lshp="0" hold="{hold}"'


OFF = env(amt=0)


class Track:
    def __init__(self, name, oscillator, vol=60, cutoff=4000, res=0.5, vol_env=None, cut_env=OFF, pitch_env=OFF):
        self.name, self.osc, self.vol = name, oscillator, vol
        self.cutoff, self.res = cutoff, res
        self.vol_env = vol_env or env(att=0.0, dec=0.5, sus=0.0, rel=0.3)
        self.cut_env, self.pitch_env = cut_env, pitch_env
        self.notes = []                 # (pos ticks, len ticks, key, vol)

    def add(self, bar, beat, length_beats, key, vol=100):
        if isinstance(key, str):
            key = note_key(key)
        self.notes.append((int(bar * TICKS_PER_BAR + beat * 48), max(1, int(length_beats * 48)), key, vol))

    def xml(self, bars):
        notes = "\n".join(f'          <note pos="{p}" len="{n}" key="{k}" vol="{v}" pan="0"/>' for p, n, k, v in sorted(self.notes))
        return f"""    <track type="0" muted="0" solo="0" name={quoteattr(self.name)}>
      <instrumenttrack vol="{self.vol}" pan="0" fxch="0" pitch="0" basenote="57" pitchrange="1">
        <instrument name="tripleoscillator">
          {self.osc}
        </instrument>
        <eldata fres="{self.res}" ftype="0" fcut="{self.cutoff}" fwet="1">
          <elvol {self.vol_env}/>
          <elcut {self.cut_env}/>
          <elres {OFF}/>
          <elpitch {self.pitch_env}/>
          <elpan {OFF}/>
        </eldata>
        <chordcreator chord-enabled="0" chord="0" chordrange="1"/>
        <arpeggiator arp-enabled="0" arp="0" arprange="1" arptime="100" arpgate="100" arpdir="0" arpmode="0"/>
        <midiport inputcontroller="0" outputcontroller="0" inputchannel="0" outputchannel="1" fixedinputvelocity="-1" fixedoutputvelocity="-1" outputprogram="1" basevelocity="63" readable="0" writable="0"/>
        <fxchain numofeffects="0" enabled="0"/>
      </instrumenttrack>
      <pattern pos="0" len="{bars * TICKS_PER_BAR}" type="1" name={quoteattr(self.name)} muted="0" steps="16">
{notes}
      </pattern>
    </track>"""


def project(tracks, bars, bpm, reverb=(0.88, 9000, 0.72)):
    size, color, wet = reverb
    return f"""<?xml version="1.0"?>
<!DOCTYPE lmms-project>
<lmms-project type="song" version="1.0" creator="LMMS" creatorversion="1.2.2">
  <head bpm="{bpm}" timesig_numerator="4" timesig_denominator="4" mastervol="100" masterpitch="0"/>
  <song>
    <trackcontainer type="song" visible="1" width="600" height="300" x="5" y="5" maximized="0" minimized="0">
{chr(10).join(t.xml(bars) for t in tracks)}
    </trackcontainer>
    <fxmixer visible="0" width="561" height="332" x="5" y="310" maximized="0" minimized="0">
      <fxchannel num="0" name="Master" muted="0" soloed="0" volume="1">
        <fxchain numofeffects="1" enabled="1">
          <effect name="reverbsc" on="1" wet="{wet}" gate="0" autoquit="1" autoquit_numerator="4" autoquit_denominator="4" syncmode="0">
            <reverbsc input_gain="0" size="{size}" color="{color}" output_gain="0"/>
            <key/>
          </effect>
        </fxchain>
      </fxchannel>
    </fxmixer>
    <timeline lp0pos="0" lp1pos="{bars * TICKS_PER_BAR}" lpstate="0"/>
    <controllers/>
    <projectnotes visible="0" width="640" height="400" x="1" y="1" maximized="0" minimized="0"><![CDATA[CHRONOS-7 – generated by tools/music/compose.py]]></projectnotes>
  </song>
</lmms-project>
"""


# --- the theme ------------------------------------------------------------------------------------------------
# Am(add9) – Fmaj7 – Dm9 – Esus4/E, each two bars; three 8-bar sections: pad + bass, + arpeggio, + bell melody.
CHORDS = [
    (["A2"], ["A3", "C4", "E4", "B4"]),
    (["F2"], ["F3", "A3", "C4", "E4"]),
    (["D2"], ["D3", "F3", "A3", "E4"]),
    (["E2"], ["E3", "A3", "B3", "E4"]),
]
MELODY = [  # (bar offset in section, beat, beats, note) – one 8-bar phrase
    (0, 0, 1.5, "E5"), (0, 1.5, 0.5, "D5"), (0, 2, 2, "C5"), (1, 0, 3, "B4"), (1, 3, 1, "A4"),
    (2, 0, 1.5, "C5"), (2, 1.5, 0.5, "B4"), (2, 2, 2, "A4"), (3, 0, 4, "E5"),
    (4, 0, 1.5, "F5"), (4, 1.5, 0.5, "E5"), (4, 2, 2, "C5"), (5, 0, 2, "A4"), (5, 2, 2, "C5"),
    (6, 0, 2, "B4"), (6, 2, 1, "A4"), (6, 3, 1, "G#4"), (7, 0, 4, "A4"),
]


def theme():
    bars, bpm = 24, 84
    pad = Track("Glas-Pad", osc(wave=(2, 2, 1), vol=(30, 30, 26), fine=(0, 9, -9), coarse=(0, 0, -12)), vol=46,
                cutoff=1500, res=0.6, vol_env=env(att=0.9, dec=1.0, sus=0.0, rel=1.4))
    bass = Track("Sub-Bass", osc(wave=(0, 4, 0), vol=(55, 22, 0), fine=(0, 0, 0), pan=(0, 0, 0)), vol=58,
                 cutoff=700, res=0.4, vol_env=env(att=0.02, dec=0.6, sus=0.15, rel=0.4))
    arp = Track("Holo-Arp", osc(wave=(3, 1, 0), vol=(28, 24, 0), fine=(0, 5, 0), coarse=(0, 12, 0)), vol=34,
                cutoff=2600, res=0.7, vol_env=env(att=0.0, dec=0.18, sus=0.9, rel=0.15),
                cut_env=env(att=0.0, dec=0.15, sus=0.9, rel=0.1, amt=0.4))
    bell = Track("Bernstein-Glocke", osc(wave=(0, 1, 0), vol=(40, 18, 10), coarse=(0, 12, 19), fine=(0, 0, 0), pan=(0, 15, -15)),
                 vol=40, cutoff=6000, res=0.3, vol_env=env(att=0.01, dec=1.1, sus=0.6, rel=0.9))
    for bar in range(bars):
        root, chord = CHORDS[(bar // 2) % 4]
        section = bar // 8
        if bar % 2 == 0:
            for k in chord:
                pad.add(bar, 0, 8, k, 80)
        bass.add(bar, 0, 1.5, root[0], 100)
        bass.add(bar, 2.5, 1.0, root[0], 70)
        bass.add(bar, 3.5, 0.5, root[0].replace("2", "3"), 60)
        if section >= 1:
            pattern = [0, 1, 2, 3, 2, 1, 3, 2]
            for i in range(8):
                k = note_key(chord[pattern[i]]) + 12
                arp.add(bar, i * 0.5, 0.45, k, 70 if i % 2 else 92)
        if section == 2:
            for off, beat, length, k in MELODY:
                if off == bar - 16:
                    bell.add(bar, beat, length, k, 90)
    return project([pad, bass, arp, bell], bars, bpm)


def whoosh():
    bars, bpm = 2, 120          # 4 s
    noise = Track("Tunnel-Rauschen", osc(wave=(6, 6, 2), vol=(40, 30, 0), fine=(0, 0, 0)), vol=70, cutoff=300, res=1.4,
                  vol_env=env(att=1.4, dec=1.0, sus=0.0, rel=1.2),
                  cut_env=env(att=1.6, dec=1.0, sus=0.6, rel=1.0, amt=0.9))
    swell = Track("Sprung-Anstieg", osc(wave=(2, 2, 0), vol=(30, 30, 0), fine=(0, 12, 0)), vol=48, cutoff=1800, res=0.8,
                  vol_env=env(att=1.5, dec=0.6, sus=0.0, rel=0.8),
                  pitch_env=env(att=1.8, dec=0.5, sus=0.0, rel=0.6, amt=1.0))
    noise.add(0, 0, 5, "A3", 100)
    for k in ("A2", "E3", "A3"):
        swell.add(0, 0, 5, k, 80)
    return project([noise, swell], bars, bpm, reverb=(0.8, 10000, 0.5))


if __name__ == "__main__":
    for name, xml in (("chronos_theme", theme()), ("travel_whoosh", whoosh())):
        path = os.path.join(HERE, f"{name}.mmp")
        with open(path, "w") as f:
            f.write(xml)
        print(f"  {path}")
