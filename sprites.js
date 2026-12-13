/**
 * Дачный Погребок: Мастерская Закаток (v9.0)
 * Studio-3D спрайты плодов и банок (assets/sprites/*.png, MIT) с мгновенным векторным фоллбэком.
 */

const FRUIT_DEFS = [
    {
        id: 0,
        name: 'Черника',
        radius: 20,
        score: 2,
        color: '#3b5bdb',
        src: 'assets/sprites/tier_0.png'
    },
    {
        id: 1,
        name: 'Клубничка',
        radius: 27,
        score: 4,
        color: '#e52d27',
        src: 'assets/sprites/tier_1.png'
    },
    {
        id: 2,
        name: 'Огурчики',
        radius: 35,
        score: 8,
        color: '#43a047',
        src: 'assets/sprites/tier_2.png'
    },
    {
        id: 3,
        name: 'Помидорка',
        radius: 44,
        score: 16,
        color: '#ef4444',
        src: 'assets/sprites/tier_3.png'
    },
    {
        id: 4,
        name: 'Садовый персик',
        radius: 54,
        score: 32,
        color: '#fb923c',
        src: 'assets/sprites/tier_4.png'
    },
    {
        id: 5,
        name: 'Дачная дыня',
        radius: 66,
        score: 64,
        color: '#43a047',
        src: 'assets/sprites/tier_5.png'
    },
    {
        id: 6,
        name: 'Банка огурчиков',
        radius: 80,
        score: 128,
        color: '#2e7d32',
        src: 'assets/sprites/tier_6.png'
    },
    {
        id: 7,
        name: 'Золотой мёд',
        radius: 96,
        score: 256,
        color: '#f59e0b',
        src: 'assets/sprites/tier_7.png'
    }
];

class SpriteRenderer {
    constructor() {
        this.cache = new Map();
        this.rawImages = new Map();
        this.dpr = Math.min(window.devicePixelRatio || 2, 2.5);
        this.jokerRadius = 24;
        this.imagesReady = false;
        this._preloadPromise = null;
    }

    init() {
        FRUIT_DEFS.forEach(def => {
            const canvas = document.createElement('canvas');
            const size = Math.ceil(def.radius * 2.4 * this.dpr);
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            ctx.scale(this.dpr, this.dpr);

            const cx = (size / this.dpr) / 2;
            const cy = (size / this.dpr) / 2;

            this.drawFruit(ctx, def.id, cx, cy, def.radius);
            this.cache.set(def.id, canvas);
        });

        const jCanvas = document.createElement('canvas');
        const jSize = Math.ceil(this.jokerRadius * 2.5 * this.dpr);
        jCanvas.width = jSize;
        jCanvas.height = jSize;
        const jCtx = jCanvas.getContext('2d');
        jCtx.scale(this.dpr, this.dpr);
        const jCenter = (jSize / this.dpr) / 2;
        this.drawJokerPepper(jCtx, jCenter, jCenter, this.jokerRadius);
        this.cache.set('joker', jCanvas);
    }

    _bakeImageIntoCache(key, img, radius, boxMul, isGoldenGlow, isJokerGlow) {
        const canvas = document.createElement('canvas');
        const logicalSize = radius * boxMul;
        const pixelSize = Math.ceil(logicalSize * this.dpr);
        canvas.width = pixelSize;
        canvas.height = pixelSize;
        const ctx = canvas.getContext('2d');
        ctx.scale(this.dpr, this.dpr);

        const cx = logicalSize / 2;
        const cy = logicalSize / 2;

        if (isGoldenGlow) {
            const g = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius * 1.15);
            g.addColorStop(0, 'rgba(255, 236, 128, 0.72)');
            g.addColorStop(0.65, 'rgba(251, 191, 36, 0.22)');
            g.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
            ctx.fill();
        }

        if (isJokerGlow) {
            const g = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.16);
            g.addColorStop(0, 'rgba(255, 241, 118, 0.85)');
            g.addColorStop(0.58, 'rgba(255, 167, 38, 0.42)');
            g.addColorStop(1, 'rgba(255, 152, 0, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 1.16, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 248, 225, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        const isMelon = (key === 5);
        const drawDim = isMelon ? radius * 2.34 : radius * 2.18;
        const yOff = isMelon ? -radius * 0.08 : 0;

        ctx.save();
        ctx.shadowColor = 'rgba(35, 16, 4, 0.28)';
        ctx.shadowBlur = Math.max(4, Math.round(radius * 0.14));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.max(2, Math.round(radius * 0.05));
        ctx.drawImage(img, cx - drawDim / 2, cy - drawDim / 2 + yOff, drawDim, drawDim);
        ctx.restore();
        this.cache.set(key, canvas);
    }

