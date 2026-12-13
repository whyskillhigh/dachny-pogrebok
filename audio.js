/**
 * Дачный Погребок: Мастерская Закаток (v9.0)
 * Аудиосистема: 4 живых фоновых MP3-трека CC0 + реальные CC0 SFX (.wav/.mp3)
 * с мгновенным процедурным синтезатором как бесшовный фоллбэк.
 */

const PENTATONIC_SCALE = [
    523.25, // Tier 0: Черника (C5)
    587.33, // Tier 1: Клубничка (D5)
    659.25, // Tier 2: Огурчики (E5)
    783.99, // Tier 3: Помидорка (G5)
    880.00, // Tier 4: Садовый персик (A5)
    1046.50,// Tier 5: Дачная дыня (C6)
    1174.66,// Tier 6: Банка огурчиков (D6)
    1318.51 // Tier 7: Золотой мёд (E6)
];

const BGM_TRACK_URLS = {
    menu: 'assets/audio/bgm_menu.mp3',
    campaign: 'assets/audio/bgm_campaign.mp3',
    classic: 'assets/audio/bgm_classic.mp3',
    blitz: 'assets/audio/bgm_blitz.mp3'
};

const SFX_URLS = {
    click: 'assets/sfx/click.wav',
    coin: 'assets/sfx/coin.mp3',
    win: 'assets/sfx/win.mp3',
    powerup: 'assets/sfx/powerup.mp3'
};

class SoundEffects {
    constructor() {
        this.ctx = null;
        this.muted = localStorage.getItem('dacha_muted') === 'true';
        this.musicMuted = localStorage.getItem('dacha_music_muted') === 'true';
        const savedMaster = parseFloat(localStorage.getItem('dacha_sfx_vol'));
        const savedMusicVol = parseFloat(localStorage.getItem('dacha_music_vol'));
        this.masterVolume = Number.isFinite(savedMaster) ? Math.min(1, Math.max(0, savedMaster)) : 0.75;
        this.musicVolume = Number.isFinite(savedMusicVol) ? Math.min(1, Math.max(0, savedMusicVol)) : 0.56;
        this.lastThumpTime = 0;
        this.lastSoundTime = {};
        this.musicPlaying = false;
        this.musicInterval = null;
        this.musicMode = 'menu';
        this._adPaused = false;
        this._bgmElements = {};
        this._activeAudioEl = null;
        this._bgmFailed = {};
        this.sfxBuffers = {};
        this._sfxLoading = false;
    }

    setMusicMode(mode) {
        const valid = ['menu', 'campaign', 'classic', 'blitz'].indexOf(mode) !== -1 ? mode : 'menu';
        if (this.musicMode === valid && this.musicPlaying) return;
        this.musicMode = valid;
        if (this.musicPlaying && !this.musicMuted && !this._adPaused) {
            this.stopAmbientMusic();
            this.startAmbientMusic(this.musicMode);
        }
    }

    setSfxVolume(val) {
        this.masterVolume = Math.min(1, Math.max(0, Number(val) || 0));
        try { localStorage.setItem('dacha_sfx_vol', String(this.masterVolume)); } catch (_) {}
    }

