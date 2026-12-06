import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createAudio, SFX_NAMES, TRACK_KEYS, VOICE_KEYS } from '../../src/audio/index.js';
import { SFX_RECIPES } from '../../src/audio/sfx-recipes.js';
import { DRUM_RECIPES } from '../../src/audio/drums.js';
import { renderChirp, VoiceAnnouncer } from '../../src/audio/voice.js';
import { SoundDirector } from '../../src/audio/director.js';
import { TRACKS, DRUM_PATTERNS } from '../../src/audio/music-tracks.js';
import { PRESETS } from '../../src/audio/instruments.js';
import { SCALES, BASS_PATTERNS, generatePhrase, varyPhrase, arpeggioBar } from '../../src/audio/music-theory.js';
import { createRng } from '../../src/audio/dsp.js';
import { BIOMES } from '../../src/data/biomes.js';

const rms = (d) => Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);

test('createAudio is a safe no-op without Web Audio (Node)', () => {
  const audio = createAudio();
  assert.equal(audio.available, false);
  assert.equal(audio.unlock(), false);
  assert.equal(audio.sfx('rifle', { volume: 1, pan: 0.5 }), false);
  audio.music.play('menu');
  audio.music.setIntensity(0.8);
  audio.music.stop({ fade: 0.5 });
  audio.voice.say('unit_ready');
  audio.setVolumes({ master: 0.5, music: 0.2, sfx: 1, voice: 0 });
  assert.equal(audio.getVolumes().master, 0.5);
  audio.voice.setEnabled(false);
  audio.setMuted(true);
  audio.uiClick(); audio.uiHover(); audio.uiConfirm(); audio.uiSelect(); audio.uiAckAttack(); audio.uiAckMove();
  const director = audio.createDirector({ player: 0, getViewTiles: () => ({ x: 0, y: 0, w: 20, h: 15 }) });
  const events = ['weaponFired', 'weaponImpacted', 'exploded', 'unitDied', 'buildingDestroyed', 'buildingPlaced', 'buildingCompleted',
    'productionStarted', 'productionCompleted', 'unitSpawned', 'insufficientFunds', 'underAttack', 'lowPower',
    'silosNeeded', 'harvestUnloaded', 'deployed', 'deployFailed', 'sold', 'captured', 'beastSurfaced', 'beastAte',
    'dropshipArrived', 'dropshipLanded', 'dropshipDeparted', 'reinforcementsArrived', 'messagePosted', 'objectiveCompleted',
    'missionWon', 'missionLost', 'playerDefeated', 'somethingUnknown'];
  for (const type of events) director.handleEvent({ type, owner: 0, x: 3, y: 3, tx: 2, ty: 2, w: 2, h: 2, weapon: 'cannon', size: 3 });
  director.update();
  assert.ok(SFX_NAMES.length >= 35 && TRACK_KEYS.includes('menu') && VOICE_KEYS.includes('construction_complete'));
});

test('every SFX recipe renders a sane, non-clipping buffer', () => {
  for (const [name, recipe] of Object.entries(SFX_RECIPES)) {
    const buf = recipe.render(24000);
    const peak = buf.peak();
    assert.ok(Number.isFinite(peak), `${name} finite`);
    assert.ok(peak > 0.3 && peak <= 1.0, `${name} peak ${peak}`);
    assert.ok(rms(buf.data) > 0.005, `${name} not silent`);
    assert.ok(buf.duration > 0.02 && buf.duration < 3.5, `${name} duration ${buf.duration}`);
    assert.ok(recipe.gain > 0 && recipe.gain <= 1 && recipe.maxVoices >= 1, `${name} mix meta`);
  }
});

test('drum kit and announcer chirp render', () => {
  for (const [name, render] of Object.entries(DRUM_RECIPES)) {
    const b = render(32000);
    assert.ok(b.peak() > 0.3 && b.peak() <= 1, `drum ${name}`);
  }
  const chirp = renderChirp('Bau abgeschlossen');
  assert.ok(chirp.peak() > 0.3 && chirp.duration > 0.3 && chirp.duration < 2);
});

test('music tracks reference valid presets, scales, patterns and cover every biome', () => {
  for (const biome of Object.keys(BIOMES)) assert.ok(TRACKS[biome], `track for biome ${biome}`);
  for (const key of ['menu', 'galaxy', 'briefing', 'victory', 'defeat']) assert.ok(TRACKS[key], key);
  for (const [key, t] of Object.entries(TRACKS)) {
    assert.ok(SCALES[t.scale], `${key} scale`);
    assert.ok(t.bpm >= 50 && t.bpm <= 160, `${key} bpm`);
    for (const [name, layer] of Object.entries(t.layers)) {
      if (layer.preset) assert.ok(PRESETS[layer.preset], `${key}.${name} preset ${layer.preset}`);
      if (name === 'bass') assert.ok(BASS_PATTERNS[layer.pattern], `${key} bass pattern`);
      if (name === 'drums') {
        assert.ok(DRUM_PATTERNS[layer.pattern], `${key} drum pattern`);
        if (layer.calmPattern) assert.ok(DRUM_PATTERNS[layer.calmPattern], `${key} calm pattern`);
      }
      if (name === 'arp') assert.ok(arpeggioBar(layer.pattern, Math.random).length > 0, `${key} arp pattern`);
    }
    for (const section of t.form) for (const l of section.layers) assert.ok(t.layers[l], `${key} form layer ${l}`);
    const bars = t.form.reduce((s, sec) => s + sec.bars, 0);
    if (t.loop !== false) assert.ok(bars >= 16 && bars <= 40, `${key} loop length ${bars}`);
  }
});

