// Public entry point of the audio layer (CONTRACT §5).
// createAudio() wires engine, effects, music, announcer and the event director together.
// It never throws – without Web Audio every call is a silent no-op.

import { AudioEngine } from './engine.js';
import { SfxPlayer, SFX_NAMES } from './sfx.js';
import { MusicPlayer } from './music.js';
import { TRACK_KEYS } from './music-tracks.js';
import { VoiceAnnouncer, WebSpeechBackend, ChirpBackend, VOICE_KEYS } from './voice.js';
import { SoundDirector } from './director.js';

export { SFX_NAMES, TRACK_KEYS, VOICE_KEYS };

/**
 * @param {{env?: object}} [options] env = global object providing AudioContext / speechSynthesis
 */
export function createAudio({ env = globalThis } = {}) {
  const engine = new AudioEngine(env);
  const effects = new SfxPlayer(engine);
  const musicPlayer = new MusicPlayer(engine, { timers: env });
  const now = () => (env.performance?.now ? env.performance.now() : Date.now()) / 1000;

  const backends = [];
  if (env.speechSynthesis && env.SpeechSynthesisUtterance) {
    backends.push(new WebSpeechBackend(env.speechSynthesis, env.SpeechSynthesisUtterance));
  }
  backends.push(new ChirpBackend(engine));
  const lineListeners = new Set();
  const announcer = new VoiceAnnouncer({
    onLine: (line) => { for (const fn of lineListeners) fn(line); },
    backends,
    now,
    volume: () => engine.effectiveVolume('voice'),
    onSpeakStart: () => engine.setDucked(true),
    onSpeakEnd: () => engine.setDucked(false),
  });

  const sfx = (name, opts) => effects.play(name, opts);

  const music = Object.freeze({
    play: (key, opts) => musicPlayer.play(key, opts),
    /** @param {{fade?:number}} [opts] fade-out seconds (default 1) */
    stop: ({ fade = 1 } = {}) => musicPlayer.stop(fade),
    setIntensity: (level) => musicPlayer.setIntensity(level),
    get current() { return musicPlayer.current; },
    get intensity() { return musicPlayer.intensity; },
  });

  const voice = Object.freeze({
    say: (key) => announcer.say(key),
    setEnabled: (enabled) => announcer.setEnabled(enabled),
    get enabled() { return announcer.enabled; },
    get speaking() { return announcer.speaking; },
    /**
     * Subscribe to announcer lines (subtitles; also fires while the voice is disabled).
     * @param {(line:{key:string, text:string, priority:number}) => void} fn
     * @returns {() => void} unsubscribe
     */
    onLine: (fn) => { lineListeners.add(fn); return () => lineListeners.delete(fn); },
  });

  return Object.freeze({
    /** Web Audio supported on this platform. */
    get available() { return engine.available; },
    /** unlock() has created the audio context. */
    get unlocked() { return engine.started; },

    unlock: () => engine.unlock(),
    sfx,
    music,
    voice,

    setVolumes: (volumes) => engine.setVolumes(volumes),
    getVolumes: () => engine.getVolumes(),
    setMuted: (muted) => engine.setMuted(muted),

    /**
     * Event → sound mapper for one game. Call `director.update()` every frame.
     * @param {{player:number, getViewTiles: () => {x:number,y:number,w:number,h:number}, adaptiveMusic?: boolean}} opts
     *        player = listening player; getViewTiles = camera view in TILE units
     */
    createDirector: ({ player, getViewTiles, adaptiveMusic = true }) =>
      new SoundDirector({ sfx: effects, voice: announcer, music: musicPlayer, player, getViewTiles, now, adaptiveMusic }),

    // ---- interface helpers
    uiClick: () => sfx('click'),
    uiHover: () => sfx('menu_hover'),
    uiConfirm: () => sfx('menu_confirm'),
    uiError: () => sfx('error'),
    uiTyping: () => sfx('typing'),
    /** Unit selection feedback: blip plus an occasional "Zu Befehl". */
    uiSelect: () => { sfx('select'); announcer.say('select'); },
    /** Move-order acknowledgement. */
    uiAckMove: () => { sfx('ack_move'); announcer.say('ack'); },
    /** Attack-order acknowledgement. */
    uiAckAttack: () => { sfx('ack_attack'); announcer.say('ack'); },
  });
}