    setMusicVolume(val) {
        this.musicVolume = Math.min(1, Math.max(0, Number(val) || 0));
        try { localStorage.setItem('dacha_music_vol', String(this.musicVolume)); } catch (_) {}
        if (this._activeAudioEl) {
            try { this._activeAudioEl.volume = Math.min(1, Math.max(0, this.musicVolume * 0.45)); } catch (_) {}
        }
        if (this.musicMasterGain && this.ctx) {
            try {
                this.musicMasterGain.gain.setTargetAtTime(this.musicVolume * 0.75, this.ctx.currentTime, 0.04);
            } catch (_) {}
        }
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended' && !this._adPaused) {
            this.ctx.resume().catch(() => {});
        }
        if (this.ctx && !this._sfxLoading) {
            this._sfxLoading = true;
            this._preloadRealSfx();
        }
    }

    _preloadRealSfx() {
        if (!this.ctx || typeof window.fetch !== 'function') return;
        Object.keys(SFX_URLS).forEach((key) => {
            window.fetch(SFX_URLS[key])
                .then((res) => (res.ok ? res.arrayBuffer() : null))
                .then((arr) => {
                    if (!arr || !this.ctx) return null;
                    return new Promise((resolve) => {
                        this.ctx.decodeAudioData(arr, (buf) => resolve(buf), () => resolve(null));
                    });
                })
                .then((buf) => {
                    if (buf) this.sfxBuffers[key] = buf;
                })
                .catch(() => {});
        });
    }

    _playBuffer(key, volumeMul = 0.75, playbackRate = 1.0) {
        if (!this.ctx || this.muted || this._adPaused) return false;
        const buf = this.sfxBuffers[key];
        if (!buf) return false;
        try {
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.playbackRate.value = playbackRate;
            const g = this.ctx.createGain();
            g.gain.value = Math.min(1, Math.max(0, this.masterVolume * volumeMul));
            src.connect(g);
            g.connect(this.ctx.destination);
            src.start(0);
            return true;
        } catch (_) {
            return false;
        }
    }

    pauseForAd() {
        this._adPaused = true;
        if (this._activeAudioEl) {
            try { this._activeAudioEl.pause(); } catch (_) {}
        }
        if (this.ctx && this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
            this.ctx.suspend().catch(() => {});
        }
    }

    resumeAfterAd() {
        this._adPaused = false;
        if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
            this.ctx.resume().catch(() => {});
        }
        if (this.musicPlaying && !this.musicMuted && this._activeAudioEl) {
            try {
                this._activeAudioEl.volume = Math.min(1, Math.max(0, this.musicVolume * 0.45));
                const p = this._activeAudioEl.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch (_) {}
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem('dacha_muted', this.muted);
        if (!this.muted) {
            this.playClick();
        }
        return this.muted;
    }

    toggleMusic() {
        this.musicMuted = !this.musicMuted;
        localStorage.setItem('dacha_music_muted', this.musicMuted);
        if (this.musicMuted) {
            this.stopAmbientMusic();
        } else {
            this.startAmbientMusic();
        }
        return this.musicMuted;
    }

    isMuted() {
        return this.muted;
    }

    isMusicMuted() {
        return this.musicMuted;
    }

    stopAmbientMusic() {
        this.musicPlaying = false;
        if (this._activeAudioEl) {
            try {
                this._activeAudioEl.pause();
            } catch (_) {}
            this._activeAudioEl = null;
        }
        if (this.musicInterval) {
            clearInterval(this.musicInterval);
            this.musicInterval = null;
        }
        if (this.musicMasterGain && this.ctx) {
            const cleanup = this.musicCleanup;
            try {
                const now = this.ctx.currentTime;
                this.musicMasterGain.gain.cancelScheduledValues(now);
                this.musicMasterGain.gain.setValueAtTime(Math.max(0.0001, this.musicMasterGain.gain.value || 0.001), now);
                this.musicMasterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
            } catch (_) {}
            if (cleanup) setTimeout(cleanup, 220);
            this.musicCleanup = null;
            this.musicMasterGain = null;
            this.musicBus = null;
        }
    }

    _getBgmElement(mode) {
        if (this._bgmElements[mode]) return this._bgmElements[mode];
        const url = BGM_TRACK_URLS[mode] || BGM_TRACK_URLS.menu;
        const el = new Audio(url);
        el.loop = true;
        el.preload = 'none';
        el.addEventListener('error', () => {
            this._bgmFailed[mode] = true;
            if (this._activeAudioEl === el && this.musicPlaying && !this.musicMuted && !this._adPaused) {
                this._activeAudioEl = null;
                this.musicPlaying = false;
                this._startSynthFallback(mode);
            }
        });
        this._bgmElements[mode] = el;
        return el;
    }

    /**
     * МУЗЫКАЛЬНЫЙ ОРКЕСТР v9.0 — 4 живых CC0 MP3-трека под каждый режим:
     * - 'menu': тёплая акустика (bgm_menu.mp3)
     * - 'campaign': весёлый фолк-марш (bgm_campaign.mp3)
     * - 'classic': уютная калимба (bgm_classic.mp3)
     * - 'blitz': бодрая ритмичная тема (bgm_blitz.mp3)
     */
    startAmbientMusic(mode) {
        if (mode && ['menu', 'campaign', 'classic', 'blitz'].indexOf(mode) !== -1) {
            this.musicMode = mode;
        }
        if (this.musicPlaying || this.musicMuted || this._adPaused) return;
        this.init();
        const activeMode = this.musicMode || 'menu';

        if (!this._bgmFailed[activeMode]) {
            const audioEl = this._getBgmElement(activeMode);
            this._activeAudioEl = audioEl;
            this.musicPlaying = true;
            try {
                audioEl.volume = Math.min(1, Math.max(0, this.musicVolume * 0.45));
                const playPromise = audioEl.play();
                if (playPromise && typeof playPromise.catch === 'function') {
                    playPromise.catch((err) => {
                        if (err && err.name === 'NotAllowedError') {
                            this.musicPlaying = false;
                            this._activeAudioEl = null;
                            return;
                        }
                        this._bgmFailed[activeMode] = true;
                        this._activeAudioEl = null;
                        this.musicPlaying = false;
                        this._startSynthFallback(activeMode);
                    });
                }
                return;
            } catch (_) {
                this._bgmFailed[activeMode] = true;
                this._activeAudioEl = null;
                this.musicPlaying = false;
            }
        }

        this._startSynthFallback(activeMode);
    }

    _startSynthFallback(activeMode) {
        if (!this.ctx || this.musicPlaying || this.musicMuted || this._adPaused) return;
        this.musicPlaying = true;
        const m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);

        const master = this.ctx.createGain();
        master.gain.setValueAtTime(this.musicVolume * 0.75, this.ctx.currentTime);
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3;

        const dry = this.ctx.createGain();
        dry.gain.value = 0.86;

        const delay = this.ctx.createDelay(1.0);
        delay.delayTime.value = activeMode === 'blitz' ? 0.16 : 0.24;
        const feedback = this.ctx.createGain();
        feedback.gain.value = activeMode === 'classic' ? 0.28 : 0.20;
        const wetFilter = this.ctx.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.value = activeMode === 'blitz' ? 2100 : 1600;
        const wetGain = this.ctx.createGain();
        wetGain.gain.value = 0.24;

        const bus = this.ctx.createBiquadFilter();
        bus.type = 'lowpass';
        bus.frequency.value = activeMode === 'blitz' ? 3200 : 2550;

        bus.connect(dry);
        dry.connect(comp);
        bus.connect(delay);
        delay.connect(wetFilter);
        wetFilter.connect(feedback);
        feedback.connect(delay);
        wetFilter.connect(wetGain);
        wetGain.connect(comp);
        comp.connect(master);
        master.connect(this.ctx.destination);

        this.musicMasterGain = master;
        this.musicBus = bus;
        this.musicCleanup = () => {
            try {
                bus.disconnect();
                delay.disconnect();
                feedback.disconnect();
                comp.disconnect();
                master.disconnect();
            } catch (_) {}
        };

        const TRACKS = {
            menu: {
                stepMs: 245,
                bars: [
                    { bass: 43, chord: [55, 59, 62, 67], mel: [79, 0, 76, 74, 0, 71, 74, 0], pad: true },
                    { bass: 40, chord: [52, 55, 59, 64], mel: [76, 0, 74, 71, 0, 67, 71, 0], pad: true },
                    { bass: 36, chord: [55, 60, 64, 67], mel: [72, 0, 74, 76, 0, 79, 76, 0], pad: false },
                    { bass: 38, chord: [57, 62, 66, 69], mel: [74, 0, 71, 0, 69, 0, 0, 0], pad: true }
                ]
            },
            campaign: {
                stepMs: 210,
                bars: [
                    { bass: 38, chord: [57, 62, 66, 69], mel: [74, 76, 78, 0, 81, 0, 78, 74], pad: false },
                    { bass: 37, chord: [57, 61, 64, 69], mel: [76, 0, 73, 69, 0, 73, 76, 0], pad: false },
                    { bass: 35, chord: [59, 62, 66, 69], mel: [74, 0, 71, 69, 71, 74, 0, 78], pad: true },
                    { bass: 43, chord: [55, 59, 62, 67], mel: [79, 0, 78, 74, 0, 71, 74, 0], pad: true },
                    { bass: 43, chord: [59, 62, 66, 67], mel: [83, 0, 81, 79, 0, 78, 74, 0], pad: true },
                    { bass: 45, chord: [57, 61, 64, 67], mel: [81, 0, 79, 76, 0, 73, 76, 0], pad: true },
                    { bass: 42, chord: [57, 61, 64, 66], mel: [78, 81, 83, 0, 86, 0, 83, 81], pad: true },
                    { bass: 45, chord: [57, 62, 64, 67], mel: [76, 0, 73, 0, 69, 0, 73, 0], pad: false }
                ]
            },
            classic: {
                stepMs: 285,
                bars: [
                    { bass: 48, chord: [60, 64, 67, 72], mel: [76, 0, 0, 79, 0, 76, 0, 72], pad: true },
                    { bass: 45, chord: [57, 60, 64, 69], mel: [72, 0, 74, 0, 76, 0, 0, 0], pad: true },
                    { bass: 41, chord: [53, 57, 60, 65], mel: [77, 0, 76, 0, 74, 0, 72, 0], pad: true },
                    { bass: 43, chord: [55, 59, 62, 67], mel: [74, 0, 0, 71, 0, 67, 0, 0], pad: true }
                ]
            },
            blitz: {
                stepMs: 140,
                bars: [
                    { bass: 40, chord: [52, 55, 59, 64], mel: [76, 79, 83, 79, 83, 84, 83, 79], pad: true },
                    { bass: 43, chord: [55, 59, 62, 67], mel: [79, 83, 86, 83, 86, 84, 83, 79], pad: false },
                    { bass: 38, chord: [50, 54, 57, 62], mel: [78, 81, 86, 81, 78, 81, 83, 78], pad: true },
                    { bass: 35, chord: [47, 51, 54, 59], mel: [76, 78, 79, 83, 79, 78, 76, 0], pad: true }
                ]
            }
        };

        const trackCfg = TRACKS[activeMode] || TRACKS.campaign;
        const bars = trackCfg.bars;
        const stepSec = trackCfg.stepMs / 1000;

        const playMandolin = (midi, now, vol, dur = 0.35) => {
            const osc = this.ctx.createOscillator();
            const filt = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            osc.type = activeMode === 'classic' ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(m2f(midi), now);
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(activeMode === 'blitz' ? 3000 : 2300, now);
            filt.frequency.exponentialRampToValueAtTime(780, now + dur);

            g.gain.setValueAtTime(0.0005, now);
            g.gain.linearRampToValueAtTime(vol, now + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

            osc.connect(filt);
            filt.connect(g);
            g.connect(bus);
            osc.start(now);
            osc.stop(now + dur + 0.04);
        };

        const playAccordion = (notes, now, dur, peakVol) => {
            notes.forEach((m) => {
                [-3, 3].forEach((detune) => {
                    const osc = this.ctx.createOscillator();
                    const filt = this.ctx.createBiquadFilter();
                    const g = this.ctx.createGain();
                    osc.type = activeMode === 'classic' ? 'triangle' : 'sawtooth';
                    osc.frequency.setValueAtTime(m2f(m), now);
                    osc.detune.setValueAtTime(detune, now);
                    filt.type = 'lowpass';
                    filt.frequency.value = activeMode === 'classic' ? 520 : 680;

                    g.gain.setValueAtTime(0.0005, now);
                    g.gain.linearRampToValueAtTime(peakVol, now + 0.14);
                    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

                    osc.connect(filt);
                    filt.connect(g);
                    g.connect(bus);
                    osc.start(now);
                    osc.stop(now + dur + 0.05);
                });
            });
        };

        const playCountryFlute = (midi, now, dur, vol) => {
            const osc = this.ctx.createOscillator();
            const vib = this.ctx.createOscillator();
            const vibG = this.ctx.createGain();
            const g = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(m2f(midi), now);
            vib.type = 'sine';
            vib.frequency.setValueAtTime(5.6, now);
            vibG.gain.setValueAtTime(0, now);
            vibG.gain.linearRampToValueAtTime(7, now + 0.12);

            g.gain.setValueAtTime(0.0005, now);
            g.gain.linearRampToValueAtTime(vol, now + 0.03);
            g.gain.setValueAtTime(vol * 0.85, now + dur * 0.65);
            g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

            vib.connect(vibG);
            vibG.connect(osc.detune);
            osc.connect(g);
            g.connect(bus);
            osc.start(now);
            vib.start(now);
            osc.stop(now + dur + 0.04);
            vib.stop(now + dur + 0.04);
        };

        const playBounceBass = (midi, now, dur, vol) => {
            const osc = this.ctx.createOscillator();
            const filt = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(m2f(midi), now);
            filt.type = 'lowpass';
            filt.frequency.value = activeMode === 'blitz' ? 520 : 360;

            g.gain.setValueAtTime(0.0005, now);
            g.gain.linearRampToValueAtTime(vol, now + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

            osc.connect(filt);
            filt.connect(g);
            g.connect(bus);
            osc.start(now);
            osc.stop(now + dur + 0.04);
        };

        let step = 0;
        this.musicInterval = setInterval(() => {
            if (this.musicMuted || !this.musicPlaying || document.hidden || this._adPaused) return;
            if (!this.ctx || this.ctx.state === 'suspended' || !this.musicBus) return;

            const now = this.ctx.currentTime;
            const barIdx = Math.floor(step / 8) % bars.length;
            const beatStep = step % 8;
            const bar = bars[barIdx];

            if (activeMode === 'blitz') {
                // Энергичный бас на каждую вторую восьмую + плотная мандолина + динамичная мелодия
                if (beatStep % 2 === 0) {
                    playBounceBass(beatStep === 0 || beatStep === 4 ? bar.bass : bar.bass + 7, now, 0.25, 0.14);
                }
                const pick = bar.chord[beatStep % bar.chord.length];
                playMandolin(pick, now, 0.055, 0.22);
                const melMidi = bar.mel[beatStep];
                if (melMidi > 0) {
                    playCountryFlute(melMidi, now, stepSec * 0.9, 0.085);
                }
            } else if (activeMode === 'classic') {
                // Мягкий спокойный дзен-перебор и протяжная свирель
                if (beatStep === 0) {
                    playBounceBass(bar.bass, now, 1.1, 0.06);
                    playAccordion(bar.chord.slice(0, 3), now, stepSec * 7.5, 0.012);
                }
                if (beatStep % 2 === 0) {
                    playMandolin(bar.chord[(beatStep / 2) % bar.chord.length], now, 0.034, 0.55);
                }
                const melMidi = bar.mel[beatStep];
                if (melMidi > 0) {
                    playCountryFlute(melMidi, now, stepSec * 1.9, 0.058);
                }
            } else {
                // Меню (уютное) или Кампания (фолк-праздник)
                if (beatStep === 0 || beatStep === 4) {
                    const bVol = activeMode === 'menu' ? 0.075 : 0.115;
                    playBounceBass(beatStep === 0 ? bar.bass : bar.bass + 7, now, 0.55, bVol);
                }
                if (beatStep % 2 === 1) {
                    playMandolin(bar.chord[beatStep % bar.chord.length], now, activeMode === 'menu' ? 0.038 : 0.052, 0.36);
                } else {
                    playMandolin(bar.chord[beatStep === 0 ? 0 : 1], now, 0.032, 0.42);
                }
                if (beatStep === 0 && bar.pad) {
                    playAccordion(bar.chord.slice(0, 3), now, 1.65, 0.014);
                }
                const melMidi = bar.mel[beatStep];
                if (melMidi > 0) {
                    const isNextRest = (bar.mel[(beatStep + 1) % 8] === 0);
                    const melDur = isNextRest ? stepSec * 1.85 : stepSec * 0.92;
                    playCountryFlute(melMidi, now, melDur, activeMode === 'menu' ? 0.058 : 0.078);
                }
            }

            step++;
        }, trackCfg.stepMs);
    }

    /**
     * 1. THE ASMR VACUUM CORK POP (Сочный вакуумный чпок крышки при слиянии)
     * Рецепт: шум вакуумного щелчка (полоса 1800Hz -> 320Hz, Q=5.0) +
     * басовый резонанс банки (120-150Hz) + пентатонический тон калимбы с обертоном 2.76x.
     */
    playMerge(tier = 0) {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const noteFreq = PENTATONIC_SCALE[Math.min(tier, PENTATONIC_SCALE.length - 1)];

        // --- Шаг А: Резкий вакуумный щелчок (Noise Burst через Biquad Bandpass) ---
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.045); // 45ms
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(1800, now);
        noiseFilter.frequency.exponentialRampToValueAtTime(320, now + 0.04);
        noiseFilter.Q.value = 5.0;

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.65 * this.masterVolume, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        noise.start(now);

        // --- Шаг Б: Полостной резонанс банки (Helmholtz Low Resonance) ---
        const cavityOsc = this.ctx.createOscillator();
        const cavityGain = this.ctx.createGain();
        cavityOsc.type = 'sine';
        // Басовый резонанс стеклянного сосуда (130-150 Гц)
        cavityOsc.frequency.setValueAtTime(145, now);
        cavityOsc.frequency.exponentialRampToValueAtTime(95, now + 0.07);

        cavityGain.gain.setValueAtTime(0.55 * this.masterVolume, now);
        cavityGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        cavityOsc.connect(cavityGain);
        cavityGain.connect(this.ctx.destination);
        cavityOsc.start(now);
        cavityOsc.stop(now + 0.09);

        // --- Шаг В: Теплый тон калимбы/маримбы (Пентатоника + обертон 2.76x) ---
        this.playKalimba(now + 0.015, noteFreq, tier);

        // Для старших уровней (банка и джекпот) добавляем реальный искристый звон CC0 + хрусталь
        if (tier >= 4) {
            this._playBuffer('powerup', 0.34, 0.95 + tier * 0.06);
        }
        if (tier >= 6) {
            this.playGlassChime(now + 0.05);
        }
    }

    /**
     * 2. KALIMBA / MARIMBA NOTE
     * Теплый деревянный пластинчатый тембр с физическим обертоном 2.76x.
     */
    playKalimba(startTime, freq, tier) {
        // Основной фундаментальный тон
        const fundOsc = this.ctx.createOscillator();
        const fundGain = this.ctx.createGain();
        fundOsc.type = 'sine';
        fundOsc.frequency.setValueAtTime(freq, startTime);

        fundGain.gain.setValueAtTime(0.001, startTime);
        fundGain.gain.linearRampToValueAtTime(0.5 * this.masterVolume, startTime + 0.003); // 3ms атака
        fundGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);             // мягкое затухание

        fundOsc.connect(fundGain);
        fundGain.connect(this.ctx.destination);
        fundOsc.start(startTime);
        fundOsc.stop(startTime + 0.45);

        // Деревянный акустический обертон язычка калимбы (2.76x)
        const overOsc = this.ctx.createOscillator();
        const overGain = this.ctx.createGain();
        overOsc.type = 'sine';
        overOsc.frequency.setValueAtTime(freq * 2.76, startTime);

        overGain.gain.setValueAtTime(0.22 * this.masterVolume, startTime);
        overGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.08); // быстро угасает, давая щелчок

        overOsc.connect(overGain);
        overGain.connect(this.ctx.destination);
        overOsc.start(startTime);
        overOsc.stop(startTime + 0.09);
    }

    /**
     * 3. THE SOFT WOODY THUMP (Мягкий глухой стук падения плодов)
     * Деревянный удар с троттлингом (не чаще 1 раза в 60мс) и динамической силой от скорости.
     */
    playDrop(speed = 1.0) {
        if (this.muted || this._adPaused) return;
        const nowMs = performance.now();
        if (nowMs - this.lastThumpTime < 60) return;
        this.lastThumpTime = nowMs;

        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const strength = Math.min(Math.max(speed / 4.5, 0.2), 1.0);

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        // Мягкий треугольный тембр с фильтрацией высоких частот
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(130 * strength, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.065);

        gain.gain.setValueAtTime(0.35 * strength * this.masterVolume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.085);
    }

    /**
     * 4. GLASS / CRYSTAL CHIME (Хрустальный перезвон банок)
     * Созвучие чистых квинт со стеклянным мерцанием для банок и джекпота.
     */
    playGlassChime(startTime = null) {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;

        const now = startTime !== null ? startTime : this.ctx.currentTime;
        const tones = [2093.00, 3135.96]; // До7 и Соль7 (чистая квинта)

        tones.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);

            gain.gain.setValueAtTime(0.001, now + idx * 0.02);
            gain.gain.linearRampToValueAtTime(0.28 * this.masterVolume, now + idx * 0.02 + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + idx * 0.02);
            osc.stop(now + 0.7);
        });
    }

    // Торжественный звон при закатке полной банки варенья (Тир 6)
    playJarSuccess() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        if (this._playBuffer('powerup', 0.72, 1.05)) return;

        const now = this.ctx.currentTime;
        // Каскад нот калимбы с хрусталем
        const notes = [659.25, 783.99, 987.77, 1318.51];
        notes.forEach((freq, i) => {
            this.playKalimba(now + i * 0.08, freq, 6);
        });
        this.playGlassChime(now + 0.15);
    }

    // ДЖЕКПОТ! Праздничная победная трель (Тир 7)
    playJackpot() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        this._playBuffer('win', 0.85, 1.08);

        const now = this.ctx.currentTime;
        const fanfare = [
            { f: 523.25, t: 0.00 },
            { f: 659.25, t: 0.10 },
            { f: 783.99, t: 0.20 },
            { f: 1046.50, t: 0.32 },
            { f: 880.00, t: 0.44 },
            { f: 1318.51, t: 0.58 }
        ];

        fanfare.forEach(item => {
            this.playKalimba(now + item.t, item.f, 7);
        });
        this.playGlassChime(now + 0.25);
        this.playGlassChime(now + 0.45);
    }

    // Деликатный глухой стук при опасности (тиканье счетов)
    playDangerTick() {
        if (this.muted || this._adPaused) return;
        const now = performance.now();
        if (this.lastSoundTime['danger'] && (now - this.lastSoundTime['danger'] < 380)) return;
        this.lastSoundTime['danger'] = now;

        this.init();
        if (!this.ctx) return;

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, t);
        osc.frequency.exponentialRampToValueAtTime(140, t + 0.05);

        gain.gain.setValueAtTime(0.18 * this.masterVolume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.07);
    }

    // Клик по деревянной кнопке UI
    playClick() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        if (this._playBuffer('click', 0.65, 1.0)) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.04);

        gain.gain.setValueAtTime(0.25 * this.masterVolume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.06);
    }

    // Завершение игры
    playGameOver() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [440, 392, 349, 293];
        notes.forEach((freq, idx) => {
            this.playKalimba(now + idx * 0.16, freq, 2);
        });
    }

    /**
     * 5. ПОВАРЁШКА (Мягкое деревянное зачерпывание + воздушный хлопок)
     */
    playScoop() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;

        // Воздушный шуршащий вдох поварёшки (Filtered Noise)
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.09);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.42));
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(920, now);
        filter.frequency.exponentialRampToValueAtTime(340, now + 0.085);
        filter.Q.value = 3.2;

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.38 * this.masterVolume, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.ctx.destination);
        noise.start(now);

        // Тёплый деревянный щелчок ручки + нота калимбы вверх
        const woodOsc = this.ctx.createOscillator();
        const woodGain = this.ctx.createGain();
        woodOsc.type = 'triangle';
        woodOsc.frequency.setValueAtTime(195, now);
        woodOsc.frequency.exponentialRampToValueAtTime(92, now + 0.07);
        woodGain.gain.setValueAtTime(0.34 * this.masterVolume, now);
        woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        woodOsc.connect(woodGain);
        woodGain.connect(this.ctx.destination);
        woodOsc.start(now);
        woodOsc.stop(now + 0.09);

        this.playKalimba(now + 0.025, 783.99, 3);
    }

    /**
     * 6. ПОТРЯСТИ БАНКУ (Перекат плодов в стекле: каскад глухих стуков + лёгкий звон стекла)
     */
    playJarShake() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const thumps = [
            { t: 0.00, fStart: 150, fEnd: 55, vol: 0.36 },
            { t: 0.065, fStart: 125, fEnd: 46, vol: 0.30 },
            { t: 0.135, fStart: 165, fEnd: 58, vol: 0.34 },
            { t: 0.21, fStart: 135, fEnd: 48, vol: 0.24 }
        ];

        thumps.forEach(item => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            const t0 = now + item.t;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(item.fStart, t0);
            osc.frequency.exponentialRampToValueAtTime(item.fEnd, t0 + 0.065);
            g.gain.setValueAtTime(item.vol * this.masterVolume, t0);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.075);
            osc.connect(g);
            g.connect(this.ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.085);
        });

        // Короткое стеклянное позвякивание крышки
        this.playGlassChime(now + 0.08);
    }

    playPurchase() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        if (this._playBuffer('coin', 0.72, 1.0)) return;
        const now = this.ctx.currentTime;
        this.playKalimba(now, 880, 4);
        this.playKalimba(now + 0.07, 1174.66, 5);
    }

    playJoker() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        this._playBuffer('powerup', 0.8, 1.15);
        const now = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.50, 1567.98].forEach((f, i) => {
            this.playKalimba(now + i * 0.055, f, 6);
        });
        this.playGlassChime(now + 0.14);
    }

    playIceBreak() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        this.playGlassChime(now);
        this.playKalimba(now + 0.04, 1318.51, 5);
    }

    playLevelWin() {
        if (this.muted || this._adPaused) return;
        this.init();
        if (!this.ctx) return;
        if (this._playBuffer('win', 0.85, 1.0)) return;
        const now = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => {
            this.playKalimba(now + i * 0.09, f, 6);
        });
        this.playGlassChime(now + 0.28);
    }
}

window.soundEffects = new SoundEffects();