    preloadImages() {
        if (this._preloadPromise) return this._preloadPromise;
        const jobs = [];

        FRUIT_DEFS.forEach((def) => {
            if (!def.src) return;
            jobs.push(new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                    this.rawImages.set(def.id, img);
                    this._bakeImageIntoCache(def.id, img, def.radius, 2.4, def.id >= 7, false);
                    resolve(true);
                };
                img.onerror = () => resolve(false);
                img.src = def.src + '?v=9.1';
            }));
        });

        jobs.push(new Promise((resolve) => {
            const jImg = new Image();
            jImg.onload = () => {
                this.rawImages.set('joker', jImg);
                this._bakeImageIntoCache('joker', jImg, this.jokerRadius, 2.5, false, true);
                resolve(true);
            };
            jImg.onerror = () => resolve(false);
            jImg.src = 'assets/sprites/joker.png?v=9.1';
        }));

        this._preloadPromise = Promise.all(jobs).then(() => {
            this.imagesReady = true;
            return true;
        });
        return this._preloadPromise;
    }

    getSprite(tier) {
        return this.cache.get(tier);
    }

    getJokerSprite() {
        return this.cache.get('joker');
    }

    drawFruit(ctx, tier, cx, cy, r) {
        ctx.save();
        ctx.translate(cx, cy);

        switch (tier) {
            case 0:
                this.drawStrawberry(ctx, r);
                break;
            case 1:
                this.drawCucumber(ctx, r);
                break;
            case 2:
                this.drawTomato(ctx, r);
                break;
            case 3:
                this.drawApple(ctx, r);
                break;
            case 4:
                this.drawZucchini(ctx, r);
                break;
            case 5:
                this.drawPumpkin(ctx, r);
                break;
            case 6:
                this.drawPickleJar(ctx, r);
                break;
            case 7:
                this.drawGoldenJar(ctx, r);
                break;
        }

        ctx.restore();
    }

    // 0. КЛУБНИЧКА (пухлая ягода, 98% хитбокса)
    drawStrawberry(ctx, r) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, r * 0.99);
        ctx.bezierCurveTo(r * 0.85, r * 0.95, r * 1.08, -r * 0.15, r * 0.78, -r * 0.74);
        ctx.bezierCurveTo(r * 0.45, -r * 0.99, 0, -r * 0.88, 0, -r * 0.88);
        ctx.bezierCurveTo(0, -r * 0.88, -r * 0.45, -r * 0.99, -r * 0.78, -r * 0.74);
        ctx.bezierCurveTo(-r * 1.08, -r * 0.15, -r * 0.85, r * 0.95, 0, r * 0.99);
        ctx.closePath();

        const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.05);
        grad.addColorStop(0, '#ff5263');
        grad.addColorStop(0.45, '#e81123');
        grad.addColorStop(1, '#8c0010');
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = '#5c0a14';
        ctx.lineWidth = Math.max(1.6, r * 0.06);
        ctx.stroke();

        // Семена клубники
        ctx.fillStyle = '#ffeaa7';
        const seeds = [
            [-0.36, -0.42], [0.36, -0.42], [0, -0.25],
            [-0.55, -0.08], [0.55, -0.08], [-0.28, 0.16],
            [0.28, 0.16], [0, 0.36], [-0.24, 0.56],
            [0.24, 0.56], [0, 0.75]
        ];
        seeds.forEach(([sx, sy]) => {
            ctx.beginPath();
            ctx.ellipse(sx * r, sy * r, r * 0.075, r * 0.045, Math.PI / 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Глянцевый блик
        ctx.beginPath();
        ctx.ellipse(-r * 0.44, -r * 0.34, r * 0.26, r * 0.13, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
        ctx.fill();

        // Зелёный чашелистик аккуратно сверху ягоды
        ctx.save();
        ctx.translate(0, -r * 0.72);
        this.drawCalyx(ctx, r * 0.86, 5, '#2ed573', '#10ac84');
        ctx.restore();

        ctx.restore();
    }

    // 1. ОГУРЧИК (r * 0.99 + чёткий контур)
    drawCucumber(ctx, r) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.99, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.14, 0, 0, r * 1.02);
        grad.addColorStop(0, '#72d455');
        grad.addColorStop(0.45, '#388e3c');
        grad.addColorStop(1, '#1b5e20');
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = '#144718';
        ctx.lineWidth = Math.max(1.8, r * 0.05);
        ctx.stroke();

        // Пупырышки (бугорки с шипиками)
        const bumps = [
            [-0.5, -0.4], [-0.1, -0.62], [0.42, -0.38],
            [-0.62, 0.1], [-0.2, 0.0], [0.3, 0.15], [0.62, -0.05],
            [-0.35, 0.48], [0.15, 0.52], [-0.1, 0.76], [0.48, 0.45]
        ];
        bumps.forEach(([bx, by]) => {
            ctx.beginPath();
            ctx.arc(bx * r, by * r, r * 0.09, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(174, 234, 0, 0.75)';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(bx * r, by * r, r * 0.032, 0, Math.PI * 2);
            ctx.fillStyle = '#1b5e20';
            ctx.fill();
        });

        // Блик
        ctx.beginPath();
        ctx.ellipse(-r * 0.4, -r * 0.4, r * 0.28, r * 0.15, -Math.PI / 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.fill();

        // Хвостик в пределах 1.06*r
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.94);
        ctx.quadraticCurveTo(-r * 0.12, -r * 1.04, 0, -r * 1.07);
        ctx.lineWidth = r * 0.12;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2e7d32';
        ctx.stroke();

        // Жёлтый цветочек на кончике
        ctx.fillStyle = '#ffeb3b';
        const flowerY = r * 0.90;
        for (let i = 0; i < 5; i++) {
            const angle = (i * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * r * 0.11, flowerY + Math.sin(angle) * r * 0.075, r * 0.068, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, flowerY, r * 0.055, 0, Math.PI * 2);
        ctx.fillStyle = '#ff9800';
        ctx.fill();

        ctx.restore();
    }

    // 2. ПОМИДОРКА (r * 0.99 + объёмные дольки и контур)
    drawTomato(ctx, r) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, r * 0.01, r * 0.99, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.1, 0, 0, r * 1.02);
        grad.addColorStop(0, '#ff6b6b');
        grad.addColorStop(0.32, '#ee1c25');
        grad.addColorStop(0.76, '#c0151f');
        grad.addColorStop(1, '#7a0910');
        ctx.fillStyle = grad;
        ctx.fill();

        // Лёгкие мягкие дольки томата
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, r * 0.01, r * 0.97, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(110, 5, 10, 0.18)';
        ctx.lineWidth = Math.max(1.5, r * 0.03);
        [-0.36, 0.36].forEach((offsetX) => {
            ctx.beginPath();
            ctx.ellipse(offsetX * r, r * 0.05, r * 0.32, r * 0.96, 0, 0, Math.PI * 2);
            ctx.stroke();
        });
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, r * 0.01, r * 0.99, 0, Math.PI * 2);
        ctx.strokeStyle = '#63080e';
        ctx.lineWidth = Math.max(1.8, r * 0.045);
        ctx.stroke();

        // Глянцевый сочный блик
        ctx.beginPath();
        ctx.ellipse(-r * 0.38, -r * 0.36, r * 0.32, r * 0.16, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fill();

        // Вторичный блик снизу
        ctx.beginPath();
        ctx.arc(r * 0.3, r * 0.32, r * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 120, 120, 0.22)';
        ctx.fill();

        // Зелёная плодоножка (строго внутри ±1.15*r)
        ctx.translate(0, -r * 0.80);
        this.drawCalyx(ctx, r * 0.86, 6, '#4caf50', '#2e7d32');
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.12, -r * 0.14, r * 0.05, -r * 0.20);
        ctx.lineWidth = r * 0.11;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2e7d32';
        ctx.stroke();

        ctx.restore();
    }

    // 3. НАЛИВНОЕ ЯБЛОЧКО (полный контур 99% по ширине и высоте)
    drawApple(ctx, r) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.84);
        ctx.bezierCurveTo(r * 0.46, -r * 1.04, r * 1.06, -r * 0.56, r * 1.01, r * 0.16);
        ctx.bezierCurveTo(r * 0.98, r * 0.82, r * 0.45, r * 1.02, 0, r * 0.97);
        ctx.bezierCurveTo(-r * 0.45, r * 1.02, -r * 0.98, r * 0.82, -r * 1.01, r * 0.16);
        ctx.bezierCurveTo(-r * 1.06, -r * 0.56, -r * 0.46, -r * 1.04, 0, -r * 0.84);
        ctx.closePath();

        const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.22, r * 0.1, 0, 0, r * 1.06);
        grad.addColorStop(0, '#fff176');
        grad.addColorStop(0.35, '#ffb300');
        grad.addColorStop(0.66, '#e53935');
        grad.addColorStop(1, '#8e0000');
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = '#5e110b';
        ctx.lineWidth = Math.max(2, r * 0.042);
        ctx.stroke();

        // Блик
        ctx.beginPath();
        ctx.ellipse(-r * 0.42, -r * 0.34, r * 0.3, r * 0.14, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
        ctx.fill();

        // Ямочка сверху
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.82, r * 0.18, r * 0.075, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(70, 20, 10, 0.42)';
        ctx.fill();

        // Коричневый черешок (в пределах -1.08*r)
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.82);
        ctx.quadraticCurveTo(r * 0.12, -r * 0.98, r * 0.04, -r * 1.08);
        ctx.lineWidth = r * 0.095;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#4e342e';
        ctx.stroke();

        // Зелёный листочек с прожилкой
        ctx.save();
        ctx.translate(r * 0.09, -r * 0.96);
        ctx.rotate(Math.PI / 5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.26, -r * 0.18, r * 0.42, 0);
        ctx.quadraticCurveTo(r * 0.26, r * 0.18, 0, 0);
        ctx.fillStyle = '#43a047';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.38, 0);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#2e7d32';
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    }

    // 4. ДАЧНЫЙ КАБАЧОК (r * 0.99 + контур)
    drawZucchini(ctx, r) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, r * 0.01, r * 0.99, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r * 1.02);
        grad.addColorStop(0, '#dce775');
        grad.addColorStop(0.35, '#9ccc65');
        grad.addColorStop(0.72, '#689f38');
        grad.addColorStop(1, '#33691e');
        ctx.fillStyle = grad;
        ctx.fill();

        // Полосочки
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, r * 0.01, r * 0.98, 0, Math.PI * 2);
        ctx.clip();
        for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.ellipse(i * r * 0.25, 0, r * 0.08, r * 0.96, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(230, 255, 180, 0.24)';
            ctx.fill();
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, r * 0.01, r * 0.99, 0, Math.PI * 2);
        ctx.strokeStyle = '#234d14';
        ctx.lineWidth = Math.max(2, r * 0.04);
        ctx.stroke();

        // Крапинки
        for (let j = 0; j < 14; j++) {
            const angle = j * 0.5;
            const dist = (0.2 + (j % 4) * 0.2) * r;
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, r * 0.025, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(240, 255, 200, 0.42)';
            ctx.fill();
        }

        // Блик
        ctx.beginPath();
        ctx.ellipse(-r * 0.4, -r * 0.38, r * 0.32, r * 0.16, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.fill();

        // Компактный хвостик вверху
        ctx.beginPath();
        ctx.moveTo(-r * 0.09, -r * 0.94);
        ctx.lineTo(-r * 0.11, -r * 1.08);
        ctx.lineTo(r * 0.11, -r * 1.08);
        ctx.lineTo(r * 0.09, -r * 0.94);
        ctx.closePath();
        ctx.fillStyle = '#558b2f';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -r * 1.08, r * 0.11, r * 0.04, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#7cb342';
        ctx.fill();

        ctx.restore();
    }

    // 5. СПЕЛАЯ ТЫКВА (объёмная многодольная 3D-тыква ±0.99*r с волнистыми рёбрами и листочком)
    drawPumpkin(ctx, r) {
        ctx.save();

        const lobes = [
            { x: -0.56, y: 0.03, rx: 0.43, ry: 0.84, rot: -0.14, c0: '#ffb74d', c1: '#f57c00', c2: '#d84315', c3: '#872000' },
            { x:  0.56, y: 0.03, rx: 0.43, ry: 0.84, rot:  0.14, c0: '#ffa726', c1: '#ef6c00', c2: '#bf360c', c3: '#7a1c00' },
            { x: -0.35, y: 0.02, rx: 0.37, ry: 0.91, rot: -0.08, c0: '#ffcc80', c1: '#fb8c00', c2: '#e65100', c3: '#9a2604' },
            { x:  0.35, y: 0.02, rx: 0.37, ry: 0.91, rot:  0.08, c0: '#ffb74d', c1: '#f57c00', c2: '#d84315', c3: '#8e2204' },
            { x: -0.16, y: 0.01, rx: 0.31, ry: 0.95, rot: -0.03, c0: '#ffd54f', c1: '#ffa726', c2: '#ef6c00', c3: '#a82c05' },
            { x:  0.16, y: 0.01, rx: 0.31, ry: 0.95, rot:  0.03, c0: '#ffcc80', c1: '#fb8c00', c2: '#e65100', c3: '#9a2604' },
            { x:  0.00, y: 0.01, rx: 0.27, ry: 0.97, rot:  0.00, c0: '#ffe082', c1: '#ffa726', c2: '#ef6c00', c3: '#b53005' }
        ];

        lobes.forEach((lb) => {
            ctx.save();
            ctx.translate(lb.x * r, lb.y * r);
            ctx.rotate(lb.rot);
            ctx.beginPath();
            ctx.ellipse(0, 0, lb.rx * r, lb.ry * r, 0, 0, Math.PI * 2);

            const g = ctx.createRadialGradient(-lb.rx * r * 0.26, -lb.ry * r * 0.28, r * 0.04, 0, 0, lb.ry * r * 1.05);
            g.addColorStop(0, lb.c0);
            g.addColorStop(0.42, lb.c1);
            g.addColorStop(0.82, lb.c2);
            g.addColorStop(1, lb.c3);
            ctx.fillStyle = g;
            ctx.fill();

            ctx.strokeStyle = 'rgba(105, 25, 4, 0.58)';
            ctx.lineWidth = Math.max(1.8, r * 0.028);
            ctx.stroke();

            // Мягкий верхний глянец на каждой дольке
            ctx.beginPath();
            ctx.ellipse(-lb.rx * r * 0.22, -lb.ry * r * 0.36, lb.rx * r * 0.26, lb.ry * r * 0.16, -0.22, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.fill();
            ctx.restore();
        });

        // Углубление под хвостиком сверху
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.83, r * 0.20, r * 0.075, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(92, 22, 4, 0.55)';
        ctx.fill();

        // Скульптурная деревянная плодоножка с ребристой корой (внутри ±1.13*r)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 0.82);
        ctx.quadraticCurveTo(-r * 0.09, -r * 0.99, -r * 0.03, -r * 1.09);
        ctx.quadraticCurveTo(r * 0.08, -r * 1.13, r * 0.13, -r * 1.06);
        ctx.quadraticCurveTo(r * 0.07, -r * 0.95, r * 0.12, -r * 0.82);
        ctx.quadraticCurveTo(0, -r * 0.78, -r * 0.12, -r * 0.82);
        ctx.closePath();
        const stemGrad = ctx.createLinearGradient(-r * 0.12, -r * 0.95, r * 0.12, -r * 0.95);
        stemGrad.addColorStop(0, '#4e342e');
        stemGrad.addColorStop(0.45, '#795548');
        stemGrad.addColorStop(1, '#3e2723');
        ctx.fillStyle = stemGrad;
        ctx.fill();
        ctx.strokeStyle = '#2b1812';
        ctx.lineWidth = Math.max(1.5, r * 0.024);
        ctx.stroke();

        // Зелёный листик у основания стебля
        ctx.beginPath();
        ctx.moveTo(-r * 0.07, -r * 0.86);
        ctx.quadraticCurveTo(-r * 0.30, -r * 0.99, -r * 0.38, -r * 0.84);
        ctx.quadraticCurveTo(-r * 0.24, -r * 0.76, -r * 0.07, -r * 0.86);
        ctx.fillStyle = '#558b2f';
        ctx.fill();
        ctx.strokeStyle = '#33691e';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Вьющийся зелёный усик справа
        ctx.beginPath();
        ctx.moveTo(r * 0.08, -r * 0.89);
        ctx.bezierCurveTo(r * 0.26, -r * 1.06, r * 0.36, -r * 0.88, r * 0.22, -r * 0.83);
        ctx.bezierCurveTo(r * 0.15, -r * 0.81, r * 0.16, -r * 0.90, r * 0.26, -r * 0.93);
        ctx.lineWidth = Math.max(2, r * 0.032);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#689f38';
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    }

    // 6. КЛАССИЧЕСКАЯ СТЕКЛЯННАЯ БАНКА С ОГУРЦАМИ (точно под прямоугольный скруглённый хитбокс ±0.88*r x ±0.86*r)
    drawPickleJar(ctx, r) {
        ctx.save();
        const w = r * 0.88;
        const bodyTop = -r * 0.72;
        const bodyH = r * 1.58; // до +0.86*r

        // 1. Внутренний рассол в стеклянной банке
        ctx.beginPath();
        ctx.roundRect(-w, bodyTop, w * 2, bodyH, [12, 12, 28, 28]);
        const brineGrad = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
        brineGrad.addColorStop(0, '#dcedc8');
        brineGrad.addColorStop(0.55, '#aed581');
        brineGrad.addColorStop(1, '#689f38');
        ctx.fillStyle = brineGrad;
        ctx.fill();

        // 2. Огурчики и специи строго внутри стекла
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-w * 0.96, bodyTop + 3, w * 1.92, bodyH - 6, [10, 10, 26, 26]);
        ctx.clip();

        const jarPickles = [
            { x: -r * 0.42, y: r * 0.24, rot: -0.36, len: r * 0.56 },
            { x: r * 0.40, y: r * 0.22, rot: 0.34, len: r * 0.54 },
            { x: -r * 0.04, y: r * 0.36, rot: 0.05, len: r * 0.58 },
            { x: -r * 0.28, y: -r * 0.20, rot: 0.20, len: r * 0.48 },
            { x: r * 0.25, y: -r * 0.16, rot: -0.24, len: r * 0.50 }
        ];

        jarPickles.forEach(p => {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.beginPath();
            ctx.roundRect(-r * 0.15, -p.len / 2, r * 0.3, p.len, r * 0.14);
            ctx.fillStyle = '#388e3c';
            ctx.fill();
            ctx.strokeStyle = '#1b5e20';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#7cb342';
            ctx.beginPath();
            ctx.arc(-r * 0.04, -p.len * 0.2, r * 0.038, 0, Math.PI * 2);
            ctx.arc(r * 0.04, p.len * 0.1, r * 0.038, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Горошины перца и укропный зонтик
        ctx.fillStyle = '#263238';
        [[-r * 0.48, r * 0.62], [r * 0.48, r * 0.58], [0, r * 0.72], [r * 0.14, -r * 0.36]].forEach(([px, py]) => {
            ctx.beginPath();
            ctx.arc(px, py, r * 0.042, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.strokeStyle = '#9e9d24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r * 0.1, -r * 0.42);
        for (let a = -0.8; a <= 0.8; a += 0.4) {
            ctx.lineTo(r * 0.1 + Math.sin(a) * r * 0.26, -r * 0.42 - Math.cos(a) * r * 0.18);
            ctx.moveTo(r * 0.1, -r * 0.42);
        }
        ctx.stroke();
        ctx.restore();

        // 3. Стеклянные блики на стенках банки
        ctx.beginPath();
        ctx.moveTo(-w + r * 0.13, bodyTop + r * 0.12);
        ctx.lineTo(-w + r * 0.13, bodyTop + bodyH - r * 0.18);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
        ctx.lineWidth = r * 0.085;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-w + r * 0.25, bodyTop + r * 0.25);
        ctx.lineTo(-w + r * 0.25, bodyTop + bodyH - r * 0.30);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = r * 0.032;
        ctx.stroke();

        // 4. Контур стекла
        ctx.beginPath();
        ctx.roundRect(-w, bodyTop, w * 2, bodyH, [12, 12, 28, 28]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-w - 1, bodyTop - 1, w * 2 + 2, bodyH + 2, [13, 13, 29, 29]);
        ctx.strokeStyle = 'rgba(46, 85, 48, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 5. Винтажная этикетка "ОГУРЧИКИ"
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-r * 0.54, -r * 0.12, r * 1.08, r * 0.36, 5);
        ctx.fillStyle = '#fff9c4';
        ctx.fill();
        ctx.strokeStyle = '#8d6e63';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#3e2723';
        ctx.font = `bold ${Math.round(r * 0.15)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ОГУРЧИКИ', 0, r * 0.06);
        ctx.restore();

        // 6. Классическая крышка с салфеткой вверху банки (ровно до -0.86*r)
        this.drawJarLid(ctx, r, '#e53935', false);

        ctx.restore();
    }

    // 7. КЛАССИЧЕСКАЯ ЗОЛОТАЯ БАНКА ВАРЕНЬЯ (точно под прямоугольный скруглённый хитбокс ±0.88*r x ±0.86*r)
    drawGoldenJar(ctx, r) {
        ctx.save();
        const w = r * 0.88;
        const bodyTop = -r * 0.72;
        const bodyH = r * 1.58; // до +0.86*r

        // Внешнее мягкое золотое свечение (в пределах холста)
        ctx.save();
        const glowGrad = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r * 1.12);
        glowGrad.addColorStop(0, 'rgba(255, 215, 0, 0.42)');
        glowGrad.addColorStop(0.7, 'rgba(255, 179, 0, 0.18)');
        glowGrad.addColorStop(1, 'rgba(255, 215, 0, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Стеклянный корпус с малиновым вареньем
        ctx.beginPath();
        ctx.roundRect(-w, bodyTop, w * 2, bodyH, [12, 12, 28, 28]);
        const jamGrad = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
        jamGrad.addColorStop(0, '#ff4081');
        jamGrad.addColorStop(0.45, '#c2185b');
        jamGrad.addColorStop(0.85, '#880e4f');
        jamGrad.addColorStop(1, '#4a0072');
        ctx.fillStyle = jamGrad;
        ctx.fill();

        // Ягодки малины внутри варенья
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-w * 0.96, bodyTop + 3, w * 1.92, bodyH - 6, [10, 10, 26, 26]);
        ctx.clip();
        ctx.fillStyle = '#ff80ab';
        [[-r * 0.38, -r * 0.16], [r * 0.34, -r * 0.04], [0, r * 0.34], [-r * 0.28, r * 0.54], [r * 0.32, r * 0.56], [0, -r * 0.36]].forEach(([bx, by]) => {
            ctx.beginPath();
            ctx.arc(bx, by, r * 0.095, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();

        // Стеклянный блик
        ctx.beginPath();
        ctx.moveTo(-w + r * 0.13, bodyTop + r * 0.12);
        ctx.lineTo(-w + r * 0.13, bodyTop + bodyH - r * 0.18);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = r * 0.085;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Золотая окантовка стекла
        ctx.beginPath();
        ctx.roundRect(-w, bodyTop, w * 2, bodyH, [12, 12, 28, 28]);
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Золотая табличка
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-r * 0.62, -r * 0.12, r * 1.24, r * 0.38, 6);
        const goldGrad = ctx.createLinearGradient(-r * 0.62, 0, r * 0.62, 0);
        goldGrad.addColorStop(0, '#ffd700');
        goldGrad.addColorStop(0.5, '#fff9c4');
        goldGrad.addColorStop(1, '#ffb300');
        ctx.fillStyle = goldGrad;
        ctx.fill();
        ctx.strokeStyle = '#bf360c';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#bf360c';
        ctx.font = `900 ${Math.round(r * 0.15)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★ ДЖЕКПОТ ★', 0, r * 0.07);
        ctx.restore();

        // Золотая крышка-салфетка (ровно до -0.86*r)
        this.drawJarLid(ctx, r, '#ffd700', true);

        // Искры внутри безопасной границы
        this.drawSparkle(ctx, -r * 0.72, -r * 0.52, r * 0.18);
        this.drawSparkle(ctx, r * 0.74, -r * 0.42, r * 0.20);
        this.drawSparkle(ctx, r * 0.68, r * 0.56, r * 0.16);
        this.drawSparkle(ctx, -r * 0.68, r * 0.60, r * 0.15);

        ctx.restore();
    }

    // Крышка классической банки с салфеткой и бечёвкой (верх чётко на -0.86*r)
    drawJarLid(ctx, r, capColor, isGold = false) {
        ctx.save();
        const capW = r * 0.85;
        const capTop = -r * 0.85;
        const capSkirt = -r * 0.52;

        ctx.beginPath();
        ctx.moveTo(-capW * 0.92, -r * 0.74);
        ctx.quadraticCurveTo(0, capTop - r * 0.04, capW * 0.92, -r * 0.74);
        ctx.lineTo(capW * 1.04, capSkirt);

        // Волнистая юбочка салфетки
        const frills = 8;
        const step = (capW * 2.08) / frills;
        for (let i = 0; i < frills; i++) {
            const startX = capW * 1.04 - i * step;
            const endX = startX - step;
            ctx.quadraticCurveTo(startX - step / 2, capSkirt + r * 0.085, endX, capSkirt);
        }
        ctx.closePath();

        ctx.fillStyle = capColor;
        ctx.fill();

        if (!isGold) {
            ctx.save();
            ctx.clip();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
            ctx.lineWidth = 2.4;
            for (let x = -capW * 1.1; x <= capW * 1.1; x += r * 0.13) {
                ctx.beginPath();
                ctx.moveTo(x, -r * 0.92);
                ctx.lineTo(x, capSkirt + r * 0.12);
                ctx.stroke();
            }
            for (let y = -r * 0.92; y <= capSkirt + r * 0.12; y += r * 0.13) {
                ctx.beginPath();
                ctx.moveTo(-capW * 1.1, y);
                ctx.lineTo(capW * 1.1, y);
                ctx.stroke();
            }
            ctx.restore();
        }

        // Контур крышки
        ctx.strokeStyle = isGold ? '#bf360c' : '#8e1c1c';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Бечёвка с бантиком
        const ropeY = capSkirt - r * 0.08;
        ctx.beginPath();
        ctx.ellipse(0, ropeY, capW * 0.95, r * 0.045, 0, 0, Math.PI * 2);
        ctx.strokeStyle = isGold ? '#d84315' : '#6d4c41';
        ctx.lineWidth = r * 0.05;
        ctx.stroke();

        ctx.fillStyle = isGold ? '#d84315' : '#8d6e63';
        ctx.beginPath();
        ctx.arc(-r * 0.09, ropeY, r * 0.055, 0, Math.PI * 2);
        ctx.arc(r * 0.09, ropeY, r * 0.055, 0, Math.PI * 2);
        ctx.arc(0, ropeY, r * 0.042, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    drawCalyx(ctx, r, numPoints, col1, col2) {
        ctx.save();
        for (let i = 0; i < numPoints; i++) {
            const angle = (i * Math.PI * 2) / numPoints;
            ctx.save();
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(-r * 0.08, -r * 0.24, 0, -r * 0.36);
            ctx.quadraticCurveTo(r * 0.08, -r * 0.24, 0, 0);
            ctx.fillStyle = i % 2 === 0 ? col1 : col2;
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();
    }

    drawSparkle(ctx, x, y, size) {
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.quadraticCurveTo(0, 0, size, 0);
        ctx.quadraticCurveTo(0, 0, 0, size);
        ctx.quadraticCurveTo(0, 0, -size, 0);
        ctx.quadraticCurveTo(0, 0, 0, -size);
        ctx.fillStyle = '#fffde7';
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.restore();
    }

    // Спец-элемент: Золотой Перец-Джокер (повышает уровень любого плода при касании)
    drawJokerPepper(ctx, cx, cy, r) {
        ctx.save();
        ctx.translate(cx, cy);

        // Тёплый янтарный ореол
        const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.15);
        glow.addColorStop(0, 'rgba(255, 224, 102, 0.55)');
        glow.addColorStop(1, 'rgba(255, 160, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Золотистый пухлый перец
        ctx.beginPath();
        ctx.arc(0, r * 0.04, r * 0.94, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        grad.addColorStop(0, '#fff9c4');
        grad.addColorStop(0.35, '#ffca28');
        grad.addColorStop(0.75, '#f57c00');
        grad.addColorStop(1, '#bf360c');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#6d2200';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Звезда-джокер в центре
        ctx.fillStyle = '#fffde7';
        ctx.strokeStyle = '#8d2f00';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? r * 0.44 : r * 0.2;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
            const sx = Math.cos(ang) * rad;
            const sy = Math.sin(ang) * rad + r * 0.05;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Хвостик сверху
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.85);
        ctx.quadraticCurveTo(r * 0.14, -r * 1.05, r * 0.04, -r * 1.12);
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2e7d32';
        ctx.stroke();

        ctx.restore();
    }
}

window.spriteRenderer = new SpriteRenderer();
