/**
 * Дачный Погребок: Мастерская Закаток (v8.0)
 * Игровое ядро:
 * - 3 режима: Кампания («Заказы на зиму», 12 уровней), Свободный погребок, Горячая закрутка (блиц)
 * - Последовательное раскрытие механик, «Задания дня», «Доска почёта СНТ», анимация закрутки крышки
 * - Полная интеграция с VK Mini Apps (профиль, облачное хранилище, Истории, приглашения, реклама, удаление данных)
 */

(function () {
    'use strict';

    const WIDTH = 400;
    const HEIGHT = 660;
    const JAR_LEFT = 28;
    const JAR_RIGHT = 372;
    const JAR_BOTTOM = 628;
    const JAR_TOP = 135;
    const DANGER_Y = 175;
    const DROP_Y = 82;
    const DANGER_MAX_TIME = 3.0;
    const FIXED_PHYSICS_STEP = 1 / 120;

    const STORAGE_KEYS = {
        highScore: 'dacha_high_score',
        blitzHighScore: 'dacha_blitz_high_v8',
        coins: 'dacha_coins_v7',
        xp: 'dacha_xp_v7',
        jarsCount: 'dacha_jars_count',
        completedLevels: 'dacha_completed_levels_v7',
        unlockedTiers: 'dacha_unlocked_tiers_v7',
        claimedAchievements: 'dacha_claimed_ach_v7',
        ownedThemes: 'dacha_owned_themes_v7',
        activeTheme: 'dacha_active_theme_v7',
        upgrades: 'dacha_upgrades_v7',
        scoopCharges: 'dacha_scoop_v7',
        shakeCharges: 'dacha_shake_v7',
        jokerCharges: 'dacha_joker_v7',
        tutorialDone: 'dacha_tutorial_v7',
        sugarHintSeen: 'dacha_sugar_hint_v8',
        unlockedBoosters: 'dacha_unlocked_boosters_v8',
        dailyState: 'dacha_daily_v8',
        totalMerges: 'dacha_total_merges_v7',
        bestCombo: 'dacha_best_combo_v7',
        pumpkinsCrafted: 'dacha_pumpkins_v7',
        pickleJarsCrafted: 'dacha_pickles_v7',
        goldenJarsCrafted: 'dacha_golden_v7'
    };

    const CLOUD_KEYS = [
        'high_score', 'blitz_high_score', 'coins', 'xp', 'jars_count', 'completed_levels',
        'unlocked_tiers', 'claimed_achievements', 'owned_themes', 'active_theme', 'upgrades',
        'scoop_charges', 'shake_charges', 'joker_charges', 'tutorial_done', 'sugar_hint_seen',
        'unlocked_boosters', 'daily_state',
        'total_merges', 'best_combo', 'pumpkins_crafted', 'pickle_jars_crafted', 'golden_jars_crafted'
    ];

    class FruitJuice {
        constructor() {
            this.scaleX = 1.0;
            this.scaleY = 1.0;
            this.squashVelocity = 0;
            this.spawnScale = 0.35;
            this.spawnVel = 0;
        }

        triggerSquash(intensity = 0.22) {
            const clamped = Math.min(Math.max(intensity, 0.08), 0.36);
            this.scaleY = Math.max(0.64, 1.0 - clamped);
            this.scaleX = 1.0 / this.scaleY;
            this.squashVelocity = -clamped * 12;
        }

        update(dt = 1 / 60) {
            const k = 220;
            const d = 16;
            const forceY = -k * (this.scaleY - 1.0) - d * this.squashVelocity;
            this.squashVelocity += forceY * dt;
            this.scaleY += this.squashVelocity * dt;
            this.scaleX = 1.0 / Math.max(0.3, this.scaleY);

            if (Math.abs(this.scaleY - 1.0) < 0.005 && Math.abs(this.squashVelocity) < 0.01) {
                this.scaleX = 1.0;
                this.scaleY = 1.0;
                this.squashVelocity = 0;
            }

            if (this.spawnScale < 1.0 || Math.abs(this.spawnVel) > 0.01) {
                const fSpawn = -260 * (this.spawnScale - 1.0) - 18 * this.spawnVel;
                this.spawnVel += fSpawn * dt;
                this.spawnScale += this.spawnVel * dt;
                if (Math.abs(this.spawnScale - 1.0) < 0.005 && Math.abs(this.spawnVel) < 0.01) {
                    this.spawnScale = 1.0;
                    this.spawnVel = 0;
                }
            }
        }
    }

    class ScreenShake {
        constructor() {
            this.trauma = 0;
            this.maxOffset = 11;
            this.maxAngle = 0.032;
        }

        addTrauma(amount) {
            this.trauma = Math.min(1.0, this.trauma + amount);
        }

        update(dt = 1 / 60) {
            if (this.trauma > 0) {
                this.trauma = Math.max(0, this.trauma - 1.9 * dt);
            }
        }

        apply(ctx) {
            if (this.trauma <= 0.001) return;
            const shake = this.trauma * this.trauma;
            const offsetX = (Math.random() * 2 - 1) * this.maxOffset * shake;
            const offsetY = (Math.random() * 2 - 1) * this.maxOffset * shake;
            const angle = (Math.random() * 2 - 1) * this.maxAngle * shake;
            ctx.translate(WIDTH / 2, HEIGHT / 2);
            ctx.translate(offsetX, offsetY);
            ctx.rotate(angle);
            ctx.translate(-WIDTH / 2, -HEIGHT / 2);
        }
    }

    class ParticleSystem {
        constructor() {
            this.particles = [];
            this.rings = [];
        }

        spawnMergeBurst(x, y, color = '#ffd700', count = 20, maxSpeed = 5.2, ringMaxR = 44) {
            this.rings.push({
                x, y,
                r: Math.max(8, ringMaxR * 0.22),
                maxR: ringMaxR,
                alpha: 0.85,
                color
            });

            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 1.6 + Math.random() * maxSpeed;
                const isDrop = Math.random() > 0.45;
                this.particles.push({
                    x, y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 1.8,
                    radius: isDrop ? 3 + Math.random() * 3.2 : 2 + Math.random() * 2.4,
                    color: isDrop ? color : '#fff9c4',
                    alpha: 1.0,
                    decay: 0.022 + Math.random() * 0.024,
                    isStar: !isDrop
                });
            }
        }

        updateAndDraw(ctx, dt = 1 / 60) {
            for (let i = this.rings.length - 1; i >= 0; i--) {
                const ring = this.rings[i];
                ring.r += (ring.maxR - ring.r) * Math.min(1, 14 * dt);
                ring.alpha -= 2.6 * dt;
                if (ring.alpha <= 0.02) {
                    this.rings.splice(i, 1);
                    continue;
                }
                ctx.save();
                ctx.globalAlpha = Math.max(0, ring.alpha);
                ctx.strokeStyle = ring.color;
                ctx.lineWidth = Math.max(1.5, 5 * ring.alpha);
                ctx.beginPath();
                ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.16;
                p.vx *= 0.96;
                p.alpha -= p.decay;
                if (p.alpha <= 0) {
                    this.particles.splice(i, 1);
                    continue;
                }
                ctx.save();
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.fillStyle = p.color;
                if (p.isStar) {
                    ctx.translate(p.x, p.y);
                    const s = p.radius * 1.45;
                    ctx.beginPath();
                    ctx.moveTo(0, -s);
                    ctx.quadraticCurveTo(0, 0, s, 0);
                    ctx.quadraticCurveTo(0, 0, 0, s);
                    ctx.quadraticCurveTo(0, 0, -s, 0);
                    ctx.quadraticCurveTo(0, 0, 0, -s);
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        }
    }

    class ScorePopupManager {
        constructor() {
            this.popups = [];
        }

        add(x, y, text, color = '#ffd54f', fontSize = 22) {
            this.popups.push({
                x, y, text, color, fontSize,
                vy: -3.0,
                scale: 1.5,
                alpha: 1.0,
                life: 0
            });
        }

        updateAndDraw(ctx) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let i = this.popups.length - 1; i >= 0; i--) {
                const p = this.popups[i];
                p.y += p.vy;
                p.vy *= 0.93;
                p.scale = Math.max(1.0, p.scale - 0.055);
                p.life += 0.024;
                p.alpha = Math.max(0, 1.0 - p.life);
                if (p.alpha <= 0) {
                    this.popups.splice(i, 1);
                    continue;
                }
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.scale(p.scale, p.scale);
                ctx.globalAlpha = p.alpha;
                ctx.font = `800 ${p.fontSize}px "Trebuchet MS", "Segoe UI", sans-serif`;
                ctx.lineWidth = 4;
                ctx.strokeStyle = '#2d1810';
                ctx.strokeText(p.text, 0, 0);
                ctx.fillStyle = p.color;
                ctx.fillText(p.text, 0, 0);
                ctx.restore();
            }
            ctx.restore();
        }
    }

    // ==================== СОСТОЯНИЕ ИГРЫ И ПРОГРЕССИЯ ====================
    let engine, world, canvas, ctx;
    let fruits = [];
    const screenShake = new ScreenShake();
    const particleSys = new ParticleSystem();
    const scorePopups = new ScorePopupManager();
    let bridge = null;

    // Долгосрочный прогресс игрока
    const profile = {
        highScore: 0,
        blitzHighScore: 0,
        coins: 60,
        xp: 0,
        totalJars: 0,
        completedLevels: {},
        unlockedTiers: [0, 1, 2, 3],
        claimedAchievements: [],
        ownedThemes: ['oak'],
        activeTheme: 'oak',
        upgrades: { coin_bonus: 0, start_scoop: 0, start_joker: 0 },
        scoopCharges: 2,
        shakeCharges: 2,
        jokerCharges: 1,
        tutorialDone: false,
        sugarHintSeen: false,
        unlockedBoosters: { scoop: true, shake: false, joker: false },
        dailyState: null,
        totalMerges: 0,
        bestCombo: 0,
        pumpkinsCrafted: 0,
        pickleJarsCrafted: 0,
        goldenJarsCrafted: 0
    };

    // Состояние текущей партии
    let activeScreen = 'loader'; // 'loader' | 'menu' | 'game'
    let gameMode = 'classic';    // 'campaign' | 'classic' | 'blitz'
    let selectedMenuMode = 'campaign';
    let showcaseLoopStarted = false;
    let showcaseBounce = 0;
    let currentLevelObj = null;
    let levelGoalsState = [];
    let movesLeft = 0;
    let blitzTimeLeft = 120;
    let blitzStarted = false;
    const BLITZ_MAX_BONUS_TIME = 35;
    const MAX_FREE_JOKERS_PER_RUN = 3;
    const JOKER_HEAT_THRESHOLDS = [100, 160, 240];

    let blitzBonusTimeEarned = 0;
    let jokersEarnedInRun = 0;
    let lastDropX = null;
    let sameSpotDrops = 0;
    let lidSealAnim = null;

    let currentTier = 0;
    let nextTier = 1;
    let currentIsJoker = false;
    let aimX = WIDTH / 2;
    let canDrop = true;
    let isGameOver = false;
    let isPaused = false;
    let score = 0;
    let dropsInRun = 0;
    let comboInDrop = 0;
    let heatProgress = 0;
    let rescueUsedThisRun = false;
    let isScoopMode = false;
    let dangerTime = 0;
    let isDangerActive = false;
    let physicsAccumulator = 0;
    let isAiming = false;
    let loopStarted = false;

    const SVG_VIDEO_BADGE = '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>+1</span>';
    const SVG_MUSIC_ON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
    const SVG_MUSIC_OFF = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
    const SVG_SOUND_ON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    const SVG_SOUND_OFF = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

    function readJsonLocal(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function getTodayKey() {
        const d = new Date();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${d.getFullYear()}-${m}-${day}`;
    }

    function createEmptyDailyState(dateKey) {
        return {
            date: dateKey,
            stats: {
                merges: 0,
                combos: 0,
                apples: 0,
                zucchinis: 0,
                pumpkins: 0,
                jars: 0,
                dailyScore: 0,
                ordersWon: 0
            },
            claimed: [],
            chestClaimed: false
        };
    }

    function ensureDailyState() {
        const today = getTodayKey();
        if (!profile.dailyState || profile.dailyState.date !== today || !profile.dailyState.stats) {
            profile.dailyState = createEmptyDailyState(today);
            saveField(STORAGE_KEYS.dailyState, 'daily_state', profile.dailyState);
        }
        return profile.dailyState;
    }

    function reconcileBoosterUnlocks(notify) {
        if (!profile.unlockedBoosters || typeof profile.unlockedBoosters !== 'object') {
            profile.unlockedBoosters = { scoop: true, shake: false, joker: false };
        }
        profile.unlockedBoosters.scoop = true;
        let changed = false;

        if (!profile.unlockedBoosters.shake && (profile.completedLevels['1'] || profile.highScore >= 180 || profile.blitzHighScore >= 180 || profile.totalMerges >= 14)) {
            profile.unlockedBoosters.shake = true;
            changed = true;
            if (notify) {
                profile.shakeCharges += 1;
                saveField(STORAGE_KEYS.shakeCharges, 'shake_charges', profile.shakeCharges);
                if (bridge) bridge.showToast('Открыт инструмент: Встряска (+1 в подарок)!');
                if (activeScreen === 'game') scorePopups.add(WIDTH / 2, 165, 'ОТКРЫТА ВСТРЯСКА!', '#ffe082', 22);
            }
        }
        if (!profile.unlockedBoosters.joker && (profile.completedLevels['2'] || profile.highScore >= 400 || profile.blitzHighScore >= 400 || profile.totalMerges >= 30)) {
            profile.unlockedBoosters.joker = true;
            changed = true;
            if (notify) {
                profile.jokerCharges += 1;
                saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
                if (bridge) bridge.showToast('Открыт Перец-Джокер (+1 в подарок)!');
                if (activeScreen === 'game') scorePopups.add(WIDTH / 2, 195, 'ОТКРЫТ ДЖОКЕР!', '#ffeb3b', 22);
            }
        }
        if (changed) {
            saveField(STORAGE_KEYS.unlockedBoosters, 'unlocked_boosters', profile.unlockedBoosters);
            updateBoosterUI();
        }
    }

    function loadLocalProfile() {
        profile.highScore = parseInt(localStorage.getItem(STORAGE_KEYS.highScore) || '0', 10) || 0;
        profile.blitzHighScore = parseInt(localStorage.getItem(STORAGE_KEYS.blitzHighScore) || '0', 10) || 0;
        const c = localStorage.getItem(STORAGE_KEYS.coins);
        profile.coins = c !== null ? (parseInt(c, 10) || 0) : 60;
        profile.xp = parseInt(localStorage.getItem(STORAGE_KEYS.xp) || '0', 10) || 0;
        profile.totalJars = parseInt(localStorage.getItem(STORAGE_KEYS.jarsCount) || '0', 10) || 0;
        profile.completedLevels = readJsonLocal(STORAGE_KEYS.completedLevels, {});
        profile.unlockedTiers = readJsonLocal(STORAGE_KEYS.unlockedTiers, [0, 1, 2, 3]);
        profile.claimedAchievements = readJsonLocal(STORAGE_KEYS.claimedAchievements, []);
        profile.ownedThemes = readJsonLocal(STORAGE_KEYS.ownedThemes, ['oak']);
        profile.activeTheme = localStorage.getItem(STORAGE_KEYS.activeTheme) || 'oak';
        profile.upgrades = Object.assign({ coin_bonus: 0, start_scoop: 0, start_joker: 0 }, readJsonLocal(STORAGE_KEYS.upgrades, {}));

        const sc = localStorage.getItem(STORAGE_KEYS.scoopCharges);
        const sh = localStorage.getItem(STORAGE_KEYS.shakeCharges);
        const jk = localStorage.getItem(STORAGE_KEYS.jokerCharges);
        profile.scoopCharges = sc !== null ? Math.max(0, parseInt(sc, 10) || 0) : 2;
        profile.shakeCharges = sh !== null ? Math.max(0, parseInt(sh, 10) || 0) : 2;
        profile.jokerCharges = jk !== null ? Math.max(0, parseInt(jk, 10) || 0) : 1;
        profile.tutorialDone = localStorage.getItem(STORAGE_KEYS.tutorialDone) === 'true';
        profile.sugarHintSeen = localStorage.getItem(STORAGE_KEYS.sugarHintSeen) === 'true';
        profile.unlockedBoosters = Object.assign({ scoop: true, shake: false, joker: false }, readJsonLocal(STORAGE_KEYS.unlockedBoosters, {}));
        profile.dailyState = readJsonLocal(STORAGE_KEYS.dailyState, null);

        profile.totalMerges = parseInt(localStorage.getItem(STORAGE_KEYS.totalMerges) || '0', 10) || 0;
        profile.bestCombo = parseInt(localStorage.getItem(STORAGE_KEYS.bestCombo) || '0', 10) || 0;
        profile.pumpkinsCrafted = parseInt(localStorage.getItem(STORAGE_KEYS.pumpkinsCrafted) || '0', 10) || 0;
        profile.pickleJarsCrafted = parseInt(localStorage.getItem(STORAGE_KEYS.pickleJarsCrafted) || '0', 10) || 0;
        profile.goldenJarsCrafted = parseInt(localStorage.getItem(STORAGE_KEYS.goldenJarsCrafted) || '0', 10) || 0;

        ensureDailyState();
        reconcileBoosterUnlocks(false);
    }

    function saveField(localKey, cloudKey, value) {
        try {
            localStorage.setItem(localKey, typeof value === 'string' ? value : JSON.stringify(value));
        } catch (_) {}
        if (bridge && cloudKey) {
            bridge.saveCloudProgress(cloudKey, value);
        }
    }

    function applyThemeClass() {
        document.body.classList.remove('theme-oak', 'theme-birch', 'theme-night');
        document.body.classList.add('theme-' + (profile.activeTheme || 'oak'));
    }

    function getActiveThemeDef() {
        const list = window.DachaContent.CELLAR_THEMES;
        for (let i = 0; i < list.length; i++) {
            if (list[i].id === profile.activeTheme) return list[i];
        }
        return list[0];
    }

    // ==================== ИНИЦИАЛИЗАЦИЯ И ЗАГРУЗКА ====================
    async function init() {
        canvas = document.getElementById('gameCanvas');
        ctx = canvas.getContext('2d');

        setLoaderProgress(25, 'Загружаем 3D-плоды и банки...');
        loadLocalProfile();
        applyThemeClass();
        window.spriteRenderer.init();
        if (typeof window.spriteRenderer.preloadImages === 'function') {
            await window.spriteRenderer.preloadImages();
        }

        setLoaderProgress(55, 'Подключаем погребок...');
        bridge = window.SocialBridge
            ? new window.SocialBridge('dacha', { audio: window.soundEffects })
            : null;

        if (bridge) {
            bridge.hydrateCloudProgress(CLOUD_KEYS, (h) => {
                if (typeof h.high_score === 'number' && h.high_score > profile.highScore) profile.highScore = h.high_score;
                if (typeof h.blitz_high_score === 'number' && h.blitz_high_score > profile.blitzHighScore) profile.blitzHighScore = h.blitz_high_score;
                if (typeof h.coins === 'number' && h.coins > profile.coins) profile.coins = h.coins;
                if (typeof h.xp === 'number' && h.xp > profile.xp) profile.xp = h.xp;
                if (typeof h.jars_count === 'number' && h.jars_count > profile.totalJars) profile.totalJars = h.jars_count;
                if (h.completed_levels && typeof h.completed_levels === 'object') {
                    profile.completedLevels = Object.assign({}, profile.completedLevels, h.completed_levels);
                }
                if (Array.isArray(h.unlocked_tiers)) {
                    const merged = new Set(profile.unlockedTiers.concat(h.unlocked_tiers));
                    profile.unlockedTiers = Array.from(merged).sort((a, b) => a - b);
                }
                if (Array.isArray(h.claimed_achievements)) {
                    profile.claimedAchievements = Array.from(new Set(profile.claimedAchievements.concat(h.claimed_achievements)));
                }
                if (Array.isArray(h.owned_themes)) {
                    profile.ownedThemes = Array.from(new Set(profile.ownedThemes.concat(h.owned_themes)));
                }
                if (typeof h.active_theme === 'string') profile.activeTheme = h.active_theme;
                if (h.upgrades && typeof h.upgrades === 'object') {
                    Object.keys(h.upgrades).forEach((k) => {
                        profile.upgrades[k] = Math.max(profile.upgrades[k] || 0, h.upgrades[k] || 0);
                    });
                }
                if (h.unlocked_boosters && typeof h.unlocked_boosters === 'object') {
                    profile.unlockedBoosters.shake = !!(profile.unlockedBoosters.shake || h.unlocked_boosters.shake);
                    profile.unlockedBoosters.joker = !!(profile.unlockedBoosters.joker || h.unlocked_boosters.joker);
                }
                if (h.daily_state && typeof h.daily_state === 'object' && h.daily_state.date === getTodayKey()) {
                    const ds = ensureDailyState();
                    Object.keys(ds.stats).forEach((sk) => {
                        const cloudVal = (h.daily_state.stats && h.daily_state.stats[sk]) || 0;
                        ds.stats[sk] = Math.max(ds.stats[sk] || 0, cloudVal);
                    });
                    if (Array.isArray(h.daily_state.claimed)) {
                        ds.claimed = Array.from(new Set(ds.claimed.concat(h.daily_state.claimed)));
                    }
                    ds.chestClaimed = !!(ds.chestClaimed || h.daily_state.chestClaimed);
                }
                if (h.tutorial_done === true) profile.tutorialDone = true;
                if (h.sugar_hint_seen === true) profile.sugarHintSeen = true;
                reconcileBoosterUnlocks(false);
                applyThemeClass();
                renderMenuUI();
            });

            bridge.getUserProfile().then((user) => {
                if (user) {
                    const nameEl = document.getElementById('menuUserName');
                    const imgEl = document.getElementById('menuAvatarImg');
                    const fbEl = document.getElementById('menuAvatarFallback');
                    if (nameEl) nameEl.textContent = user.firstName;
                    if (user.avatar && imgEl && fbEl) {
                        imgEl.src = user.avatar;
                        imgEl.classList.remove('hidden');
                        fbEl.classList.add('hidden');
                    }
                }
            });

            if (bridge.isSocialEnv && bridge.platform === 'vk') {
                ['favBtn', 'inviteSettingsBtn', 'shareStoryBtn', 'shareInviteBtn'].forEach((bid) => {
                    const el = document.getElementById(bid);
                    if (el) el.classList.remove('hidden');
                });
            }
        }

        setLoaderProgress(85, 'Затапливаем печь и расставляем банки...');
        mountRichIcons();
        setupControls();
        renderMenuUI();
        renderPcLiveChain();
        syncAudioButtons();

        setLoaderProgress(100, 'Готово!');
        setTimeout(() => {
            const loader = document.getElementById('screenLoader');
            if (loader) {
                loader.style.opacity = '0';
                setTimeout(() => loader.classList.add('hidden'), 260);
            }
            showScreen('menu');
        }, 360);
    }

    function setLoaderProgress(pct, text) {
        const bar = document.getElementById('loaderBarFill');
        const status = document.getElementById('loaderStatus');
        if (bar) bar.style.width = `${pct}%`;
        if (status && text) status.textContent = text;
    }

    function showScreen(name) {
        activeScreen = name;
        const menuEl = document.getElementById('screenMenu');
        const gameEl = document.getElementById('screenGame');
        if (menuEl) menuEl.classList.toggle('hidden', name !== 'menu');
        if (gameEl) gameEl.classList.toggle('hidden', name !== 'game');

        if (name === 'menu') {
            isPaused = true;
            window.soundEffects.setMusicMode('menu');
            renderMenuUI();
            startMenuShowcaseLoop();
        } else if (name === 'game') {
            isPaused = false;
            window.soundEffects.setMusicMode(gameMode || 'campaign');
            updateTutorialOverlay();
            if (!loopStarted) {
                loopStarted = true;
                let lastTime = performance.now();
                function loop(now) {
                    const dt = Math.min((now - lastTime) / 1000, 0.1);
                    lastTime = now;
                    if (activeScreen === 'game') {
                        if (!isPaused && !isGameOver) update(dt);
                        render(dt);
                    }
                    requestAnimationFrame(loop);
                }
                requestAnimationFrame(loop);
            }
        }
    }

    // ==================== ГЛАВНОЕ МЕНЮ И ВКЛАДКИ ====================
    function getNextCampaignLevelId() {
        const levels = window.DachaContent.CAMPAIGN_LEVELS;
        for (let i = 0; i < levels.length; i++) {
            if (!profile.completedLevels[String(levels[i].id)]) return levels[i].id;
        }
        return levels[levels.length - 1].id;
    }

    function countClaimableAchievements() {
        const achs = window.DachaContent.ACHIEVEMENTS;
        const stats = getAchievementStatsSnapshot();
        let ready = 0;
        for (let i = 0; i < achs.length; i++) {
            const a = achs[i];
            if (profile.claimedAchievements.indexOf(a.id) === -1 && (stats[a.stat] || 0) >= a.target) {
                ready++;
            }
        }
        return ready;
    }

    function getAchievementStatsSnapshot() {
        return {
            totalMerges: profile.totalMerges,
            bestCombo: profile.bestCombo,
            pumpkinsCrafted: profile.pumpkinsCrafted,
            pickleJarsCrafted: profile.pickleJarsCrafted,
            goldenJarsCrafted: profile.goldenJarsCrafted,
            completedLevelsCount: Object.keys(profile.completedLevels).length,
            highScore: profile.highScore
        };
    }

    function countClaimableQuests() {
        const ds = ensureDailyState();
        const list = window.DachaContent.getDailyQuests ? window.DachaContent.getDailyQuests(ds.date) : [];
        let ready = 0;
        let doneCount = 0;
        for (let i = 0; i < list.length; i++) {
            const q = list[i];
            const cur = ds.stats[q.stat] || 0;
            if (cur >= q.target) {
                doneCount++;
                if (ds.claimed.indexOf(q.id) === -1) ready++;
            }
        }
        if (list.length > 0 && doneCount >= list.length && !ds.chestClaimed) {
            ready++;
        }
        return ready;
    }

    function updateLobbyNotificationDots() {
        const readyAch = countClaimableAchievements();
        const dotBook = document.getElementById('bookBadge');
        if (dotBook) {
            dotBook.classList.toggle('hidden', readyAch === 0);
            dotBook.textContent = String(readyAch);
        }
        const readyQuests = countClaimableQuests();
        const dotQuests = document.getElementById('questsBadge');
        if (dotQuests) {
            dotQuests.classList.toggle('hidden', readyQuests === 0);
            dotQuests.textContent = String(readyQuests);
        }
    }

    function recordDailyProgress(statKey, amount) {
        if (!amount) return;
        const ds = ensureDailyState();
        const prev = ds.stats[statKey] || 0;
        const next = prev + amount;
        ds.stats[statKey] = next;

        const list = window.DachaContent.getDailyQuests ? window.DachaContent.getDailyQuests(ds.date) : [];
        for (let i = 0; i < list.length; i++) {
            const q = list[i];
            if (q.stat === statKey && prev < q.target && next >= q.target && ds.claimed.indexOf(q.id) === -1) {
                if (bridge) bridge.showToast(`Задание дня готово: ${q.title}!`);
                window.soundEffects.playJarSuccess();
            }
        }
        saveField(STORAGE_KEYS.dailyState, 'daily_state', ds);
        updateLobbyNotificationDots();
    }

    function renderMenuUI() {
        const rank = window.DachaContent.getRank(profile.xp);
        const ranks = window.DachaContent.RANKS;
        let nextXp = rank.minXp + 500;
        for (let i = 0; i < ranks.length; i++) {
            if (ranks[i].minXp > profile.xp) {
                nextXp = ranks[i].minXp;
                break;
            }
        }
        const pct = Math.min(100, Math.max(8, Math.round(((profile.xp - rank.minXp) / Math.max(1, nextXp - rank.minXp)) * 100)));

        const rankEl = document.getElementById('menuRankBadge');
        const xpFill = document.getElementById('menuXpFill');
        const xpText = document.getElementById('menuXpText');
        const coinsEl = document.getElementById('menuCoinsVal');
        const bestEl = document.getElementById('menuBestVal');
        const lvlDoneEl = document.getElementById('menuLevelsDoneVal');
        const jarsEl = document.getElementById('menuJarsVal');

        const overallBest = Math.max(profile.highScore, profile.blitzHighScore);
        if (rankEl) rankEl.textContent = rank.title;
        if (xpFill) xpFill.style.width = `${pct}%`;
        if (xpText) xpText.textContent = `${profile.xp} XP`;
        if (coinsEl) coinsEl.textContent = profile.coins;
        if (bestEl) bestEl.textContent = overallBest;
        if (lvlDoneEl) lvlDoneEl.textContent = `${Object.keys(profile.completedLevels).length} / ${window.DachaContent.CAMPAIGN_LEVELS.length}`;
        if (jarsEl) jarsEl.textContent = profile.totalJars;

        const nextId = getNextCampaignLevelId();
        const lvlDef = window.DachaContent.CAMPAIGN_LEVELS[nextId - 1];

        const badgeEl = document.getElementById('menuModeBadge');
        const titleEl = document.getElementById('menuModeTitle');
        const descEl = document.getElementById('menuModeDesc');

        document.querySelectorAll('.mode-tab').forEach((btn) => {
            const isAct = btn.getAttribute('data-mode') === selectedMenuMode;
            btn.classList.toggle('active', isAct);
            btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });

        if (selectedMenuMode === 'campaign' && lvlDef) {
            if (badgeEl) badgeEl.textContent = `Заказ №${lvlDef.id} • ${lvlDef.season}`;
            if (titleEl) titleEl.textContent = lvlDef.title;
            if (descEl) descEl.textContent = `${lvlDef.subtitle} (${lvlDef.movesLimit} бросков)`;
        } else if (selectedMenuMode === 'classic') {
            if (badgeEl) badgeEl.textContent = 'Без ограничений';
            if (titleEl) titleEl.textContent = 'Свободный погребок';
            if (descEl) descEl.textContent = 'Спокойная игра под уютную музыку — собирай банки на большой рекорд!';
        } else {
            if (badgeEl) badgeEl.textContent = 'На время • Очки x2';
            if (titleEl) titleEl.textContent = 'Горячая закрутка';
            const blitzSuffix = profile.blitzHighScore > 0 ? ` Рекорд Блица: ${profile.blitzHighScore}.` : '';
            if (descEl) descEl.textContent = '120 секунд драйва! Таймер стартует с 1-го броска, комбо x3+ и крупные плоды дают до +35с.' + blitzSuffix;
        }

        updateLobbyNotificationDots();

        const gameCoinsEl = document.getElementById('gameCoinsVal');
        if (gameCoinsEl) gameCoinsEl.textContent = profile.coins;
    }

    function selectMenuMode(mode) {
        selectedMenuMode = mode;
        window.soundEffects.playClick();
        renderMenuUI();
    }

    function startMenuShowcaseLoop() {
        if (showcaseLoopStarted) return;
        const sc = document.getElementById('menuShowcaseCanvas');
        if (!sc) return;
        showcaseLoopStarted = true;
        const sctx = sc.getContext('2d');

        function drawShowcase(now) {
            if (activeScreen === 'menu') {
                const W = sc.width;
                const H = sc.height;
                const t = now * 0.001;
                sctx.clearRect(0, 0, W, H);

                // Тёплое золотое солнце за банкой
                const glow = sctx.createRadialGradient(W / 2, H * 0.54, 18, W / 2, H * 0.54, 128);
                glow.addColorStop(0, 'rgba(255, 243, 176, 0.85)');
                glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.25)');
                glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
                sctx.fillStyle = glow;
                sctx.beginPath();
                sctx.arc(W / 2, H * 0.54, 128, 0, Math.PI * 2);
                sctx.fill();

                if (showcaseBounce > 0.005) showcaseBounce *= 0.88;
                else showcaseBounce = 0;

                const bounceY = -Math.abs(Math.sin(showcaseBounce * Math.PI)) * 10;
                const squashY = 1 - showcaseBounce * 0.08;
                const squashX = 1 / squashY;

                sctx.save();
                sctx.translate(W / 2, H * 0.54 + bounceY);
                sctx.scale(squashX, squashY);

                // Стеклянная банка-витрина
                const jw = 136;
                const jh = 164;
                sctx.beginPath();
                sctx.roundRect(-jw / 2, -jh / 2 + 6, jw, jh - 10, [10, 10, 26, 26]);
                sctx.fillStyle = 'rgba(255, 250, 232, 0.34)';
                sctx.fill();
                sctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
                sctx.lineWidth = 3.5;
                sctx.stroke();

                // Горлышко банки
                sctx.beginPath();
                sctx.ellipse(0, -jh / 2 + 6, jw / 2 + 2, 7, 0, 0, Math.PI * 2);
                sctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
                sctx.lineWidth = 3;
                sctx.stroke();

                // Плоды внутри банки (живое покачивание!)
                const showcaseItems = [
                    { tier: 5, x: -24, y: 28, size: 68, speed: 1.5, phase: 0 },
                    { tier: 6, x: 24, y: 24, size: 68, speed: 1.3, phase: 1.4 },
                    { tier: 3, x: -30, y: -20, size: 46, speed: 1.9, phase: 2.1 },
                    { tier: 2, x: 28, y: -22, size: 42, speed: 2.1, phase: 0.7 },
                    { tier: 1, x: 0, y: -42, size: 36, speed: 2.4, phase: 2.8 },
                    { tier: 0, x: -2, y: 50, size: 32, speed: 2.7, phase: 1.1 }
                ];

                showcaseItems.forEach((it) => {
                    const sp = window.spriteRenderer.getSprite(it.tier);
                    if (!sp) return;
                    const dy = Math.sin(t * it.speed + it.phase) * 3.5;
                    const rot = Math.sin(t * 1.1 + it.phase) * 0.08;
                    sctx.save();
                    sctx.translate(it.x, it.y + dy);
                    sctx.rotate(rot);
                    sctx.drawImage(sp, -it.size / 2, -it.size / 2, it.size, it.size);
                    sctx.restore();
                });

                // Блик стекла поверх плодов
                sctx.beginPath();
                sctx.moveTo(-jw / 2 + 12, -jh / 2 + 24);
                sctx.lineTo(-jw / 2 + 12, jh / 2 - 26);
                sctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                sctx.lineWidth = 5;
                sctx.lineCap = 'round';
                sctx.stroke();

                // Деревянная подставка под банкой
                sctx.fillStyle = '#8b4c28';
                sctx.beginPath();
                sctx.roundRect(-jw / 2 - 10, jh / 2 - 4, jw + 20, 12, 5);
                sctx.fill();

                // Боковые левитирующие акценты (Золотое варенье и Перец-Джокер)
                const goldSp = window.spriteRenderer.getSprite(7);
                if (goldSp) {
                    const gy = Math.sin(t * 1.7) * 5;
                    sctx.save();
                    sctx.translate(92, -16 + gy);
                    sctx.rotate(0.14 + Math.sin(t * 1.2) * 0.06);
                    sctx.drawImage(goldSp, -31, -31, 62, 62);
                    sctx.restore();
                }

                const jokerSp = window.spriteRenderer.getJokerSprite();
                if (jokerSp) {
                    const jy = Math.cos(t * 2.1) * 5;
                    sctx.save();
                    sctx.translate(-90, -24 + jy);
                    sctx.rotate(-0.18 + Math.cos(t * 1.5) * 0.08);
                    sctx.drawImage(jokerSp, -23, -23, 46, 46);
                    sctx.restore();
                }

                sctx.restore();
            }
            requestAnimationFrame(drawShowcase);
        }
        requestAnimationFrame(drawShowcase);
    }

    function openLevelsModal() {
        window.soundEffects.playClick();
        const grid = document.getElementById('levelsGrid');
        const modal = document.getElementById('levelsModal');
        if (!grid || !modal) return;

        grid.innerHTML = '';
        const levels = window.DachaContent.CAMPAIGN_LEVELS;
        const maxUnlocked = Math.min(levels.length, Object.keys(profile.completedLevels).length + 1);

        levels.forEach((lvl) => {
            const doneInfo = profile.completedLevels[String(lvl.id)];
            const unlocked = lvl.id <= maxUnlocked;
            const card = document.createElement('div');
            card.className = 'level-card' + (doneInfo ? ' completed' : '') + (!unlocked ? ' locked' : '');
            const stars = doneInfo ? ('★'.repeat(doneInfo.stars || 1) + '☆'.repeat(3 - (doneInfo.stars || 1))) : (unlocked ? 'Открыт' : 'Закрыт');
            const btnLabel = doneInfo ? 'Повторить' : (unlocked ? 'Играть' : 'Закрыто');
            card.innerHTML = `
                <div class="level-card-main">
                    <div class="level-top">
                        <span>ЗАКАЗ №${lvl.id} • ${lvl.season.toUpperCase()}</span>
                        <span>${stars}</span>
                    </div>
                    <div class="level-name">${lvl.title}</div>
                    <div class="level-sub">${lvl.subtitle}</div>
                </div>
                <button type="button" class="level-play-btn ${unlocked ? '' : 'locked-btn'}" ${unlocked ? '' : 'disabled'}>${btnLabel}</button>
            `;
            if (unlocked) {
                card.querySelector('.level-play-btn').addEventListener('click', () => {
                    modal.classList.add('hidden');
                    startCampaignLevel(lvl.id);
                });
            }
            grid.appendChild(card);
        });
        modal.classList.remove('hidden');
    }

    function openQuestsModal() {
        window.soundEffects.playClick();
        const modal = document.getElementById('questsModal');
        if (!modal) return;
        if (activeScreen === 'game' && !isGameOver) isPaused = true;
        renderQuestsContents();
        modal.classList.remove('hidden');
    }

    function renderQuestsContents() {
        const ds = ensureDailyState();
        const quests = window.DachaContent.getDailyQuests ? window.DachaContent.getDailyQuests(ds.date) : [];
        const icons = window.DachaContent.GAME_ICONS || {};
        const listEl = document.getElementById('dailyQuestsList');
        const chestProgEl = document.getElementById('dailyChestProgress');
        const chestBtn = document.getElementById('claimDailyChestBtn');
        if (!listEl) return;

        listEl.innerHTML = '';
        let completedCount = 0;

        quests.forEach((q) => {
            const raw = ds.stats[q.stat] || 0;
            const cur = Math.min(q.target, raw);
            const isDone = raw >= q.target;
            const claimed = ds.claimed.indexOf(q.id) !== -1;
            if (isDone) completedCount++;

            const pct = Math.min(100, Math.round((cur / Math.max(1, q.target)) * 100));
            const row = document.createElement('div');
            row.className = 'shop-row';
            row.innerHTML = `
                <div class="shop-item-icon">${icons[q.iconKey] || ''}</div>
                <div class="shop-info">
                    <div class="shop-name">${q.title}</div>
                    <div class="shop-desc">${q.desc} (${cur}/${q.target})</div>
                    <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
                </div>
                <button type="button" class="shop-buy-btn ${claimed ? 'owned' : (isDone ? '' : 'disabled')}">
                    ${claimed ? 'Получено' : (isDone ? `Забрать +${q.rewardCoins}` : `+${q.rewardCoins}`)}
                </button>
            `;
            row.querySelector('.shop-buy-btn').addEventListener('click', () => {
                if (!isDone || claimed) return;
                ds.claimed.push(q.id);
                profile.coins += q.rewardCoins;
                saveField(STORAGE_KEYS.dailyState, 'daily_state', ds);
                saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                window.soundEffects.playJarSuccess();
                if (bridge) bridge.showToast(`+${q.rewardCoins} монет за задание!`);
                updateScoreDisplays();
                renderMenuUI();
                renderQuestsContents();
            });
            listEl.appendChild(row);
        });

        const chestReady = quests.length > 0 && completedCount >= quests.length && !ds.chestClaimed;
        if (chestProgEl) chestProgEl.textContent = `${completedCount}/${quests.length}`;
        if (chestBtn) {
            chestBtn.className = 'shop-buy-btn ' + (ds.chestClaimed ? 'owned' : (chestReady ? '' : 'disabled'));
            chestBtn.textContent = ds.chestClaimed ? 'Открыт' : (chestReady ? 'Открыть!' : 'Сундук +80');
        }
    }

    function mountRichIcons() {
        const icons = window.DachaContent && window.DachaContent.GAME_ICONS;
        if (!icons) return;
        document.querySelectorAll('[data-game-icon]').forEach((el) => {
            const key = el.getAttribute('data-game-icon');
            if (icons[key]) el.innerHTML = icons[key];
        });
    }

    function openShopModal() {
        window.soundEffects.playClick();
        const modal = document.getElementById('shopModal');
        if (!modal) return;
        if (activeScreen === 'game' && !isGameOver) isPaused = true;
        renderShopContents();
        modal.classList.remove('hidden');
    }

    function renderShopContents() {
        const balEl = document.getElementById('shopCoinsVal');
        if (balEl) balEl.textContent = profile.coins;

        const icons = window.DachaContent.GAME_ICONS || {};
        const invStrip = document.getElementById('shopInventoryStrip');
        const toolsList = document.getElementById('shopToolsList');
        const upgList = document.getElementById('shopUpgradesList');
        const themesList = document.getElementById('shopThemesList');
        if (!toolsList || !themesList) return;

        if (invStrip) {
            invStrip.innerHTML = `
                <div class="inv-pill">
                    <div class="inv-pill-icon">${icons.scoop || ''}</div>
                    <div class="inv-pill-meta"><span class="inv-pill-name">Поварёшка</span><span class="inv-pill-count">${profile.scoopCharges} шт.</span></div>
                </div>
                <div class="inv-pill">
                    <div class="inv-pill-icon">${icons.shake || ''}</div>
                    <div class="inv-pill-meta"><span class="inv-pill-name">Встряска</span><span class="inv-pill-count">${profile.shakeCharges} шт.</span></div>
                </div>
                <div class="inv-pill">
                    <div class="inv-pill-icon">${icons.joker || ''}</div>
                    <div class="inv-pill-meta"><span class="inv-pill-name">Джокер</span><span class="inv-pill-count">${profile.jokerCharges} шт.</span></div>
                </div>
            `;
        }

        toolsList.innerHTML = '';
        window.DachaContent.SHOP_ITEMS.forEach((item) => {
            const countOwned = item.grantKey === 'scoop' ? profile.scoopCharges : (item.grantKey === 'shake' ? profile.shakeCharges : profile.jokerCharges);
            const row = document.createElement('div');
            row.className = 'shop-row';
            const canBuy = profile.coins >= item.price;
            row.innerHTML = `
                <div class="shop-item-icon">${icons[item.iconKey] || ''}</div>
                <div class="shop-info">
                    <div class="shop-name">${item.name} • в запасе ${countOwned}</div>
                    <div class="shop-desc">${item.desc}</div>
                </div>
                <button type="button" class="shop-buy-btn ${canBuy ? '' : 'disabled'}">
                    <span class="coin-dot"></span><span>${item.price}</span>
                </button>
            `;
            row.querySelector('.shop-buy-btn').addEventListener('click', () => {
                if (profile.coins < item.price) {
                    if (bridge) bridge.showToast('Недостаточно монет — копите за комбо и заказы!', true);
                    return;
                }
                profile.coins -= item.price;
                if (item.grantKey === 'scoop') {
                    profile.scoopCharges += item.grantAmount;
                    saveField(STORAGE_KEYS.scoopCharges, 'scoop_charges', profile.scoopCharges);
                } else if (item.grantKey === 'shake') {
                    profile.shakeCharges += item.grantAmount;
                    profile.unlockedBoosters.shake = true;
                    saveField(STORAGE_KEYS.shakeCharges, 'shake_charges', profile.shakeCharges);
                    saveField(STORAGE_KEYS.unlockedBoosters, 'unlocked_boosters', profile.unlockedBoosters);
                } else {
                    profile.jokerCharges += item.grantAmount;
                    profile.unlockedBoosters.joker = true;
                    saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
                    saveField(STORAGE_KEYS.unlockedBoosters, 'unlocked_boosters', profile.unlockedBoosters);
                }
                saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                window.soundEffects.playPurchase();
                updateBoosterUI();
                updateScoreDisplays();
                renderMenuUI();
                renderShopContents();
            });
            toolsList.appendChild(row);
        });

        if (upgList && window.DachaContent.SHOP_UPGRADES) {
            upgList.innerHTML = '';
            window.DachaContent.SHOP_UPGRADES.forEach((u) => {
                const lvl = profile.upgrades[u.id] || 0;
                const isMax = lvl >= u.maxLevel;
                const price = isMax ? 0 : u.prices[lvl];
                const canBuy = !isMax && profile.coins >= price;
                let pipsHtml = '<div class="shop-pips">';
                for (let p = 0; p < u.maxLevel; p++) {
                    pipsHtml += `<span class="shop-pip ${p < lvl ? 'filled' : ''}"></span>`;
                }
                pipsHtml += '</div>';
                const nextEffect = isMax ? `Макс: ${u.effectLabels[u.maxLevel - 1]}` : `След: ${u.effectLabels[lvl]}`;

                const row = document.createElement('div');
                row.className = 'shop-row';
                row.innerHTML = `
                    <div class="shop-item-icon">${icons[u.iconKey] || ''}</div>
                    <div class="shop-info">
                        <div class="shop-name">${u.name} (${lvl}/${u.maxLevel})</div>
                        <div class="shop-desc">${u.desc} • <b>${nextEffect}</b></div>
                        ${pipsHtml}
                    </div>
                    <button type="button" class="shop-buy-btn ${isMax ? 'owned' : (!canBuy ? 'disabled' : '')}">
                        ${isMax ? 'Максимум' : `<span class="coin-dot"></span><span>${price}</span>`}
                    </button>
                `;
                row.querySelector('.shop-buy-btn').addEventListener('click', () => {
                    if (isMax) return;
                    if (profile.coins < price) {
                        if (bridge) bridge.showToast('Недостаточно монет для улучшения!', true);
                        return;
                    }
                    profile.coins -= price;
                    profile.upgrades[u.id] = lvl + 1;
                    if (u.id === 'start_scoop') {
                        profile.scoopCharges += 1;
                        saveField(STORAGE_KEYS.scoopCharges, 'scoop_charges', profile.scoopCharges);
                    } else if (u.id === 'start_joker') {
                        profile.jokerCharges += 1;
                        saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
                    }
                    saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                    saveField(STORAGE_KEYS.upgrades, 'upgrades', profile.upgrades);
                    window.soundEffects.playJarSuccess();
                    updateBoosterUI();
                    updateScoreDisplays();
                    renderMenuUI();
                    renderShopContents();
                });
                upgList.appendChild(row);
            });
        }

        themesList.innerHTML = '';
        window.DachaContent.CELLAR_THEMES.forEach((t) => {
            const owned = profile.ownedThemes.indexOf(t.id) !== -1;
            const active = profile.activeTheme === t.id;
            const canBuy = profile.coins >= t.price;
            const row = document.createElement('div');
            row.className = 'shop-row';
            row.innerHTML = `
                <div class="shop-theme-preview" style="background:linear-gradient(180deg, ${t.woodTop} 0%, ${t.woodBottom} 100%)">
                    <div class="shop-theme-jar"></div>
                </div>
                <div class="shop-info">
                    <div class="shop-name">${t.name}</div>
                    <div class="shop-desc">${t.desc}</div>
                </div>
                <button type="button" class="shop-buy-btn ${active ? 'owned' : (!owned && !canBuy ? 'disabled' : '')}">
                    ${active ? 'Выбрано' : (owned ? 'Надеть' : `<span class="coin-dot"></span><span>${t.price}</span>`)}
                </button>
            `;
            row.querySelector('.shop-buy-btn').addEventListener('click', () => {
                if (active) return;
                if (owned) {
                    profile.activeTheme = t.id;
                    saveField(STORAGE_KEYS.activeTheme, 'active_theme', profile.activeTheme);
                    applyThemeClass();
                    window.soundEffects.playClick();
                    renderShopContents();
                } else if (profile.coins >= t.price) {
                    profile.coins -= t.price;
                    profile.ownedThemes.push(t.id);
                    profile.activeTheme = t.id;
                    saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                    saveField(STORAGE_KEYS.ownedThemes, 'owned_themes', profile.ownedThemes);
                    saveField(STORAGE_KEYS.activeTheme, 'active_theme', profile.activeTheme);
                    applyThemeClass();
                    window.soundEffects.playPurchase();
                    updateScoreDisplays();
                    renderMenuUI();
                    renderShopContents();
                } else if (bridge) {
                    bridge.showToast('Копите монеты с комбо и заказов!', true);
                }
            });
            themesList.appendChild(row);
        });
    }

    function openBookModal(tab = 'encyclopedia') {
        window.soundEffects.playClick();
        const modal = document.getElementById('bookModal');
        if (!modal) return;
        switchBookTab(tab);
        modal.classList.remove('hidden');
    }

    function switchBookTab(tab) {
        const encBtn = document.getElementById('tabEncyclopedia');
        const achBtn = document.getElementById('tabAchievements');
        const boardBtn = document.getElementById('tabBoard');
        const encList = document.getElementById('encyclopediaList');
        const achList = document.getElementById('achievementsList');
        const boardList = document.getElementById('boardList');
        if (!encList || !achList) return;

        const isEnc = tab === 'encyclopedia';
        const isAch = tab === 'achievements';
        const isBoard = tab === 'board';
        if (encBtn) encBtn.classList.toggle('active', isEnc);
        if (achBtn) achBtn.classList.toggle('active', isAch);
        if (boardBtn) boardBtn.classList.toggle('active', isBoard);
        encList.classList.toggle('hidden', !isEnc);
        achList.classList.toggle('hidden', !isAch);
        if (boardList) boardList.classList.toggle('hidden', !isBoard);

        if (isEnc) {
            encList.innerHTML = '';
            FRUIT_DEFS.forEach((def, idx) => {
                const unlocked = profile.unlockedTiers.indexOf(def.id) !== -1;
                const item = document.createElement('div');
                item.className = 'ladder-item';
                const cv = document.createElement('canvas');
                cv.width = 48;
                cv.height = 48;
                const sp = window.spriteRenderer.getSprite(def.id);
                if (sp) {
                    const pctx = cv.getContext('2d');
                    if (!unlocked) pctx.filter = 'grayscale(1) brightness(0.45)';
                    pctx.drawImage(sp, 2, 2, 44, 44);
                }
                item.innerHTML = `
                    <div class="ladder-icon"></div>
                    <div class="ladder-info">
                        <div class="ladder-name">${idx + 1}. ${unlocked ? def.name : 'Неизвестный плод'}</div>
                        <div class="ladder-desc">+${def.score} очков</div>
                        <div class="ladder-lore">${unlocked ? window.DachaContent.FRUIT_LORE[idx] : 'Откройте этот плод в игре слиянием!'}</div>
                    </div>
                `;
                item.querySelector('.ladder-icon').appendChild(cv);
                encList.appendChild(item);
            });
        } else if (isAch) {
            achList.innerHTML = '';
            const stats = getAchievementStatsSnapshot();
            window.DachaContent.ACHIEVEMENTS.forEach((a) => {
                const claimed = profile.claimedAchievements.indexOf(a.id) !== -1;
                const cur = Math.min(a.target, stats[a.stat] || 0);
                const ready = !claimed && cur >= a.target;
                const row = document.createElement('div');
                row.className = 'shop-row';
                row.innerHTML = `
                    <div class="shop-info">
                        <div class="shop-name">${a.title}</div>
                        <div class="shop-desc">${a.desc} (${cur}/${a.target})</div>
                    </div>
                    <button type="button" class="shop-buy-btn ${claimed ? 'owned' : (ready ? '' : 'disabled')}">
                        ${claimed ? 'Получено' : (ready ? `Забрать +${a.reward}` : `+${a.reward} монет`)}
                    </button>
                `;
                row.querySelector('.shop-buy-btn').addEventListener('click', () => {
                    if (!ready) return;
                    profile.claimedAchievements.push(a.id);
                    profile.coins += a.reward;
                    saveField(STORAGE_KEYS.claimedAchievements, 'claimed_achievements', profile.claimedAchievements);
                    saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                    window.soundEffects.playJarSuccess();
                    renderMenuUI();
                    switchBookTab('achievements');
                });
                achList.appendChild(row);
            });
        } else if (isBoard && boardList) {
            boardList.innerHTML = '';
            const rank = window.DachaContent.getRank(profile.xp);
            const playerBest = Math.max(profile.highScore, profile.blitzHighScore);
            const playerName = (bridge && bridge.userProfile) ? bridge.userProfile.firstName : 'Вы (Уютный дачник)';
            const masters = (window.DachaContent.SNT_BOARD_MASTERS || []).map((m) => ({
                isPlayer: false,
                name: m.name,
                title: m.title,
                tier: m.tier,
                score: m.score
            }));
            const highestTier = profile.unlockedTiers.length ? profile.unlockedTiers[profile.unlockedTiers.length - 1] : 3;
            masters.push({
                isPlayer: true,
                name: playerName,
                title: rank.title,
                tier: Math.min(7, highestTier),
                score: playerBest
            });
            masters.sort((a, b) => b.score - a.score);

            masters.forEach((entry, idx) => {
                const row = document.createElement('div');
                row.className = 'shop-row board-row' + (entry.isPlayer ? ' is-player' : '');
                const cv = document.createElement('canvas');
                cv.width = 40;
                cv.height = 40;
                const sp = window.spriteRenderer.getSprite(entry.tier);
                if (sp) cv.getContext('2d').drawImage(sp, 2, 2, 36, 36);
                row.innerHTML = `
                    <span class="board-rank-num ${idx < 3 ? 'top-3' : ''}">${idx + 1}</span>
                    <div class="shop-item-icon"></div>
                    <div class="shop-info">
                        <div class="shop-name">${entry.name}</div>
                        <div class="shop-desc">${entry.title}</div>
                    </div>
                    <strong class="goal-count">${entry.score}</strong>
                `;
                row.querySelector('.shop-item-icon').appendChild(cv);
                boardList.appendChild(row);
            });
        }
    }

    function openLegalModal(docType) {
        window.soundEffects.playClick();
        const modal = document.getElementById('legalModal');
        const body = document.getElementById('legalModalBody');
        const tabPriv = document.getElementById('tabLegalPrivacy');
        const tabTerms = document.getElementById('tabLegalTerms');
        if (!modal || !body) return;

        const isPriv = docType !== 'terms';
        if (tabPriv) tabPriv.classList.toggle('active', isPriv);
        if (tabTerms) tabTerms.classList.toggle('active', !isPriv);

        if (isPriv) {
            body.innerHTML = `
                <p><b>Версия 9.0 • Игра «Дачный Погребок: Мастерская Закаток» (0+)</b></p>
                <h3>1. Данные профиля и приватность</h3>
                <p>Игра работает в браузере и не передаёт персональные данные на сторонние серверы. При наличии разрешения площадки имя и миниатюра профиля (<code>VKWebAppGetUserInfo</code>) используются исключительно для отображения вашего имени и аватарки внутри вашего погребка.</p>
                <p>Мы не собираем номера телефонов, адреса электронной почты, геолокацию или платёжные реквизиты.</p>
                <h3>2. Хранение и удаление прогресса</h3>
                <ul>
                    <li><b>Локальное и облачное хранилище:</b> рекорд, пройденные заказы, задания дня, дачные монеты и настройки звука сохраняются через <code>localStorage</code> и официальный сервис <code>VKWebAppStorage</code>.</li>
                    <li><b>Удаление данных:</b> в любой момент вы можете полностью сбросить и удалить все сохранения в окне «Настройки» (кнопка «Удалить мои данные и прогресс»).</li>
                </ul>
                <h3>3. Реклама и безопасность</h3>
                <p>Реклама за вознаграждение и межэкранные паузы предоставляются исключительно средствами официальной площадки размещения без сторонних трекеров.</p>
            `;
        } else {
            body.innerHTML = `
                <p><b>Версия 9.0 • Игра «Дачный Погребок: Мастерская Закаток» (0+)</b></p>
                <h3>1. Общие положения</h3>
                <p>Настоящее соглашение регулирует использование казуальной игры «Дачный Погребок: Мастерская Закаток» на платформе ВКонтакте и в автономном веб-доступе.</p>
                <h3>2. Игровой процесс и виртуальные ценности</h3>
                <ul>
                    <li>Игра предоставляется бесплатно (возрастная категория 0+) для развлекательного использования.</li>
                    <li>Игровые очки, звёзды заказов, дачные монеты, темы погребка и инструменты («Поварёшка», «Встряска», «Перец-Джокер») зарабатываются игровым путём, не имеют денежной стоимости и не обмениваются на реальные деньги.</li>
                </ul>
                <h3>3. Вознаграждаемая реклама</h3>
                <p>Игрок может по желанию посмотреть рекламный ролик официальной площадки для получения дополнительного инструмента или спасения банки при переполнении.</p>
                <h3>4. Удаление данных</h3>
                <p>Вы можете полностью удалить свой игровой прогресс в любой момент через раздел «Настройки» внутри игры.</p>
            `;
        }
        modal.classList.remove('hidden');
    }

    function openSettingsModal() {
        window.soundEffects.playClick();
        const modal = document.getElementById('settingsModal');
        const musicSlider = document.getElementById('musicVolumeSlider');
        const sfxSlider = document.getElementById('sfxVolumeSlider');
        const confirmBox = document.getElementById('deleteConfirmBox');
        if (confirmBox) confirmBox.classList.add('hidden');
        if (musicSlider) musicSlider.value = String(Math.round((window.soundEffects.musicVolume || 0.56) * 100));
        if (sfxSlider) sfxSlider.value = String(Math.round((window.soundEffects.masterVolume || 0.75) * 100));
        if (modal) modal.classList.remove('hidden');
        isPaused = true;
    }

    // ==================== ЗАПУСК РЕЖИМОВ ИГРЫ ====================
    function startCampaignLevel(levelId) {
        const list = window.DachaContent.CAMPAIGN_LEVELS;
        const lvl = list[Math.max(0, Math.min(list.length - 1, levelId - 1))];
        gameMode = 'campaign';
        currentLevelObj = lvl;
        levelGoalsState = lvl.goals.map((g) => ({ tier: g.tier, target: g.count, current: 0 }));
        movesLeft = lvl.movesLimit;
        resetBoardAndStart();

        if (!profile.tutorialDone && lvl.id === 1) {
            const demoFruit = createFruitBody(WIDTH / 2, JAR_BOTTOM - 30, 0, { spawnScale: 1.0 });
            Matter.World.add(world, demoFruit);
            fruits.push(demoFruit);
            currentTier = 0;
            aimX = WIDTH / 2;
        }

        // Размещаем засахаренные плоды по заданию уровня (п. 4.2.4.5 кривая сложности)
        if (lvl.iceCount > 0) {
            const xs = [110, 290, 195, 150];
            for (let i = 0; i < lvl.iceCount; i++) {
                const bx = xs[i % xs.length] + (Math.random() - 0.5) * 20;
                const by = JAR_BOTTOM - 46 - (i * 12);
                const iceTier = Math.min(2, i % 3);
                const iceBody = createFruitBody(bx, by, iceTier, { spawnScale: 1.0, sugared: true });
                Matter.World.add(world, iceBody);
                fruits.push(iceBody);
            }
            if (!profile.sugarHintSeen) {
                const hintEl = document.getElementById('mechanicHintBanner');
                if (hintEl) hintEl.classList.remove('hidden');
            }
        }
        renderHudModeAndGoals();
        renderPcLiveChain();
    }

    function startClassicMode() {
        gameMode = 'classic';
        currentLevelObj = null;
        levelGoalsState = [];
        movesLeft = 0;
        resetBoardAndStart();
        if (!profile.tutorialDone) {
            const demoFruit = createFruitBody(WIDTH / 2, JAR_BOTTOM - 30, 0, { spawnScale: 1.0 });
            Matter.World.add(world, demoFruit);
            fruits.push(demoFruit);
            currentTier = 0;
            aimX = WIDTH / 2;
        }
        renderHudModeAndGoals();
        renderPcLiveChain();
    }

    function startBlitzMode() {
        gameMode = 'blitz';
        currentLevelObj = null;
        levelGoalsState = [];
        blitzTimeLeft = 120;
        blitzStarted = false;
        resetBoardAndStart();
        renderHudModeAndGoals();
    }

    function resetBoardAndStart() {
        setupPhysics();
        fruits = [];
        score = 0;
        dropsInRun = 0;
        comboInDrop = 0;
        heatProgress = 0;
        blitzBonusTimeEarned = 0;
        jokersEarnedInRun = 0;
        lastDropX = null;
        sameSpotDrops = 0;
        currentIsJoker = false;
        isScoopMode = false;
        rescueUsedThisRun = false;
        dangerTime = 0;
        isDangerActive = false;
        isGameOver = false;
        isPaused = false;
        isAiming = false;
        canDrop = true;
        lidSealAnim = null;

        const dangerBannerEl = document.getElementById('dangerBanner');
        const dangerProgressEl = document.getElementById('dangerProgress');
        const mechHintEl = document.getElementById('mechanicHintBanner');
        if (dangerBannerEl) dangerBannerEl.classList.add('hidden');
        if (dangerProgressEl) dangerProgressEl.style.width = '0%';
        if (mechHintEl) mechHintEl.classList.add('hidden');

        nextTier = undefined;
        // Гарантируем стартовый запас инструментов с учётом постоянных улучшений из Лавки
        const minScoop = 1 + (profile.upgrades.start_scoop || 0);
        const minJoker = 1 + (profile.upgrades.start_joker || 0);
        if (profile.scoopCharges < minScoop) {
            profile.scoopCharges = minScoop;
            saveField(STORAGE_KEYS.scoopCharges, 'scoop_charges', profile.scoopCharges);
        }
        if (profile.jokerCharges < minJoker) {
            profile.jokerCharges = minJoker;
            saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
        }
        pickNextFruits();
        updateScoreDisplays();
        updateBoosterUI();
        updateComboHud();
        updateTutorialOverlay();
        showScreen('game');
    }

    function setupPhysics() {
        engine = Matter.Engine.create({
            enableSleeping: false,
            positionIterations: 10,
            velocityIterations: 8,
            constraintIterations: 4,
            gravity: { x: 0, y: 1.65, scale: 0.001 }
        });
        world = engine.world;

        const wallThickness = 60;
        const leftWall = Matter.Bodies.rectangle(
            JAR_LEFT - wallThickness / 2,
            (JAR_TOP + JAR_BOTTOM) / 2,
            wallThickness,
            JAR_BOTTOM - JAR_TOP + 40,
            { isStatic: true, friction: 0.008, frictionStatic: 0.01, restitution: 0.12, slop: 0.01 }
        );
        const rightWall = Matter.Bodies.rectangle(
            JAR_RIGHT + wallThickness / 2,
            (JAR_TOP + JAR_BOTTOM) / 2,
            wallThickness,
            JAR_BOTTOM - JAR_TOP + 40,
            { isStatic: true, friction: 0.008, frictionStatic: 0.01, restitution: 0.12, slop: 0.01 }
        );
        const floor = Matter.Bodies.rectangle(
            WIDTH / 2,
            JAR_BOTTOM + wallThickness / 2,
            WIDTH,
            wallThickness,
            { isStatic: true, friction: 0.06, frictionStatic: 0.08, restitution: 0.10, slop: 0.01 }
        );

        const cornerBodies = [];
        const arcR = 36;
        const blockHalf = 10;
        [
            { cx: JAR_LEFT + arcR, cy: JAR_BOTTOM - arcR, start: Math.PI / 2, end: Math.PI },
            { cx: JAR_RIGHT - arcR, cy: JAR_BOTTOM - arcR, start: 0, end: Math.PI / 2 }
        ].forEach((c) => {
            [0.25, 0.5, 0.75].forEach((t) => {
                const a = c.start + (c.end - c.start) * t;
                cornerBodies.push(Matter.Bodies.rectangle(
                    c.cx + Math.cos(a) * (arcR + blockHalf),
                    c.cy + Math.sin(a) * (arcR + blockHalf),
                    22, blockHalf * 2,
                    { isStatic: true, angle: a + Math.PI / 2, friction: 0.01, frictionStatic: 0.01, restitution: 0.10, slop: 0.01 }
                ));
            });
        });

        Matter.World.add(world, [leftWall, rightWall, floor, ...cornerBodies]);

        Matter.Events.on(engine, 'collisionStart', (event) => {
            const pairs = event.pairs;
            for (let i = 0; i < pairs.length; i++) {
                handleCollision(pairs[i].bodyA, pairs[i].bodyB, true);
            }
        });
        Matter.Events.on(engine, 'collisionActive', (event) => {
            const pairs = event.pairs;
            for (let i = 0; i < pairs.length; i++) {
                handleCollision(pairs[i].bodyA, pairs[i].bodyB, false);
            }
        });
    }

    function createFruitBody(x, y, tier, opts = {}) {
        const isJoker = !!opts.isJoker;
        const radius = isJoker ? window.spriteRenderer.jokerRadius : FRUIT_DEFS[tier].radius;
        const isJarBox = !isJoker && tier === 6;
        const halfW = isJarBox ? radius * 0.88 : radius;
        const halfH = isJarBox ? radius * 0.88 : radius;
        const clampedX = Math.min(Math.max(x, JAR_LEFT + halfW + 2), JAR_RIGHT - halfW - 2);
        const clampedY = Math.min(y, JAR_BOTTOM - halfH - 2);

        const commonOpts = {
            frictionAir: 0.005,
            slop: 0.01,
            density: 0.0018 + (isJoker ? 1 : tier) * 0.00035,
            fruitTier: isJoker ? -1 : tier,
            spawnTime: performance.now()
        };

        const body = isJarBox
            ? Matter.Bodies.rectangle(clampedX, clampedY, halfW * 2, halfH * 2, Object.assign({}, commonOpts, {
                chamfer: { radius: Math.round(radius * 0.36) },
                restitution: 0.08, friction: 0.04, frictionStatic: 0.06
            }))
            : Matter.Bodies.circle(clampedX, clampedY, radius, Object.assign({}, commonOpts, {
                restitution: 0.14, friction: 0.025, frictionStatic: 0.035
            }));

        body.isJarBox = isJarBox;
        body.isJoker = isJoker;
        body.isSugared = !!opts.sugared;
        body.boundHalfW = halfW;
        body.boundHalfH = halfH;
        body.juice = new FruitJuice();
        body.juice.spawnScale = opts.spawnScale !== undefined ? opts.spawnScale : 1.0;
        if (opts.squash) body.juice.triggerSquash(opts.squash);
        return body;
    }

    function getRandomSpawnTier() {
        const weights = (gameMode === 'campaign' && currentLevelObj)
            ? currentLevelObj.spawnWeights
            : [0.42, 0.32, 0.18, 0.08];
        const r = Math.random();
        let acc = 0;
        for (let i = 0; i < weights.length; i++) {
            acc += weights[i];
            if (r <= acc) return i;
        }
        return 0;
    }

    function pickNextFruits() {
        currentTier = nextTier !== undefined ? nextTier : getRandomSpawnTier();
        nextTier = getRandomSpawnTier();
        renderNextPreview();
    }

    function renderNextPreview() {
        const pCanvas = document.getElementById('nextFruitCanvas');
        if (!pCanvas) return;
        const pCtx = pCanvas.getContext('2d');
        pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
        const def = FRUIT_DEFS[nextTier];
        const sprite = window.spriteRenderer.getSprite(nextTier);
        if (sprite && def) {
            const size = Math.min(pCanvas.width * 0.85, def.radius * 1.5);
            pCtx.drawImage(sprite, (pCanvas.width - size) / 2, (pCanvas.height - size) / 2, size, size);
        }
    }

    function dropFruit() {
        if (!canDrop || isGameOver || isPaused) return;
        canDrop = false;
        comboInDrop = 0;
        dropsInRun++;

        if (lastDropX !== null && Math.abs(aimX - lastDropX) <= 16) {
            sameSpotDrops += 1;
        } else {
            sameSpotDrops = 0;
        }
        lastDropX = aimX;

        if (!profile.tutorialDone && dropsInRun >= 2) {
            profile.tutorialDone = true;
            saveField(STORAGE_KEYS.tutorialDone, 'tutorial_done', true);
        }
        updateTutorialOverlay();

        if (gameMode === 'blitz' && !blitzStarted) {
            blitzStarted = true;
        }

        const useJoker = currentIsJoker;
        if (useJoker) {
            currentIsJoker = false;
            profile.jokerCharges = Math.max(0, profile.jokerCharges - 1);
            saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
        } else if (gameMode === 'campaign') {
            movesLeft = Math.max(0, movesLeft - 1);
        }

        const body = createFruitBody(aimX, DROP_Y, currentTier, { spawnScale: 1.0, isJoker: useJoker });
        Matter.World.add(world, body);
        fruits.push(body);
        window.soundEffects.playDrop(2.0);
        updateBoosterUI();
        renderHudModeAndGoals();
        renderPcLiveChain();

        setTimeout(() => {
            if (!isGameOver) {
                if (!useJoker) pickNextFruits();
                canDrop = true;
                if (gameMode === 'campaign' && movesLeft <= 0) {
                    setTimeout(() => {
                        if (!isGameOver && activeScreen === 'game' && movesLeft <= 0 && !areCampaignGoalsMet()) {
                            triggerCampaignFail();
                        }
                    }, 950);
                }
            }
        }, 540);
    }

    // ==================== СТОЛКНОВЕНИЯ, ДЖОКЕР И САХАРНАЯ КОРКА ====================
    function handleCollision(bodyA, bodyB, isStart) {
        if (isStart) {
            const maxSpd = Math.max(bodyA.speed || 0, bodyB.speed || 0);
            if (maxSpd > 1.0) window.soundEffects.playDrop(maxSpd);
            if (maxSpd > 1.2) {
                const sq = Math.min(maxSpd * 0.045, 0.30);
                if (bodyA.juice) bodyA.juice.triggerSquash(sq);
                if (bodyB.juice) bodyB.juice.triggerSquash(sq);
            }
        }

        if (bodyA.isMerging || bodyB.isMerging) return;

        // Перец-Джокер касается любого плода
        if ((bodyA.isJoker || bodyB.isJoker) && (bodyA.fruitTier !== undefined && bodyB.fruitTier !== undefined)) {
            const jokerBody = bodyA.isJoker ? bodyA : bodyB;
            const targetBody = bodyA.isJoker ? bodyB : bodyA;
            if (!targetBody.isJoker) {
                activateJokerOnTarget(jokerBody, targetBody);
                return;
            }
        }

        if (bodyA.fruitTier === undefined || bodyB.fruitTier === undefined) return;
        if (bodyA.isSugared || bodyB.isSugared) return;
        if (bodyA.fruitTier === bodyB.fruitTier && bodyA.fruitTier >= 0) {
            mergeFruits(bodyA, bodyB);
        }
    }

    function activateJokerOnTarget(jokerBody, targetBody) {
        jokerBody.isMerging = true;
        targetBody.isMerging = true;
        const tx = targetBody.position.x;
        const ty = targetBody.position.y;

        Matter.World.remove(world, [jokerBody, targetBody]);
        fruits = fruits.filter((f) => f !== jokerBody && f !== targetBody);
        window.soundEffects.playJoker();
        screenShake.addTrauma(0.55);

        if (targetBody.isSugared) {
            const thawed = createFruitBody(tx, ty, targetBody.fruitTier, { spawnScale: 0.5, squash: 0.25 });
            Matter.World.add(world, thawed);
            fruits.push(thawed);
            particleSys.spawnMergeBurst(tx, ty, '#e0f7fa', 28, 5.5, 50);
            scorePopups.add(tx, ty - 14, 'РАСТОПЛЕНО!', '#b2ebf2', 22);
            return;
        }

        const nextT = Math.min(FRUIT_DEFS.length - 1, targetBody.fruitTier + 1);
        const pts = targetBody.fruitTier === 7 ? 350 : FRUIT_DEFS[nextT].score;
        awardActiveProgress(pts, nextT, tx, ty, true);

        const upgraded = createFruitBody(tx, ty, nextT, { spawnScale: 0.4, squash: 0.26 });
        Matter.World.add(world, upgraded);
        fruits.push(upgraded);
        particleSys.spawnMergeBurst(tx, ty, '#ffca28', 32, 6.0, 62);
        scorePopups.add(tx, ty - 16, 'ДЖОКЕР +1!', '#ffeb3b', 24);
    }

    function meltNearbySugaredFruits(mx, my, mergeRadius) {
        let meltedAny = false;
        for (let i = 0; i < fruits.length; i++) {
            const f = fruits[i];
            if (!f.isSugared || f.isMerging) continue;
            const r = f.circleRadius || f.boundHalfW || 24;
            const dist = Math.hypot(f.position.x - mx, f.position.y - my);
            if (dist <= r + mergeRadius + 24) {
                f.isSugared = false;
                meltedAny = true;
                particleSys.spawnMergeBurst(f.position.x, f.position.y, '#e0f7fa', 22, 4.8, r * 1.4);
                scorePopups.add(f.position.x, f.position.y - 12, 'КОРКА СНЯТА!', '#b2ebf2', 19);
            }
        }
        if (meltedAny) {
            window.soundEffects.playIceBreak();
            if (!profile.sugarHintSeen) {
                profile.sugarHintSeen = true;
                saveField(STORAGE_KEYS.sugarHintSeen, 'sugar_hint_seen', true);
                const hb = document.getElementById('mechanicHintBanner');
                if (hb) hb.classList.add('hidden');
            }
        }
    }

    function mergeFruits(bodyA, bodyB) {
        if (!bodyA || !bodyB || bodyA.isMerging || bodyB.isMerging) return;
        if (bodyA.isSugared || bodyB.isSugared) return;
        if (bodyA.fruitTier < 0 || bodyA.fruitTier !== bodyB.fruitTier) return;

        const tier = bodyA.fruitTier;
        bodyA.isMerging = true;
        bodyB.isMerging = true;
        const midX = (bodyA.position.x + bodyB.position.x) / 2;
        const midY = (bodyA.position.y + bodyB.position.y) / 2;

        if (tier === 7) {
            mergeGoldenJackpots(bodyA, bodyB, midX, midY);
            return;
        }

        const nextT = tier + 1;
        const nextRadius = FRUIT_DEFS[nextT].radius;

        Matter.World.remove(world, [bodyA, bodyB]);
        fruits = fruits.filter((f) => f !== bodyA && f !== bodyB);

        const newBody = createFruitBody(midX, midY, nextT, { spawnScale: 0.35, squash: 0.25 });
        Matter.Body.setVelocity(newBody, { x: (Math.random() - 0.5) * 0.55, y: -0.75 });
        Matter.World.add(world, newBody);
        fruits.push(newBody);

        meltNearbySugaredFruits(midX, midY, nextRadius);
        awardActiveProgress(FRUIT_DEFS[nextT].score, nextT, midX, midY, false);
        renderHudModeAndGoals();
        renderPcLiveChain();
    }

    function awardActiveProgress(basePts, createdTier, x, y, fromJoker) {
        comboInDrop++;
        profile.totalMerges += 1;
        saveField(STORAGE_KEYS.totalMerges, 'total_merges', profile.totalMerges);
        if (comboInDrop > profile.bestCombo) {
            profile.bestCombo = comboInDrop;
            saveField(STORAGE_KEYS.bestCombo, 'best_combo', profile.bestCombo);
        }

        if (profile.unlockedTiers.indexOf(createdTier) === -1) {
            profile.unlockedTiers.push(createdTier);
            profile.unlockedTiers.sort((a, b) => a - b);
            saveField(STORAGE_KEYS.unlockedTiers, 'unlocked_tiers', profile.unlockedTiers);
        }

        const comboMult = Math.min(4, comboInDrop);
        const modeMult = gameMode === 'blitz' ? 2 : 1;
        const totalPts = basePts * comboMult * modeMult;
        addScore(totalPts);

        // Опыт дачника начисляется строго за активные слияния (п. 4.2.12)
        profile.xp += Math.max(2, Math.round(totalPts * 0.15));
        saveField(STORAGE_KEYS.xp, 'xp', profile.xp);

        // Монеты за комбо и крупные плоды (учитывая улучшение «Золотой подсолнух»)
        let earnedCoins = comboInDrop >= 2 ? comboInDrop * 2 : (createdTier >= 4 ? createdTier - 2 : 0);
        if (earnedCoins > 0) {
            const coinMult = 1 + (profile.upgrades.coin_bonus || 0) * 0.25;
            earnedCoins = Math.round(earnedCoins * coinMult);
            profile.coins += earnedCoins;
            saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
            renderMenuUI();
        }

        // Шкала «Азарт закрутки» с анти-спамом и растущим порогом (п. 5.1.5.2)
        const spamFactor = sameSpotDrops >= 3 ? 0.25 : 1.0;
        const baseHeat = (comboInDrop >= 2 || createdTier >= 4) ? 22 : (createdTier >= 2 ? 10 : 6);
        const heatNeed = JOKER_HEAT_THRESHOLDS[Math.min(JOKER_HEAT_THRESHOLDS.length - 1, jokersEarnedInRun)] || 240;
        heatProgress += baseHeat * spamFactor;
        if (heatProgress >= heatNeed) {
            heatProgress = 0;
            if (jokersEarnedInRun < MAX_FREE_JOKERS_PER_RUN) {
                jokersEarnedInRun += 1;
                if (!profile.unlockedBoosters.joker) {
                    profile.unlockedBoosters.joker = true;
                    saveField(STORAGE_KEYS.unlockedBoosters, 'unlocked_boosters', profile.unlockedBoosters);
                }
                profile.jokerCharges += 1;
                saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
                updateBoosterUI();
                scorePopups.add(WIDTH / 2, 130, '+1 ПЕРЕЦ-ДЖОКЕР!', '#ffeb3b', 23);
            } else {
                profile.coins += 15;
                saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                renderMenuUI();
                scorePopups.add(WIDTH / 2, 130, '+15 МОНЕТ!', '#ffd54f', 22);
            }
        }
        updateComboHud();

        recordDailyProgress('merges', 1);
        recordDailyProgress('dailyScore', totalPts);
        if (comboInDrop === 2) recordDailyProgress('combos', 1);
        if (createdTier === 2) recordDailyProgress('apples', 1);
        if (createdTier === 4) recordDailyProgress('zucchinis', 1);
        if (createdTier === 5) recordDailyProgress('pumpkins', 1);
        if (createdTier >= 6) recordDailyProgress('jars', 1);
        reconcileBoosterUnlocks(true);

        if (gameMode === 'blitz' && blitzBonusTimeEarned < BLITZ_MAX_BONUS_TIME) {
            let addSec = 0;
            if (createdTier >= 5) {
                addSec = Math.min(BLITZ_MAX_BONUS_TIME - blitzBonusTimeEarned, 3);
            } else if (comboInDrop === 3) {
                addSec = Math.min(BLITZ_MAX_BONUS_TIME - blitzBonusTimeEarned, blitzBonusTimeEarned >= 20 ? 1 : 2);
            }
            if (addSec > 0) {
                blitzBonusTimeEarned += addSec;
                blitzTimeLeft += addSec;
                scorePopups.add(x, y - 40, `+${addSec} СЕК!`, '#81c784', 19);
            }
        }

        if (!fromJoker) window.soundEffects.playMerge(createdTier);
        const shakeTrauma = [0.08, 0.12, 0.18, 0.28, 0.42, 0.58, 0.82, 1.0][createdTier] || 0.1;
        screenShake.addTrauma(shakeTrauma);

        const label = comboMult >= 2 ? `+${totalPts} (x${comboMult})` : `+${totalPts}`;
        scorePopups.add(x, y - 14, label, FRUIT_DEFS[createdTier].color, createdTier >= 5 ? 26 : 21);
        particleSys.spawnMergeBurst(x, y, FRUIT_DEFS[createdTier].color, createdTier >= 6 ? 34 : 20, 5.4, FRUIT_DEFS[createdTier].radius * 1.4);

        if (createdTier === 5) {
            profile.pumpkinsCrafted += 1;
            saveField(STORAGE_KEYS.pumpkinsCrafted, 'pumpkins_crafted', profile.pumpkinsCrafted);
        } else if (createdTier === 6) {
            profile.totalJars += 1;
            profile.pickleJarsCrafted += 1;
            saveField(STORAGE_KEYS.jarsCount, 'jars_count', profile.totalJars);
            saveField(STORAGE_KEYS.pickleJarsCrafted, 'pickle_jars_crafted', profile.pickleJarsCrafted);
            window.soundEffects.playJarSuccess();
            scorePopups.add(WIDTH / 2, DANGER_Y + 38, 'БАНКА ОГУРЧИКОВ!', '#69f0ae', 25);
        } else if (createdTier === 7) {
            profile.totalJars += 1;
            profile.goldenJarsCrafted += 1;
            saveField(STORAGE_KEYS.jarsCount, 'jars_count', profile.totalJars);
            saveField(STORAGE_KEYS.goldenJarsCrafted, 'golden_jars_crafted', profile.goldenJarsCrafted);
            window.soundEffects.playJackpot();
            scorePopups.add(WIDTH / 2, DANGER_Y + 38, 'ЗОЛОТОЙ МЁД!', '#ffd700', 27);
        }

        // Обновляем цели Кампании
        if (gameMode === 'campaign' && levelGoalsState.length > 0) {
            let changed = false;
            for (let i = 0; i < levelGoalsState.length; i++) {
                if (levelGoalsState[i].tier === createdTier && levelGoalsState[i].current < levelGoalsState[i].target) {
                    levelGoalsState[i].current += 1;
                    changed = true;
                }
            }
            if (changed && areCampaignGoalsMet() && !isGameOver) {
                setTimeout(() => {
                    if (!isGameOver && activeScreen === 'game' && areCampaignGoalsMet()) {
                        triggerCampaignWin();
                    }
                }, 480);
            }
        }
    }

    function mergeGoldenJackpots(bodyA, bodyB, x, y) {
        addScore(1000);
        profile.coins += 25;
        saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
        window.soundEffects.playJackpot();
        screenShake.addTrauma(1.0);
        scorePopups.add(x, y - 24, '+1000 МЕГА-УРОЖАЙ!', '#ffd700', 30);
        particleSys.spawnMergeBurst(x, y, '#ffd700', 60, 7.2, 110);
        Matter.World.remove(world, [bodyA, bodyB]);
        fruits = fruits.filter((f) => f !== bodyA && f !== bodyB);
        renderMenuUI();
    }

    function areCampaignGoalsMet() {
        if (!levelGoalsState.length) return false;
        for (let i = 0; i < levelGoalsState.length; i++) {
            if (levelGoalsState[i].current < levelGoalsState[i].target) return false;
        }
        return true;
    }

    function addScore(pts) {
        score += pts;
        if (score > profile.highScore) {
            profile.highScore = score;
            saveField(STORAGE_KEYS.highScore, 'high_score', profile.highScore);
        }
        if (gameMode === 'blitz' && score > profile.blitzHighScore) {
            profile.blitzHighScore = score;
            saveField(STORAGE_KEYS.blitzHighScore, 'blitz_high_score', profile.blitzHighScore);
        }
        updateScoreDisplays();
    }

    function updateScoreDisplays() {
        const sc = document.getElementById('scoreValue');
        const bs = document.getElementById('bestValue');
        const gc = document.getElementById('gameCoinsVal');
        if (sc) sc.textContent = score;
        if (bs) bs.textContent = gameMode === 'blitz' ? profile.blitzHighScore : profile.highScore;
        if (gc) gc.textContent = profile.coins;
    }

    // ==================== ФИЗИКА БЛИЗОСТИ И ОПАСНОСТИ ====================
    function pointToSegmentDist(px, py, ax, ay, bx, by) {
        const vx = bx - ax;
        const vy = by - ay;
        const lenSq = vx * vx + vy * vy;
        const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq)) : 0;
        return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
    }

    function polygonSurfaceGap(vertsA, vertsB) {
        for (let i = 0; i < vertsA.length; i++) {
            if (Matter.Vertices.contains(vertsB, vertsA[i])) return 0;
        }
        for (let i = 0; i < vertsB.length; i++) {
            if (Matter.Vertices.contains(vertsA, vertsB[i])) return 0;
        }
        let minDist = Infinity;
        for (let i = 0; i < vertsA.length; i++) {
            const p = vertsA[i];
            for (let j = 0; j < vertsB.length; j++) {
                const b1 = vertsB[j];
                const b2 = vertsB[(j + 1) % vertsB.length];
                const d = pointToSegmentDist(p.x, p.y, b1.x, b1.y, b2.x, b2.y);
                if (d < minDist) minDist = d;
            }
        }
        return minDist;
    }

    function checkProximityMerges() {
        for (let i = 0; i < fruits.length; i++) {
            const fA = fruits[i];
            if (!fA || fA.isMerging || fA.isJoker || fA.isSugared) continue;
            for (let j = i + 1; j < fruits.length; j++) {
                const fB = fruits[j];
                if (!fB || fB.isMerging || fB.isJoker || fB.isSugared) continue;
                if (fA.fruitTier !== fB.fruitTier) continue;

                const dx = fB.position.x - fA.position.x;
                const dy = fB.position.y - fA.position.y;
                const dist = Math.hypot(dx, dy);

                if (fA.isJarBox && fB.isJarBox) {
                    const gap = polygonSurfaceGap(fA.vertices, fB.vertices);
                    if (gap <= 3.5) {
                        mergeFruits(fA, fB);
                        break;
                    }
                } else {
                    const touchDist = fA.circleRadius + fB.circleRadius;
                    if (dist <= touchDist + 3.0) {
                        mergeFruits(fA, fB);
                        break;
                    } else if (dist < touchDist + 8.5 && dist > 0.001) {
                        const pull = 0.00018 * (fA.mass + fB.mass);
                        Matter.Body.applyForce(fA, fA.position, { x: (dx / dist) * pull, y: (dy / dist) * pull });
                        Matter.Body.applyForce(fB, fB.position, { x: (-dx / dist) * pull, y: (-dy / dist) * pull });
                    }
                }
            }
        }
    }

    function update(dt) {
        physicsAccumulator += Math.min(dt, 0.05);
        let substeps = 0;
        while (physicsAccumulator >= FIXED_PHYSICS_STEP && substeps < 6) {
            Matter.Engine.update(engine, FIXED_PHYSICS_STEP * 1000);
            physicsAccumulator -= FIXED_PHYSICS_STEP;
            substeps++;
        }

        checkProximityMerges();

        const now = performance.now();
        for (let i = 0; i < fruits.length; i++) {
            if (fruits[i].juice) fruits[i].juice.update(dt);
        }
        screenShake.update(dt);

        if (heatProgress > 0) {
            heatProgress = Math.max(0, heatProgress - 7.5 * dt);
            updateComboHud();
        }

        if (gameMode === 'blitz' && blitzStarted) {
            blitzTimeLeft = Math.max(0, blitzTimeLeft - dt);
            renderHudModeAndGoals();
            if (blitzTimeLeft <= 0) {
                triggerGameOver();
                return;
            }
        }

        let hasOverflow = false;
        for (let i = 0; i < fruits.length; i++) {
            const f = fruits[i];
            if (now - f.spawnTime < 1200) continue;
            const topEdge = f.bounds ? f.bounds.min.y : (f.position.y - f.circleRadius);
            if (topEdge < DANGER_Y && f.speed < 1.0) {
                hasOverflow = true;
                break;
            }
        }

        const dangerBannerEl = document.getElementById('dangerBanner');
        const dangerProgressEl = document.getElementById('dangerProgress');

        if (hasOverflow) {
            dangerTime += dt;
            isDangerActive = true;
            window.soundEffects.playDangerTick();
            if (dangerBannerEl) {
                dangerBannerEl.classList.remove('hidden');
                const secEl = dangerBannerEl.querySelector('.timer-sec');
                if (secEl) secEl.textContent = `${Math.max(0, DANGER_MAX_TIME - dangerTime).toFixed(1)}с`;
            }
            if (dangerProgressEl) dangerProgressEl.style.width = `${Math.min(100, (dangerTime / DANGER_MAX_TIME) * 100)}%`;
            if (dangerTime >= DANGER_MAX_TIME) triggerGameOver();
        } else if (dangerTime > 0) {
            dangerTime = Math.max(0, dangerTime - dt * 2.5);
            if (dangerProgressEl) dangerProgressEl.style.width = `${(dangerTime / DANGER_MAX_TIME) * 100}%`;
        } else {
            isDangerActive = false;
            if (dangerBannerEl) dangerBannerEl.classList.add('hidden');
        }
    }

    // ==================== ОТРИСОВКА КАНВАСА ====================
    function render(dt) {
        ctx.clearRect(0, 0, WIDTH, HEIGHT);
        ctx.save();
        screenShake.apply(ctx);

        drawCellarInterior();
        drawAimingGuide();
        drawJarBodyBack();
        drawDangerLine();
        drawFruits();
        drawJarBodyFront();
        if (lidSealAnim) drawLidSealOverlay(dt);
        drawCurrentDroppingFruit();
        particleSys.updateAndDraw(ctx, dt);
        scorePopups.updateAndDraw(ctx);

        ctx.restore();
    }

    function drawLidSealOverlay(dt) {
        if (!lidSealAnim) return;
        lidSealAnim.progress = Math.min(1, lidSealAnim.progress + dt * 2.4);
        const t = lidSealAnim.progress;
        const ease = 1 - Math.pow(1 - t, 3);
        const bounce = t > 0.72 ? Math.sin((t - 0.72) * Math.PI * 3.5) * 4 * (1 - t) * 3 : 0;
        const lidW = (JAR_RIGHT - JAR_LEFT) + 18;
        const lidH = 26;
        const targetY = JAR_TOP - 8;
        const startY = JAR_TOP - 58;
        const curY = startY + (targetY - startY) * ease + bounce;

        ctx.save();
        ctx.translate(WIDTH / 2, curY);
        const grad = ctx.createLinearGradient(0, -lidH / 2, 0, lidH / 2);
        grad.addColorStop(0, '#ef5350');
        grad.addColorStop(0.55, '#c62828');
        grad.addColorStop(1, '#8e0000');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-lidW / 2, -lidH / 2, lidW, lidH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 236, 179, 0.55)';
        ctx.lineWidth = 2;
        for (let rx = -lidW / 2 + 22; rx <= lidW / 2 - 22; rx += 22) {
            ctx.beginPath();
            ctx.moveTo(rx, -lidH / 2 + 5);
            ctx.lineTo(rx, lidH / 2 - 5);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawCellarInterior() {
        const theme = getActiveThemeDef();
        const woodGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        woodGrad.addColorStop(0, theme.woodTop);
        woodGrad.addColorStop(0.55, theme.woodMid);
        woodGrad.addColorStop(1, theme.woodBottom);
        ctx.fillStyle = woodGrad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Вертикальная деревянная вагонка веранды
        for (let x = 36; x < WIDTH; x += 64) {
            ctx.strokeStyle = theme.plankStroke || 'rgba(20, 8, 2, 0.2)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, JAR_BOTTOM - 22);
            ctx.stroke();
        }

        // Полка на заднем плане с декоративными силуэтами заготовок
        ctx.fillStyle = 'rgba(110, 62, 28, 0.22)';
        ctx.fillRect(0, 108, WIDTH, 8);
        ctx.fillStyle = 'rgba(255, 250, 235, 0.16)';
        ctx.fillRect(0, 106, WIDTH, 2);

        // Мягкий солнечный луч сверху
        const lightGrad = ctx.createRadialGradient(WIDTH / 2, 48, 30, WIDTH / 2, 235, 360);
        lightGrad.addColorStop(0, 'rgba(255, 252, 224, 0.45)');
        lightGrad.addColorStop(0.6, 'rgba(255, 220, 140, 0.15)');
        lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lightGrad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Скатерть в уютную дачную клетку на столе под банкой
        const tableY = JAR_BOTTOM - 16;
        ctx.fillStyle = 'rgba(125, 68, 32, 0.26)';
        ctx.fillRect(0, tableY, WIDTH, HEIGHT - tableY);
        const clothTop = JAR_BOTTOM + 14;
        ctx.fillStyle = '#fff5e4';
        ctx.fillRect(0, clothTop, WIDTH, HEIGHT - clothTop);
        ctx.fillStyle = 'rgba(211, 47, 47, 0.24)';
        for (let cx = 0; cx < WIDTH; cx += 28) {
            ctx.fillRect(cx, clothTop, 14, HEIGHT - clothTop);
        }
        for (let cy = clothTop; cy < HEIGHT; cy += 22) {
            ctx.fillRect(0, cy, WIDTH, 11);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(0, clothTop, WIDTH, 3);
    }

    function drawJarBodyBack() {
        const theme = getActiveThemeDef();
        const jarW = JAR_RIGHT - JAR_LEFT;
        const jarH = JAR_BOTTOM - JAR_TOP;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(JAR_LEFT, JAR_TOP, jarW, jarH, [10, 10, 36, 36]);
        ctx.fillStyle = theme.jarTint;
        ctx.fill();

        const innerGlow = ctx.createLinearGradient(JAR_LEFT, JAR_TOP, JAR_RIGHT, JAR_TOP);
        innerGlow.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
        innerGlow.addColorStop(0.18, 'rgba(255, 255, 255, 0.04)');
        innerGlow.addColorStop(0.84, 'rgba(255, 255, 255, 0.04)');
        innerGlow.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
        ctx.fillStyle = innerGlow;
        ctx.fill();
        ctx.restore();
    }

    function drawJarBodyFront() {
        const theme = getActiveThemeDef();
        const jarW = JAR_RIGHT - JAR_LEFT;
        const jarH = JAR_BOTTOM - JAR_TOP;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(JAR_LEFT, JAR_TOP, jarW, jarH, [10, 10, 36, 36]);
        ctx.strokeStyle = theme.jarStroke || 'rgba(255, 255, 255, 0.48)';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Левый и правый стеклянные блики 3D-банки
        ctx.beginPath();
        ctx.moveTo(JAR_LEFT + 9, JAR_TOP + 24);
        ctx.lineTo(JAR_LEFT + 9, JAR_BOTTOM - 36);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(JAR_RIGHT - 9, JAR_TOP + 34);
        ctx.lineTo(JAR_RIGHT - 9, JAR_BOTTOM - 46);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Резьбовое стеклянное горлышко
        ctx.beginPath();
        ctx.ellipse(WIDTH / 2, JAR_TOP, jarW / 2 + 5, 10.5, 0, 0, Math.PI * 2);
        ctx.strokeStyle = theme.jarStroke || 'rgba(255, 255, 255, 0.68)';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(WIDTH / 2, JAR_TOP + 8, jarW / 2 + 1, 7.5, 0, 0, Math.PI);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Деревянная подставка с фаской
        ctx.fillStyle = theme.jarRim;
        ctx.beginPath();
        ctx.roundRect(JAR_LEFT - 12, JAR_BOTTOM + 1, jarW + 24, 16, 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 240, 200, 0.32)';
        ctx.fillRect(JAR_LEFT - 8, JAR_BOTTOM + 2, jarW + 16, 3);
        ctx.restore();
    }

    function drawDangerLine() {
        const theme = getActiveThemeDef();
        ctx.save();
        ctx.setLineDash([8, 6]);
        const pulse = isDangerActive ? 0.75 + Math.sin(performance.now() * 0.01) * 0.25 : 0.65;
        ctx.strokeStyle = isDangerActive ? `rgba(211, 47, 47, ${pulse})` : (theme.dangerIdle || 'rgba(160, 90, 20, 0.6)');
        ctx.lineWidth = isDangerActive ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(JAR_LEFT + 10, DANGER_Y);
        ctx.lineTo(JAR_RIGHT - 10, DANGER_Y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = isDangerActive ? (theme.dangerText || '#ff5252') : (theme.dangerIdle || '#ffe082');
        ctx.font = '800 11.5px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('КРАЙ БАНКИ', JAR_RIGHT - 15, DANGER_Y - 6);
        ctx.restore();
    }

    function drawAimingGuide() {
        if (!canDrop || isGameOver || isScoopMode) return;
        const radius = currentIsJoker ? window.spriteRenderer.jokerRadius : FRUIT_DEFS[currentTier].radius;
        const curX = Math.min(Math.max(aimX, JAR_LEFT + radius + 2), JAR_RIGHT - radius - 2);
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = currentIsJoker ? 'rgba(230, 81, 0, 0.80)' : 'rgba(93, 54, 32, 0.42)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(curX, DROP_Y + radius + 4);
        ctx.lineTo(curX, JAR_BOTTOM - 10);
        ctx.stroke();
        ctx.restore();
    }

    function drawCurrentDroppingFruit() {
        if (!canDrop || isGameOver) return;
        const radius = currentIsJoker ? window.spriteRenderer.jokerRadius : FRUIT_DEFS[currentTier].radius;
        const curX = Math.min(Math.max(aimX, JAR_LEFT + radius + 2), JAR_RIGHT - radius - 2);
        const bobY = DROP_Y + Math.sin(performance.now() * 0.005) * 3;
        const sprite = currentIsJoker ? window.spriteRenderer.getJokerSprite() : window.spriteRenderer.getSprite(currentTier);
        if (sprite) {
            ctx.save();
            if (isScoopMode) ctx.globalAlpha = 0.4;
            const drawSize = radius * 2.4;
            ctx.drawImage(sprite, curX - drawSize / 2, bobY - drawSize / 2, drawSize, drawSize);
            ctx.restore();
        }
    }

    function drawFruits() {
        for (let i = 0; i < fruits.length; i++) {
            const body = fruits[i];
            const sprite = body.isJoker ? window.spriteRenderer.getJokerSprite() : window.spriteRenderer.getSprite(body.fruitTier);
            if (!sprite) continue;
            const r = body.isJoker ? window.spriteRenderer.jokerRadius : FRUIT_DEFS[body.fruitTier].radius;

            ctx.save();
            ctx.translate(body.position.x, body.position.y);

            if (isScoopMode && !body.isJoker) {
                ctx.save();
                ctx.setLineDash([5, 4]);
                ctx.strokeStyle = 'rgba(255, 213, 79, 0.85)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            ctx.rotate(body.angle);
            if (body.juice) {
                const s = body.juice.spawnScale;
                ctx.scale(body.juice.scaleX * s, body.juice.scaleY * s);
            }

            const drawSize = r * 2.4;
            ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

            // Сахарная корка на засахаренных плодах
            if (body.isSugared) {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(224, 247, 250, 0.42)';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.6;
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(-r * 0.45, -r * 0.25);
                ctx.lineTo(r * 0.45, r * 0.25);
                ctx.moveTo(-r * 0.25, r * 0.45);
                ctx.lineTo(r * 0.35, -r * 0.35);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            ctx.restore();
        }
    }

    // ==================== БУСТЕРЫ И ИНТЕРФЕЙС В ИГРЕ ====================
    function updateBoosterUI() {
        const scoopBtn = document.getElementById('scoopBtn');
        const scoopBadge = document.getElementById('scoopBadge');
        const shakeBtn = document.getElementById('shakeBtn');
        const shakeBadge = document.getElementById('shakeBadge');
        const jokerBtn = document.getElementById('jokerBtn');
        const jokerBadge = document.getElementById('jokerBadge');
        const scoopBanner = document.getElementById('scoopBanner');
        const jokerBanner = document.getElementById('jokerBanner');

        if (scoopBtn && scoopBadge) {
            scoopBtn.classList.toggle('active', isScoopMode);
            scoopBtn.classList.toggle('ad-ready', profile.scoopCharges <= 0 && !isScoopMode);
            scoopBadge.innerHTML = profile.scoopCharges > 0 ? String(profile.scoopCharges) : SVG_VIDEO_BADGE;
        }
        if (shakeBtn && shakeBadge) {
            const shakeLocked = !(profile.unlockedBoosters && profile.unlockedBoosters.shake);
            shakeBtn.classList.toggle('locked', shakeLocked);
            shakeBtn.classList.toggle('ad-ready', !shakeLocked && profile.shakeCharges <= 0);
            shakeBadge.innerHTML = shakeLocked
                ? 'Заказ 2'
                : (profile.shakeCharges > 0 ? String(profile.shakeCharges) : SVG_VIDEO_BADGE);
        }
        if (jokerBtn && jokerBadge) {
            const jokerLocked = !(profile.unlockedBoosters && profile.unlockedBoosters.joker);
            jokerBtn.classList.toggle('locked', jokerLocked);
            jokerBtn.classList.toggle('active', !jokerLocked && currentIsJoker);
            jokerBtn.classList.toggle('ad-ready', !jokerLocked && profile.jokerCharges <= 0 && !currentIsJoker);
            jokerBadge.innerHTML = jokerLocked
                ? 'Заказ 3'
                : (profile.jokerCharges > 0 ? String(profile.jokerCharges) : SVG_VIDEO_BADGE);
        }
        if (scoopBanner) scoopBanner.classList.toggle('hidden', !isScoopMode);
        if (jokerBanner) jokerBanner.classList.toggle('hidden', !currentIsJoker);
        if (canvas) canvas.classList.toggle('scoop-mode', isScoopMode);
    }

    function activateScoopMode() {
        if (isGameOver || isPaused) return;
        window.soundEffects.init();
        window.soundEffects.startAmbientMusic();
        if (isScoopMode) {
            isScoopMode = false;
            updateBoosterUI();
            return;
        }
        if (profile.scoopCharges <= 0) {
            const grant = () => {
                profile.scoopCharges += 1;
                saveField(STORAGE_KEYS.scoopCharges, 'scoop_charges', profile.scoopCharges);
                updateBoosterUI();
                window.soundEffects.playJarSuccess();
            };
            if (bridge) bridge.showRewardedAd(grant);
            else grant();
            return;
        }
        if (fruits.length === 0) {
            if (bridge) bridge.showToast('В банке пока нет плодов!', true);
            return;
        }
        currentIsJoker = false;
        isScoopMode = true;
        window.soundEffects.playClick();
        updateBoosterUI();
    }

    function activateShakeBooster() {
        if (isGameOver || isPaused) return;
        if (!(profile.unlockedBoosters && profile.unlockedBoosters.shake)) {
            window.soundEffects.playClick();
            if (bridge) bridge.showToast('Встряска откроется после Заказа №1 или 180 очков!');
            return;
        }
        window.soundEffects.init();
        window.soundEffects.startAmbientMusic();
        if (profile.shakeCharges <= 0) {
            const grant = () => {
                profile.shakeCharges += 1;
                saveField(STORAGE_KEYS.shakeCharges, 'shake_charges', profile.shakeCharges);
                updateBoosterUI();
                window.soundEffects.playJarSuccess();
            };
            if (bridge) bridge.showRewardedAd(grant);
            else grant();
            return;
        }
        if (fruits.length === 0) {
            if (bridge) bridge.showToast('В банке пока нет плодов!', true);
            return;
        }
        profile.shakeCharges = Math.max(0, profile.shakeCharges - 1);
        saveField(STORAGE_KEYS.shakeCharges, 'shake_charges', profile.shakeCharges);
        isScoopMode = false;
        updateBoosterUI();

        const now = performance.now();
        for (let i = 0; i < fruits.length; i++) {
            const b = fruits[i];
            Matter.Body.setVelocity(b, { x: (Math.random() - 0.5) * 8.0, y: -(2.2 + Math.random() * 2.8) });
            Matter.Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.2);
            b.spawnTime = Math.max(b.spawnTime || 0, now - 400);
            if (b.juice) b.juice.triggerSquash(0.24);
        }
        screenShake.addTrauma(0.85);
        window.soundEffects.playJarShake();
        scorePopups.add(WIDTH / 2, 210, 'ТРЯСЁМ БАНКУ!', '#ffe082', 23);
    }

    function activateJokerBooster() {
        if (isGameOver || isPaused) return;
        if (!(profile.unlockedBoosters && profile.unlockedBoosters.joker)) {
            window.soundEffects.playClick();
            if (bridge) bridge.showToast('Перец-Джокер откроется после Заказа №2 или 400 очков!');
            return;
        }
        window.soundEffects.init();
        window.soundEffects.startAmbientMusic();
        if (currentIsJoker) {
            currentIsJoker = false;
            updateBoosterUI();
            return;
        }
        if (profile.jokerCharges <= 0) {
            const grant = () => {
                profile.jokerCharges += 1;
                saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
                updateBoosterUI();
                window.soundEffects.playJarSuccess();
            };
            if (bridge) bridge.showRewardedAd(grant);
            else grant();
            return;
        }
        isScoopMode = false;
        currentIsJoker = true;
        window.soundEffects.playClick();
        updateBoosterUI();
    }

    function findFruitAtPoint(x, y) {
        let best = null;
        let bestDist = Infinity;
        for (let i = 0; i < fruits.length; i++) {
            const f = fruits[i];
            if (f.isJoker) continue;
            const dist = Math.hypot(f.position.x - x, f.position.y - y);
            const hitRadius = (f.circleRadius || f.boundHalfW) + 14;
            if (dist <= hitRadius && dist < bestDist) {
                best = f;
                bestDist = dist;
            }
        }
        return best;
    }

    function scoopFruit(targetBody) {
        if (!targetBody) return;
        Matter.World.remove(world, targetBody);
        fruits = fruits.filter((f) => f !== targetBody);
        particleSys.spawnMergeBurst(targetBody.position.x, targetBody.position.y, '#ffd54f', 22, 5.0, 44);
        scorePopups.add(targetBody.position.x, targetBody.position.y - 12, 'УБРАНО!', '#ffd54f', 20);
        window.soundEffects.playScoop();
        profile.scoopCharges = Math.max(0, profile.scoopCharges - 1);
        saveField(STORAGE_KEYS.scoopCharges, 'scoop_charges', profile.scoopCharges);
        isScoopMode = false;
        dangerTime = Math.max(0, dangerTime - 1.2);
        updateBoosterUI();
    }

    // ==================== HUD РЕЖИМОВ И ЖИВАЯ ПАНЕЛЬ ====================
    function renderHudModeAndGoals() {
        const pcLabel = document.getElementById('pcModeLabel');
        const pcTitle = document.getElementById('pcLevelTitle');
        const pcGoals = document.getElementById('pcGoalsList');
        const pcMovesRow = document.getElementById('pcMovesRow');
        const pcMovesVal = document.getElementById('pcMovesVal');
        const pcTimerRow = document.getElementById('pcTimerRow');
        const pcTimerVal = document.getElementById('pcTimerVal');

        const mobGoals = document.getElementById('mobileGoalsWrap');
        const mobMoves = document.getElementById('mobileMovesChip');
        const mobTimer = document.getElementById('mobileTimerChip');

        if (gameMode === 'campaign' && currentLevelObj) {
            if (pcLabel) pcLabel.textContent = `Заказ №${currentLevelObj.id} • ${currentLevelObj.season}`;
            if (pcTitle) pcTitle.textContent = currentLevelObj.title;
            if (pcMovesRow) pcMovesRow.classList.remove('hidden');
            if (pcMovesVal) pcMovesVal.textContent = String(movesLeft);
            if (pcTimerRow) pcTimerRow.classList.add('hidden');
            if (mobMoves) { mobMoves.classList.remove('hidden'); mobMoves.textContent = `Ходы: ${movesLeft}`; }
            if (mobTimer) mobTimer.classList.add('hidden');
        } else if (gameMode === 'blitz') {
            if (pcLabel) pcLabel.textContent = 'На время • Очки x2';
            if (pcTitle) pcTitle.textContent = 'Горячая закрутка';
            if (pcMovesRow) pcMovesRow.classList.add('hidden');
            if (pcTimerRow) pcTimerRow.classList.remove('hidden');
            const sec = Math.ceil(blitzTimeLeft);
            const timerLabel = blitzStarted ? `${sec}с` : `${sec}с (пауза)`;
            if (pcTimerVal) pcTimerVal.textContent = timerLabel;
            if (mobMoves) mobMoves.classList.add('hidden');
            if (mobTimer) {
                mobTimer.classList.remove('hidden');
                mobTimer.textContent = blitzStarted ? `${sec}с` : `${sec}с (пауза)`;
            }
        } else {
            if (pcLabel) pcLabel.textContent = 'Классика';
            if (pcTitle) pcTitle.textContent = 'Свободный погребок';
            if (pcMovesRow) pcMovesRow.classList.add('hidden');
            if (pcTimerRow) pcTimerRow.classList.add('hidden');
            if (mobMoves) mobMoves.classList.add('hidden');
            if (mobTimer) mobTimer.classList.add('hidden');
        }

        if (pcGoals) {
            pcGoals.innerHTML = '';
            if (gameMode === 'campaign') {
                levelGoalsState.forEach((g) => {
                    const def = FRUIT_DEFS[g.tier];
                    const row = document.createElement('div');
                    row.className = 'goal-row' + (g.current >= g.target ? ' done' : '');
                    const cv = document.createElement('canvas');
                    cv.width = 32;
                    cv.height = 32;
                    const sp = window.spriteRenderer.getSprite(g.tier);
                    if (sp) cv.getContext('2d').drawImage(sp, 2, 2, 28, 28);
                    row.appendChild(cv);
                    const nameSpan = document.createElement('span');
                    nameSpan.className = 'goal-name';
                    nameSpan.textContent = def.name;
                    const cntSpan = document.createElement('span');
                    cntSpan.className = 'goal-count';
                    cntSpan.textContent = `${Math.min(g.current, g.target)}/${g.target}`;
                    row.appendChild(nameSpan);
                    row.appendChild(cntSpan);
                    pcGoals.appendChild(row);
                });
            } else {
                const p = document.createElement('p');
                p.style.fontSize = '12.5px';
                p.style.fontWeight = '700';
                p.style.color = '#6e4f3f';
                p.textContent = gameMode === 'blitz'
                    ? 'Соединяйте плоды на скорость: комбо x3+ и крупные плоды дают бонус времени (до +35с)!'
                    : 'Соединяйте плоды до Золотого мёда и заполняйте шкалу азарта ради Перца-Джокера!';
                pcGoals.appendChild(p);
            }
        }

        if (mobGoals) {
            mobGoals.innerHTML = '';
            if (gameMode === 'campaign') {
                levelGoalsState.forEach((g) => {
                    const chip = document.createElement('div');
                    chip.className = 'm-goal-chip' + (g.current >= g.target ? ' done' : '');
                    const cv = document.createElement('canvas');
                    cv.width = 22;
                    cv.height = 22;
                    const sp = window.spriteRenderer.getSprite(g.tier);
                    if (sp) cv.getContext('2d').drawImage(sp, 1, 1, 20, 20);
                    chip.appendChild(cv);
                    const t = document.createElement('span');
                    t.textContent = `${Math.min(g.current, g.target)}/${g.target}`;
                    chip.appendChild(t);
                    mobGoals.appendChild(chip);
                });
            } else {
                const tag = document.createElement('span');
                tag.className = 'hud-chip';
                tag.textContent = gameMode === 'blitz' ? 'Блиц x2' : 'Свободный';
                mobGoals.appendChild(tag);
            }
        }
    }

    function updateComboHud() {
        const multEl = document.getElementById('pcComboMultiplier');
        const fillEl = document.getElementById('pcHeatFill');
        const mobCombo = document.getElementById('mobileComboChip');
        const heatNeed = JOKER_HEAT_THRESHOLDS[Math.min(JOKER_HEAT_THRESHOLDS.length - 1, jokersEarnedInRun)] || 240;
        const multText = `x${Math.max(1, Math.min(4, comboInDrop || 1))}`;
        if (multEl) multEl.textContent = multText;
        if (fillEl) fillEl.style.width = `${Math.min(100, Math.round((heatProgress / heatNeed) * 100))}%`;
        if (mobCombo) mobCombo.textContent = `Комбо ${multText}`;
    }

    function renderPcLiveChain() {
        const list = document.getElementById('pcLiveChain');
        if (!list) return;
        const presentSet = new Set();
        fruits.forEach((f) => { if (f.fruitTier >= 0) presentSet.add(f.fruitTier); });

        list.innerHTML = '';
        FRUIT_DEFS.forEach((def) => {
            const row = document.createElement('div');
            row.className = 'chain-item' + (presentSet.has(def.id) ? ' in-jar' : '');
            const cv = document.createElement('canvas');
            cv.width = 32;
            cv.height = 32;
            const sp = window.spriteRenderer.getSprite(def.id);
            if (sp) cv.getContext('2d').drawImage(sp, 2, 2, 28, 28);
            row.appendChild(cv);
            const nameEl = document.createElement('span');
            nameEl.className = 'chain-item-name';
            nameEl.textContent = def.name;
            const ptsEl = document.createElement('span');
            ptsEl.className = 'chain-item-pts';
            ptsEl.textContent = `+${def.score}`;
            row.appendChild(nameEl);
            row.appendChild(ptsEl);
            list.appendChild(row);
        });
    }

    function updateTutorialOverlay() {
        const hint = document.getElementById('tutorialHint');
        if (!hint) return;
        const shouldShow = !profile.tutorialDone && dropsInRun < 2 && activeScreen === 'game' && !isGameOver;
        hint.classList.toggle('hidden', !shouldShow);
    }

    // ==================== ФИНАЛ РАУНДА, ОТКРЫТКА И СПАСЕНИЕ ====================
    function triggerCampaignWin() {
        isGameOver = true;
        canDrop = false;
        isScoopMode = false;
        isAiming = false;
        updateBoosterUI();
        window.soundEffects.playLevelWin();

        const lvl = currentLevelObj;
        const ratio = lvl.movesLimit > 0 ? movesLeft / lvl.movesLimit : 0;
        const stars = ratio >= 0.25 ? 3 : (ratio >= 0.1 ? 2 : 1);
        const alreadyDone = !!profile.completedLevels[String(lvl.id)];
        const reward = alreadyDone ? Math.round(lvl.rewardCoins * 0.4) : lvl.rewardCoins;

        profile.coins += reward;
        saveField(STORAGE_KEYS.coins, 'coins', profile.coins);

        const prevStars = (profile.completedLevels[String(lvl.id)] && profile.completedLevels[String(lvl.id)].stars) || 0;
        profile.completedLevels[String(lvl.id)] = { stars: Math.max(prevStars, stars) };
        saveField(STORAGE_KEYS.completedLevels, 'completed_levels', profile.completedLevels);

        recordDailyProgress('ordersWon', 1);
        reconcileBoosterUnlocks(true);

        particleSys.spawnMergeBurst(WIDTH / 2, JAR_TOP + 12, '#ffd700', 40, 6.2, 75);
        scorePopups.add(WIDTH / 2, JAR_TOP + 45, 'ЗАКАТАНО!', '#fffbeb', 28);
        lidSealAnim = { progress: 0 };

        setTimeout(() => {
            if (activeScreen !== 'game') return;
            showEndModal({
                title: `Заказ №${lvl.id} выполнен!`,
                subtitle: `${lvl.title} готов к зиме`,
                stars,
                rewardText: `+${reward} дачных монет`,
                canRescue: false,
                hasNextLevel: lvl.id < window.DachaContent.CAMPAIGN_LEVELS.length
            });
        }, 680);
    }

    function triggerCampaignFail() {
        isGameOver = true;
        window.soundEffects.playGameOver();
        showEndModal({
            title: 'Закончились броски!',
            subtitle: 'Ещё чуть-чуть не хватило до выполнения заказа',
            stars: 0,
            rewardText: '',
            canRescue: !rescueUsedThisRun,
            hasNextLevel: false
        });
    }

    function triggerGameOver() {
        isGameOver = true;
        isScoopMode = false;
        isAiming = false;
        updateBoosterUI();
        window.soundEffects.playGameOver();
        showEndModal({
            title: gameMode === 'blitz' ? 'Время вышло!' : 'Погребок полон!',
            subtitle: 'Отличный урожай собран в кладовую',
            stars: 0,
            rewardText: '',
            canRescue: !rescueUsedThisRun && gameMode !== 'blitz' && fruits.length > 0,
            hasNextLevel: false
        });
    }

    function showEndModal(opts) {
        const modal = document.getElementById('gameOverModal');
        const titleEl = document.getElementById('endModalTitle');
        const subEl = document.getElementById('endModalSubtitle');
        const starsEl = document.getElementById('endStarsRow');
        const scoreEl = document.getElementById('finalScoreVal');
        const bestEl = document.getElementById('finalBestVal');
        const rewEl = document.getElementById('endRewardRow');
        const nextBtn = document.getElementById('nextLevelBtn');
        const rescueBtn = document.getElementById('rescueBtn');

        const modeBest = gameMode === 'blitz' ? profile.blitzHighScore : profile.highScore;
        if (titleEl) titleEl.textContent = opts.title;
        if (subEl) subEl.textContent = opts.subtitle;
        if (scoreEl) scoreEl.textContent = String(score);
        if (bestEl) bestEl.textContent = String(modeBest);

        if (starsEl) {
            if (opts.stars > 0) {
                starsEl.textContent = '★'.repeat(opts.stars) + '☆'.repeat(3 - opts.stars);
                starsEl.classList.remove('hidden');
            } else {
                starsEl.classList.add('hidden');
            }
        }
        if (rewEl) {
            if (opts.rewardText) {
                rewEl.textContent = opts.rewardText;
                rewEl.classList.remove('hidden');
            } else {
                rewEl.classList.add('hidden');
            }
        }
        if (nextBtn) nextBtn.classList.toggle('hidden', !opts.hasNextLevel);
        if (rescueBtn) rescueBtn.classList.toggle('hidden', !opts.canRescue);

        renderMenuUI();
        if (modal) modal.classList.remove('hidden');
    }

    function rescueHarvest() {
        if (rescueUsedThisRun) return;
        rescueUsedThisRun = true;

        if (gameMode === 'campaign' && movesLeft <= 0) {
            movesLeft += 10;
        } else {
            const sorted = fruits.slice().sort((a, b) => a.bounds.min.y - b.bounds.min.y);
            const removeCount = Math.min(sorted.length, Math.max(1, Math.ceil(sorted.length * 0.35)));
            const toRemove = sorted.slice(0, removeCount);
            if (toRemove.length > 0) {
                Matter.World.remove(world, toRemove);
                const rSet = new Set(toRemove);
                fruits = fruits.filter((f) => !rSet.has(f));
                toRemove.forEach((b) => {
                    particleSys.spawnMergeBurst(b.position.x, b.position.y, '#ffe082', 14, 4.4, 34);
                });
            }
        }

        const now = performance.now();
        fruits.forEach((f) => { f.spawnTime = now; });
        dangerTime = 0;
        isDangerActive = false;
        isGameOver = false;
        isPaused = false;
        canDrop = true;

        const modal = document.getElementById('gameOverModal');
        if (modal) modal.classList.add('hidden');
        renderHudModeAndGoals();
        window.soundEffects.playJarSuccess();
    }

    function restartCurrentMode() {
        if (gameMode === 'campaign' && currentLevelObj) startCampaignLevel(currentLevelObj.id);
        else if (gameMode === 'blitz') startBlitzMode();
        else startClassicMode();
    }

    // Графическая Открытка Урожая на Canvas (вместо textarea!)
    function openShareCardModal() {
        window.soundEffects.playClick();
        const modal = document.getElementById('shareModal');
        const cardCanvas = document.getElementById('shareCardCanvas');
        if (!modal || !cardCanvas) return;

        const cctx = cardCanvas.getContext('2d');
        const W = cardCanvas.width;
        const H = cardCanvas.height;

        const grad = cctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#6b3b1e');
        grad.addColorStop(1, '#33190c');
        cctx.fillStyle = grad;
        cctx.fillRect(0, 0, W, H);

        cctx.strokeStyle = '#fbbf24';
        cctx.lineWidth = 4;
        cctx.strokeRect(10, 10, W - 20, H - 20);

        const rank = window.DachaContent.getRank(profile.xp);
        const userName = (bridge && bridge.userProfile) ? bridge.userProfile.firstName : 'Уютный дачник';

        cctx.fillStyle = '#fffbeb';
        cctx.font = '800 22px "Trebuchet MS", sans-serif';
        cctx.textAlign = 'left';
        cctx.fillText('ДАЧНЫЙ ПОГРЕБОК', 28, 46);

        cctx.fillStyle = '#fde68a';
        cctx.font = '700 15px "Segoe UI", sans-serif';
        cctx.fillText(`${userName} • ${rank.title}`, 28, 72);

        cctx.fillStyle = 'rgba(255, 250, 240, 0.14)';
        cctx.beginPath();
        cctx.roundRect(26, 94, 248, 138, 14);
        cctx.fill();

        const overallBest = Math.max(profile.highScore, profile.blitzHighScore);
        cctx.fillStyle = '#fff8e7';
        cctx.font = '700 13px "Segoe UI", sans-serif';
        cctx.fillText('УРОЖАЙ ЗА ПАРТИЮ:', 42, 122);
        cctx.fillStyle = '#fbbf24';
        cctx.font = '900 38px "Trebuchet MS", sans-serif';
        cctx.fillText(`${score || overallBest}`, 42, 165);

        cctx.fillStyle = '#fff8e7';
        cctx.font = '700 14px "Segoe UI", sans-serif';
        cctx.fillText(`Рекорд: ${overallBest} • Банок: ${profile.totalJars}`, 42, 206);

        const goldSprite = window.spriteRenderer.getSprite(7);
        if (goldSprite) {
            cctx.drawImage(goldSprite, 290, 62, 148, 148);
        }

        modal.classList.remove('hidden');
    }

    function generateStoryDataUrl() {
        const sc = document.createElement('canvas');
        sc.width = 540;
        sc.height = 960;
        const sctx = sc.getContext('2d');

        const bgGrad = sctx.createLinearGradient(0, 0, 0, 960);
        bgGrad.addColorStop(0, '#5a2e16');
        bgGrad.addColorStop(0.5, '#3b1c0c');
        bgGrad.addColorStop(1, '#231006');
        sctx.fillStyle = bgGrad;
        sctx.fillRect(0, 0, 540, 960);

        const sun = sctx.createRadialGradient(270, 320, 30, 270, 320, 320);
        sun.addColorStop(0, 'rgba(255, 224, 130, 0.35)');
        sun.addColorStop(1, 'rgba(255, 224, 130, 0)');
        sctx.fillStyle = sun;
        sctx.fillRect(0, 0, 540, 960);

        sctx.strokeStyle = '#fbbf24';
        sctx.lineWidth = 6;
        sctx.strokeRect(20, 20, 500, 920);

        const rank = window.DachaContent.getRank(profile.xp);
        const userName = (bridge && bridge.userProfile) ? bridge.userProfile.firstName : 'Уютный дачник';
        const overallBest = Math.max(profile.highScore, profile.blitzHighScore);

        sctx.textAlign = 'center';
        sctx.fillStyle = '#fffbeb';
        sctx.font = '900 38px "Trebuchet MS", sans-serif';
        sctx.fillText('ДАЧНЫЙ ПОГРЕБОК', 270, 95);
        sctx.fillStyle = '#fde68a';
        sctx.font = '800 20px "Trebuchet MS", sans-serif';
        sctx.fillText('МАСТЕРСКАЯ ЗАКАТОК', 270, 128);

        sctx.fillStyle = 'rgba(255, 248, 225, 0.14)';
        sctx.beginPath();
        sctx.roundRect(70, 154, 400, 48, 24);
        sctx.fill();
        sctx.fillStyle = '#ffffff';
        sctx.font = '800 20px "Segoe UI", sans-serif';
        sctx.fillText(`${userName} • ${rank.title}`, 270, 185);

        const goldSp = window.spriteRenderer.getSprite(7);
        const pickleSp = window.spriteRenderer.getSprite(6);
        const pumpSp = window.spriteRenderer.getSprite(5);
        if (pumpSp) sctx.drawImage(pumpSp, 55, 320, 150, 150);
        if (pickleSp) sctx.drawImage(pickleSp, 335, 310, 155, 155);
        if (goldSp) sctx.drawImage(goldSp, 150, 235, 240, 240);

        sctx.fillStyle = 'rgba(255, 252, 244, 0.95)';
        sctx.beginPath();
        sctx.roundRect(54, 520, 432, 250, 26);
        sctx.fill();
        sctx.strokeStyle = '#d97706';
        sctx.lineWidth = 4;
        sctx.stroke();

        sctx.fillStyle = '#6e4f3f';
        sctx.font = '800 20px "Segoe UI", sans-serif';
        sctx.fillText('УРОЖАЙ ЗА ПАРТИЮ', 270, 570);

        sctx.fillStyle = '#2e170b';
        sctx.font = '900 72px "Trebuchet MS", sans-serif';
        sctx.fillText(String(score || overallBest), 270, 650);

        sctx.fillStyle = '#b45309';
        sctx.font = '800 22px "Segoe UI", sans-serif';
        sctx.fillText(`Рекорд: ${overallBest} • Банок: ${profile.totalJars}`, 270, 718);

        sctx.fillStyle = '#fde68a';
        sctx.font = '800 22px "Trebuchet MS", sans-serif';
        sctx.fillText('Закатай своё золотое варенье!', 270, 865);

        return sc.toDataURL('image/png');
    }

    // ==================== УПРАВЛЕНИЕ И КНОПКИ ====================
    function setupControls() {
        function getCanvasPoint(evt) {
            const rect = canvas.getBoundingClientRect();
            return {
                x: (evt.clientX - rect.left) * (WIDTH / rect.width),
                y: (evt.clientY - rect.top) * (HEIGHT / rect.height)
            };
        }

        canvas.addEventListener('pointermove', (e) => {
            if (isGameOver || isPaused || isScoopMode || activeScreen !== 'game') return;
            aimX = getCanvasPoint(e).x;
        }, { passive: true });

        canvas.addEventListener('pointerdown', (e) => {
            if (isGameOver || isPaused || activeScreen !== 'game') return;
            window.soundEffects.init();
            window.soundEffects.startAmbientMusic();
            const pt = getCanvasPoint(e);
            if (isScoopMode) {
                const hit = findFruitAtPoint(pt.x, pt.y);
                if (hit) scoopFruit(hit);
                return;
            }
            try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
            isAiming = true;
            aimX = pt.x;
        });

        canvas.addEventListener('pointerup', (e) => {
            try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
            if (isScoopMode || !isAiming) return;
            isAiming = false;
            if (!isGameOver && !isPaused && activeScreen === 'game') dropFruit();
        });

        canvas.addEventListener('pointercancel', () => { isAiming = false; });

        // Управление с клавиатуры на ПК
        document.addEventListener('keydown', (e) => {
            if (activeScreen !== 'game' || isPaused || isGameOver) return;
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') {
                aimX = Math.max(JAR_LEFT + 28, aimX - 24);
            } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') {
                aimX = Math.min(JAR_RIGHT - 28, aimX + 24);
            } else if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Enter') {
                e.preventDefault();
                dropFruit();
            }
        });

        // Переключатель режимов и главная кнопка ИГРАТЬ в новом лобби
        document.querySelectorAll('.mode-tab').forEach((btn) => {
            btn.addEventListener('click', () => {
                selectMenuMode(btn.getAttribute('data-mode'));
            });
        });

        const menuPlayBtn = document.getElementById('menuPlayBtn');
        const menuMusicBtn = document.getElementById('menuMusicBtn');
        const showcaseCanvas = document.getElementById('menuShowcaseCanvas');
        const openLvlsBtn = document.getElementById('openLevelsBtn');
        const openQuestsBtn = document.getElementById('openQuestsBtn');
        const openShopBtn = document.getElementById('openShopBtn');
        const openBookBtn = document.getElementById('openBookBtn');
        const openSetBtn = document.getElementById('openSettingsBtn');
        const claimChestBtn = document.getElementById('claimDailyChestBtn');
        const mechHintCloseBtn = document.getElementById('mechanicHintCloseBtn');

        if (menuPlayBtn) {
            menuPlayBtn.addEventListener('click', () => {
                window.soundEffects.init();
                window.soundEffects.setMusicMode(selectedMenuMode);
                window.soundEffects.startAmbientMusic(selectedMenuMode);
                if (selectedMenuMode === 'campaign') startCampaignLevel(getNextCampaignLevelId());
                else if (selectedMenuMode === 'blitz') startBlitzMode();
                else startClassicMode();
            });
        }

        if (menuMusicBtn) {
            menuMusicBtn.addEventListener('click', () => {
                window.soundEffects.toggleMusic();
                syncAudioButtons();
            });
        }

        if (showcaseCanvas) {
            showcaseCanvas.addEventListener('click', () => {
                showcaseBounce = 1.0;
                window.soundEffects.init();
                window.soundEffects.playMerge(Math.floor(Math.random() * 6));
            });
        }

        // Первый клик в главном меню плавно запускает уютную музыку меню
        document.addEventListener('pointerdown', () => {
            window.soundEffects.init();
            if (activeScreen === 'menu') {
                window.soundEffects.startAmbientMusic('menu');
            }
        }, { once: true });
        if (openLvlsBtn) openLvlsBtn.addEventListener('click', openLevelsModal);
        if (openQuestsBtn) openQuestsBtn.addEventListener('click', openQuestsModal);
        if (openShopBtn) openShopBtn.addEventListener('click', openShopModal);
        if (openBookBtn) openBookBtn.addEventListener('click', () => openBookModal('encyclopedia'));
        if (openSetBtn) openSetBtn.addEventListener('click', openSettingsModal);

        if (claimChestBtn) {
            claimChestBtn.addEventListener('click', () => {
                const ds = ensureDailyState();
                const quests = window.DachaContent.getDailyQuests ? window.DachaContent.getDailyQuests(ds.date) : [];
                let doneCount = 0;
                quests.forEach((q) => { if ((ds.stats[q.stat] || 0) >= q.target) doneCount++; });
                if (ds.chestClaimed || !quests.length || doneCount < quests.length) return;

                const chest = window.DachaContent.DAILY_BONUS_CHEST || { rewardCoins: 80, rewardJoker: 1 };
                ds.chestClaimed = true;
                profile.coins += chest.rewardCoins;
                profile.jokerCharges += chest.rewardJoker;
                if (!profile.unlockedBoosters.joker) {
                    profile.unlockedBoosters.joker = true;
                    saveField(STORAGE_KEYS.unlockedBoosters, 'unlocked_boosters', profile.unlockedBoosters);
                }
                saveField(STORAGE_KEYS.dailyState, 'daily_state', ds);
                saveField(STORAGE_KEYS.coins, 'coins', profile.coins);
                saveField(STORAGE_KEYS.jokerCharges, 'joker_charges', profile.jokerCharges);
                window.soundEffects.playJackpot();
                if (bridge) bridge.showToast(`Сундук открыт: +${chest.rewardCoins} монет и +1 Джокер!`);
                updateBoosterUI();
                updateScoreDisplays();
                renderMenuUI();
                renderQuestsContents();
            });
        }

        if (mechHintCloseBtn) {
            mechHintCloseBtn.addEventListener('click', () => {
                profile.sugarHintSeen = true;
                saveField(STORAGE_KEYS.sugarHintSeen, 'sugar_hint_seen', true);
                const hb = document.getElementById('mechanicHintBanner');
                if (hb) hb.classList.add('hidden');
            });
        }

        // Кнопки в шапке и доке игры
        const backBtn = document.getElementById('backToMenuBtn');
        const gameCoinsBtn = document.getElementById('gameCoinsBtn');
        const gameSetBtn = document.getElementById('gameSettingsBtn');
        const musicBtn = document.getElementById('musicBtn');
        const soundBtn = document.getElementById('soundBtn');
        const restartBtn = document.getElementById('restartBtn');
        const ladderBtn = document.getElementById('ladderBtn');

        if (backBtn) backBtn.addEventListener('click', () => { window.soundEffects.playClick(); showScreen('menu'); });
        if (gameCoinsBtn) gameCoinsBtn.addEventListener('click', openShopModal);
        if (gameSetBtn) gameSetBtn.addEventListener('click', openSettingsModal);
        if (musicBtn) musicBtn.addEventListener('click', () => { window.soundEffects.toggleMusic(); syncAudioButtons(); });
        if (soundBtn) soundBtn.addEventListener('click', () => { window.soundEffects.toggleMute(); syncAudioButtons(); });
        if (restartBtn) {
            restartBtn.addEventListener('click', () => {
                if (bridge && bridge.isAdShowing) return;
                if (bridge) bridge.showInterstitialAd(() => restartCurrentMode());
                else restartCurrentMode();
            });
        }
        if (ladderBtn) ladderBtn.addEventListener('click', () => { isPaused = true; openBookModal('encyclopedia'); });

        const scoopBtn = document.getElementById('scoopBtn');
        const shakeBtn = document.getElementById('shakeBtn');
        const jokerBtn = document.getElementById('jokerBtn');
        const scoopCancel = document.getElementById('scoopCancelBtn');
        const jokerCancel = document.getElementById('jokerCancelBtn');

        if (scoopBtn) scoopBtn.addEventListener('click', activateScoopMode);
        if (shakeBtn) shakeBtn.addEventListener('click', activateShakeBooster);
        if (jokerBtn) jokerBtn.addEventListener('click', activateJokerBooster);
        if (scoopCancel) scoopCancel.addEventListener('click', () => { isScoopMode = false; updateBoosterUI(); });
        if (jokerCancel) jokerCancel.addEventListener('click', () => { currentIsJoker = false; updateBoosterUI(); });

        // Табы Книги заготовок и правовых документов
        const tabEnc = document.getElementById('tabEncyclopedia');
        const tabAch = document.getElementById('tabAchievements');
        const tabBoard = document.getElementById('tabBoard');
        const tabLegalPriv = document.getElementById('tabLegalPrivacy');
        const tabLegalTerms = document.getElementById('tabLegalTerms');
        if (tabEnc) tabEnc.addEventListener('click', () => switchBookTab('encyclopedia'));
        if (tabAch) tabAch.addEventListener('click', () => switchBookTab('achievements'));
        if (tabBoard) tabBoard.addEventListener('click', () => switchBookTab('board'));
        if (tabLegalPriv) tabLegalPriv.addEventListener('click', () => openLegalModal('privacy'));
        if (tabLegalTerms) tabLegalTerms.addEventListener('click', () => openLegalModal('terms'));

        document.querySelectorAll('a[href="privacy.html"]').forEach((a) => {
            a.addEventListener('click', (e) => {
                e.preventDefault();
                openLegalModal('privacy');
            });
        });
        document.querySelectorAll('a[href="terms.html"]').forEach((a) => {
            a.addEventListener('click', (e) => {
                e.preventDefault();
                openLegalModal('terms');
            });
        });

        // Настройки: громкость и удаление данных (п. 1.1.10)
        const musicSlider = document.getElementById('musicVolumeSlider');
        const sfxSlider = document.getElementById('sfxVolumeSlider');
        const delBtn = document.getElementById('deleteDataBtn');
        const delConfirmBox = document.getElementById('deleteConfirmBox');
        const confirmDelBtn = document.getElementById('confirmDeleteBtn');
        const cancelDelBtn = document.getElementById('cancelDeleteBtn');
        const favBtn = document.getElementById('favBtn');
        const inviteSetBtn = document.getElementById('inviteSettingsBtn');

        if (musicSlider) musicSlider.addEventListener('input', (e) => window.soundEffects.setMusicVolume(Number(e.target.value) / 100));
        if (sfxSlider) sfxSlider.addEventListener('input', (e) => window.soundEffects.setSfxVolume(Number(e.target.value) / 100));
        if (favBtn) favBtn.addEventListener('click', () => { if (bridge) bridge.addToFavorites(); });
        if (inviteSetBtn) inviteSetBtn.addEventListener('click', () => { if (bridge) bridge.inviteFriends(); });

        if (delBtn && delConfirmBox) {
            delBtn.addEventListener('click', () => delConfirmBox.classList.remove('hidden'));
        }
        if (cancelDelBtn && delConfirmBox) {
            cancelDelBtn.addEventListener('click', () => delConfirmBox.classList.add('hidden'));
        }
        if (confirmDelBtn) {
            confirmDelBtn.addEventListener('click', async () => {
                if (bridge) await bridge.clearAllUserData(Object.values(STORAGE_KEYS), CLOUD_KEYS);
                else localStorage.clear();
                loadLocalProfile();
                applyThemeClass();
                renderMenuUI();
                document.getElementById('settingsModal').classList.add('hidden');
                if (bridge) bridge.showToast('Все данные и сохранения удалены');
                showScreen('menu');
            });
        }

        // Закрытие модалок
        document.querySelectorAll('.modal-close').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                window.soundEffects.playClick();
                const m = e.target.closest('.modal-overlay');
                if (m) m.classList.add('hidden');
                if (activeScreen === 'game' && !isGameOver) isPaused = false;
            });
        });

        ['levelsModal', 'questsModal', 'shopModal', 'bookModal', 'settingsModal', 'legalModal', 'shareModal'].forEach((id) => {
            const m = document.getElementById(id);
            if (m) {
                m.addEventListener('click', (e) => {
                    if (e.target === m) {
                        m.classList.add('hidden');
                        if (activeScreen === 'game' && !isGameOver) isPaused = false;
                    }
                });
            }
        });

        // Итоговая модалка и шэринг
        const nextLevelBtn = document.getElementById('nextLevelBtn');
        const rescueBtn = document.getElementById('rescueBtn');
        const openShareBtn = document.getElementById('openShareCardBtn');
        const goRestartBtn = document.getElementById('gameOverRestartBtn');
        const goMenuBtn = document.getElementById('gameOverMenuBtn');
        const shareStoryBtn = document.getElementById('shareStoryBtn');
        const copyShareBtn = document.getElementById('copyShareBtn');
        const shareInviteBtn = document.getElementById('shareInviteBtn');

        if (nextLevelBtn) {
            nextLevelBtn.addEventListener('click', () => {
                document.getElementById('gameOverModal').classList.add('hidden');
                const nextId = currentLevelObj ? Math.min(window.DachaContent.CAMPAIGN_LEVELS.length, currentLevelObj.id + 1) : 1;
                if (bridge) bridge.showInterstitialAd(() => startCampaignLevel(nextId));
                else startCampaignLevel(nextId);
            });
        }
        if (rescueBtn) {
            rescueBtn.addEventListener('click', () => {
                if (rescueUsedThisRun) return;
                if (bridge) bridge.showRewardedAd(() => rescueHarvest());
                else rescueHarvest();
            });
        }
        if (openShareBtn) openShareBtn.addEventListener('click', openShareCardModal);
        if (goRestartBtn) {
            goRestartBtn.addEventListener('click', () => {
                document.getElementById('gameOverModal').classList.add('hidden');
                if (bridge) bridge.showInterstitialAd(() => restartCurrentMode());
                else restartCurrentMode();
            });
        }
        if (goMenuBtn) {
            goMenuBtn.addEventListener('click', () => {
                document.getElementById('gameOverModal').classList.add('hidden');
                if (bridge) bridge.showInterstitialAd(() => showScreen('menu'));
                else showScreen('menu');
            });
        }
        if (shareStoryBtn) {
            shareStoryBtn.addEventListener('click', async () => {
                if (!bridge || !bridge.isSocialEnv) return;
                const dataUrl = generateStoryDataUrl();
                const ok = await bridge.shareStory(dataUrl);
                if (ok) {
                    bridge.showToast('Открытка отправлена в Историю!');
                } else {
                    const rank = window.DachaContent.getRank(profile.xp);
                    const overallBest = Math.max(profile.highScore, profile.blitzHighScore);
                    const msg = `Дачный Погребок: я в звании «${rank.title}» собрал урожай на ${score || overallBest} очков (${profile.totalJars} банок)!`;
                    await bridge.sharePost(msg);
                }
            });
        }
        if (shareInviteBtn) {
            shareInviteBtn.addEventListener('click', () => {
                if (bridge) bridge.inviteFriends();
            });
        }
        if (copyShareBtn) {
            copyShareBtn.addEventListener('click', async () => {
                const rank = window.DachaContent.getRank(profile.xp);
                const overallBest = Math.max(profile.highScore, profile.blitzHighScore);
                const msg = `Дачный Погребок: я в звании «${rank.title}» собрал урожай на ${score || overallBest} очков (${profile.totalJars} банок)!`;
                if (bridge && bridge.isSocialEnv) {
                    const ok = await bridge.sharePost(msg);
                    if (ok) {
                        bridge.showToast('Запись опубликована!');
                        return;
                    }
                }
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(msg).catch(() => {});
                }
                if (bridge) bridge.showToast('Результат скопирован!');
            });
        }
    }

    function syncAudioButtons() {
        const musicBtn = document.getElementById('musicBtn');
        const menuMusicBtn = document.getElementById('menuMusicBtn');
        const soundBtn = document.getElementById('soundBtn');
        const mWrap = document.getElementById('musicIconWrap');
        const mmWrap = document.getElementById('menuMusicIconWrap');
        const sWrap = document.getElementById('soundIconWrap');
        const mMuted = window.soundEffects.isMusicMuted();
        const sMuted = window.soundEffects.isMuted();
        if (mWrap) mWrap.innerHTML = mMuted ? SVG_MUSIC_OFF : SVG_MUSIC_ON;
        if (mmWrap) mmWrap.innerHTML = mMuted ? SVG_MUSIC_OFF : SVG_MUSIC_ON;
        if (sWrap) sWrap.innerHTML = sMuted ? SVG_SOUND_OFF : SVG_SOUND_ON;
        if (musicBtn) musicBtn.classList.toggle('muted', mMuted);
        if (menuMusicBtn) menuMusicBtn.classList.toggle('muted', mMuted);
        if (soundBtn) soundBtn.classList.toggle('muted', sMuted);
    }

    window.addEventListener('DOMContentLoaded', init);
})();