test('generated phrases stay in range and vary', () => {
  const rng = createRng(42);
  const chords = [0, 5, 2, 6];
  const p = generatePhrase(rng, chords, { density: 0.5, low: 0, high: 9 });
  assert.ok(p.length > 4);
  for (const n of p) assert.ok(n.degree >= 0 && n.degree <= 9 && n.step >= 0 && n.step + n.len <= 64);
  const v = varyPhrase(rng, p, chords, { density: 0.5, low: 0, high: 9 });
  assert.notDeepEqual(v, p);
});

function fakeVoiceSetup() {
  let t = 0;
  const spoken = [];
  const backend = {
    ready: true, ends: [],
    speak(text, { onEnd }) { spoken.push(text); this.ends.push(onEnd); },
    cancel() { spoken.push('<cancel>'); },
  };
  const announcer = new VoiceAnnouncer({ backends: [backend], now: () => t, random: () => 0 });
  return { announcer, backend, spoken, advance: (s) => { t += s; } };
}

test('announcer: priorities interrupt, cooldowns suppress, pending lines follow', () => {
  const { announcer, backend, spoken, advance } = fakeVoiceSetup();
  assert.equal(announcer.say('unit_ready'), true);            // priority 1
  assert.equal(announcer.say('select'), false);               // chatter dropped while speaking
  assert.equal(announcer.say('base_under_attack'), true);     // priority 3 interrupts
  assert.deepEqual(spoken, ['Einheit bereit', '<cancel>', 'Basis wird angegriffen']);
  assert.equal(announcer.say('low_power'), true);             // queued (priority 2)
  backend.ends[0]();                                          // stale end of interrupted line → ignored
  assert.equal(spoken.length, 3);
  backend.ends[1]();                                          // current ends → pending plays
  assert.equal(spoken[3], 'Energie niedrig');
  backend.ends[2]();
  advance(1);
  assert.equal(announcer.say('base_under_attack'), false);    // cooldown 15 s
  advance(20);
  assert.equal(announcer.say('base_under_attack'), true);
  announcer.setEnabled(false);
  assert.equal(announcer.say('unit_ready'), false);
});

function fakeDirector(player = 0) {
  let t = 0;
  const played = [];
  const said = [];
  const music = { played: [], intensity: [], play(k) { this.played.push(k); }, setIntensity(v) { this.intensity.push(v); } };
  const d = new SoundDirector({
    sfx: { play: (name, opts) => { played.push({ name, ...opts }); return true; } },
    voice: { say: (k) => { said.push(k); return true; } },
    music,
    player,
    getViewTiles: () => ({ x: 10, y: 10, w: 20, h: 15 }),
    now: () => t,
  });
  return { d, played, said, music, advance: (s) => { t += s; } };
}

test('director exposes only handleEvent, handleEvents and update', () => {
  const { d } = fakeDirector(0);
  assert.deepEqual(Object.keys(d).sort(), ['handleEvent', 'handleEvents', 'update']);
  assert.ok(Object.isFrozen(d));
});

test('director maps events to positional sfx and own-player voice lines', () => {
  const { d, played, said, music, advance } = fakeDirector(0);
  d.handleEvent({ type: 'weaponFired', weapon: 'cannon', x: 12, y: 15, owner: 1 });
  assert.equal(played[0].name, 'cannon');
  assert.ok(played[0].pan < 0 && played[0].volume > 0.9);
  d.handleEvent({ type: 'weaponFired', weapon: 'cannon', x: 200, y: 200, owner: 1 });  // far away → culled
  assert.equal(played.length, 1);
  for (let i = 0; i < 10; i++) d.handleEvent({ type: 'weaponFired', weapon: 'rifle', x: 15, y: 15, owner: 0 });
  assert.equal(played.filter((p) => p.name === 'rifle').length, 4); // 5 per 100 ms window incl. cannon
  advance(0.2);
  d.handleEvent({ type: 'productionCompleted', owner: 0, item: 'power', category: 'structure' });
  d.handleEvent({ type: 'productionCompleted', owner: 1, item: 'power', category: 'structure' });
  assert.deepEqual(said, ['construction_complete']);
  d.handleEvent({ type: 'productionCompleted', owner: 0, item: 'tank', category: 'vehicle' });
  d.handleEvent({ type: 'underAttack', owner: 0, targetKind: 'building', x: 1, y: 1 });
  d.handleEvent({ type: 'unitDied', owner: 0, entityType: 'infantry', x: 15, y: 15 });
  d.handleEvent({ type: 'exploded', size: 4, x: 15, y: 15 });
  d.handleEvent({ type: 'buildingDestroyed', owner: 1, killerOwner: 0, tx: 14, ty: 14, w: 2, h: 2 });
  assert.ok(said.includes('unit_ready') && said.includes('base_under_attack') && said.includes('unit_lost') && said.includes('enemy_structure_destroyed'));
  assert.ok(played.some((p) => p.name === 'explosion_large') && played.some((p) => p.name === 'building_collapse'));
  said.length = 0;
  d.handleEvent({ type: 'captured', id: 5, entityType: 'power', owner: 0, previousOwner: 1 });
  d.handleEvent({ type: 'captured', id: 6, entityType: 'power', owner: 1, previousOwner: 0 });
  d.handleEvent({ type: 'beastAte', id: 7, x: 15, y: 15, victimEntityType: 'tank', victimOwner: 0 });
  assert.deepEqual(said, ['building_captured', 'building_lost', 'unit_lost']);
  d.handleEvent({ type: 'missionWon' });
  assert.deepEqual(music.played, ['victory']);
  d.update();
  assert.equal(music.intensity.at(-1), 1);       // combat recently
  advance(30);
  d.update();
  assert.ok(music.intensity.at(-1) < 0.5);       // calm again
});
