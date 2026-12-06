#!/usr/bin/env python3
"""Small synthesized UI/world sound effects (numpy → WAV → OGG via ffmpeg): pickup, click, step, thunder.
The travel whoosh comes from LMMS (travel_whoosh.mmp). Usage: python3 sfx.py <out_dir>"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, att, dec):
    a = int(SR * att)
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a) if a else 1
    e[a:] = np.exp(-np.arange(n - a) / (SR * dec))
    return e


def lowpass(x, alpha):
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def pickup():   # two rising holo blips (cyan UI)
    out = []
    for f in (880, 1320):
        x = t(0.09)
        out.append(np.sin(2 * np.pi * f * x) * 0.5 + np.sin(2 * np.pi * f * 2 * x) * 0.15)
        out[-1] *= env(len(x), 0.004, 0.035)
    return np.concatenate(out + [np.zeros(int(SR * 0.05))])


def click():
    x = t(0.05)
    return (np.sin(2 * np.pi * 2200 * x) * 0.4 + rng.normal(0, 0.15, len(x))) * env(len(x), 0.001, 0.006)


def step():
    x = t(0.18)
    thump = np.sin(2 * np.pi * (90 - 40 * x / 0.18) * x) * env(len(x), 0.002, 0.04)
    grit = lowpass(rng.normal(0, 1, len(x)), 0.25) * env(len(x), 0.001, 0.02) * 0.3
    return (thump * 0.7 + grit) * 0.8


def thunder():
    x = t(3.2)
    crack = rng.normal(0, 1, len(x)) * env(len(x), 0.005, 0.12)
    rumble = lowpass(rng.normal(0, 1, len(x)), 0.02) * env(len(x), 0.1, 1.1) * 6
    rumble *= 1 + 0.5 * np.sin(2 * np.pi * 1.7 * x)
    return lowpass(crack, 0.35) * 0.6 + rumble


def save(out_dir, name, data):
    data = data / max(1e-6, np.abs(data).max()) * 0.8
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, f"{name}.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((data * 32767).astype(np.int16).tobytes())
        ogg = os.path.join(out_dir, f"{name}.ogg")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libvorbis", "-q:a", "4", ogg], check=True)
    print(f"  {ogg}")


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "..", "assets", "audio", "sfx")
    os.makedirs(out, exist_ok=True)
    for name, fn in (("pickup", pickup), ("click", click), ("step", step), ("thunder", thunder)):
        save(out, name, fn())
