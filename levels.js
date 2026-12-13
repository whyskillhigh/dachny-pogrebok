/**
 * Дачный Погребок: Мастерская Закаток (v9.0)
 * Кампания (12 заказов), ежедневные задания, Доска почёта СНТ, достижения, скины погребка и звания.
 */
(function () {
    'use strict';

    const CAMPAIGN_LEVELS = [
        {
            id: 1,
            season: 'Лето',
            title: 'Первая грядка',
            subtitle: 'Собери 2 клубнички и 1 пучок огурчиков',
            movesLimit: 26,
            iceCount: 0,
            spawnWeights: [0.55, 0.35, 0.10, 0.0],
            goals: [
                { tier: 1, count: 2 },
                { tier: 2, count: 1 }
            ],
            rewardCoins: 25
        },
        {
            id: 2,
            season: 'Лето',
            title: 'Огородный салат',
            subtitle: 'Приготовь 2 пучка огурчиков и 1 помидорку',
            movesLimit: 32,
            iceCount: 0,
            spawnWeights: [0.46, 0.34, 0.16, 0.04],
            goals: [
                { tier: 2, count: 2 },
                { tier: 3, count: 1 }
            ],
            rewardCoins: 35
        },
        {
            id: 3,
            season: 'Лето',
            title: 'Томатный сок',
            subtitle: 'Собери 2 помидорки и 3 пучка огурчиков',
            movesLimit: 36,
            iceCount: 0,
            spawnWeights: [0.42, 0.32, 0.18, 0.08],
            goals: [
                { tier: 3, count: 2 },
                { tier: 2, count: 3 }
            ],
            rewardCoins: 45
        },
        {
            id: 4,
            season: 'Лето',
            title: 'Персиковый сад',
            subtitle: 'Вырасти сочный садовый персик',
            movesLimit: 42,
            iceCount: 1,
            spawnWeights: [0.40, 0.32, 0.20, 0.08],
            goals: [
                { tier: 4, count: 1 },
                { tier: 3, count: 2 }
            ],
            rewardCoins: 55
        },
        {
            id: 5,
            season: 'Осень',
            title: 'Сахарная пробка',
            subtitle: 'Растопи сахарную корку и собери 2 персика',
            movesLimit: 48,
            iceCount: 2,
            spawnWeights: [0.38, 0.32, 0.20, 0.10],
            goals: [
                { tier: 4, count: 2 }
            ],
            rewardCoins: 70
        },
        {
            id: 6,
            season: 'Осень',
            title: 'Дынный праздник',
            subtitle: 'Собери первую спелую дачную дыню',
            movesLimit: 58,
            iceCount: 2,
            spawnWeights: [0.38, 0.30, 0.22, 0.10],
            goals: [
                { tier: 5, count: 1 }
            ],
            rewardCoins: 85
        },
        {
            id: 7,
            season: 'Осень',
            title: 'Запасы на октябрь',
            subtitle: 'Дыня и два персика для кладовой',
            movesLimit: 64,
            iceCount: 2,
            spawnWeights: [0.36, 0.32, 0.22, 0.10],
            goals: [
                { tier: 5, count: 1 },
                { tier: 4, count: 2 }
            ],
            rewardCoins: 100
        },
        {
            id: 8,
            season: 'Осень',
            title: 'Хрустящий рассол',
            subtitle: 'Закатай полную банку с огурчиками!',
            movesLimit: 78,
            iceCount: 3,
            spawnWeights: [0.35, 0.31, 0.22, 0.12],
            goals: [
                { tier: 6, count: 1 }
            ],
            rewardCoins: 130
        },
        {
            id: 9,
            season: 'Зима',
            title: 'Декабрьский погреб',
            subtitle: 'Две спелые дыни среди засахаренных плодов',
            movesLimit: 82,
            iceCount: 3,
            spawnWeights: [0.34, 0.30, 0.24, 0.12],
            goals: [
                { tier: 5, count: 2 },
                { tier: 4, count: 3 }
            ],
            rewardCoins: 150
        },
        {
            id: 10,
            season: 'Зима',
            title: 'Погреб полон',
            subtitle: 'Банка огурчиков и спелая дыня',
            movesLimit: 90,
            iceCount: 3,
            spawnWeights: [0.34, 0.30, 0.23, 0.13],
            goals: [
                { tier: 6, count: 1 },
                { tier: 5, count: 1 }
            ],
            rewardCoins: 180
        },
        {
            id: 11,
            season: 'Зима',
            title: 'Двойной засол',
            subtitle: 'Закатай 2 банки хрустящих огурчиков',
            movesLimit: 115,
            iceCount: 3,
            spawnWeights: [0.32, 0.30, 0.24, 0.14],
            goals: [
                { tier: 6, count: 2 }
            ],
            rewardCoins: 220
        },
        {
            id: 12,
            season: 'Зима',
            title: 'Золотой мёд',
            subtitle: 'Легенда дачи: добудь Золотой бочонок мёда!',
            movesLimit: 145,
            iceCount: 4,
            spawnWeights: [0.32, 0.30, 0.24, 0.14],
            goals: [
                { tier: 7, count: 1 }
            ],
            rewardCoins: 350
        }
    ];

    const RANKS = [
        { minXp: 0, title: 'Новичок на грядке' },
        { minXp: 150, title: 'Помощник дачника' },
        { minXp: 450, title: 'Знаток рассола' },
        { minXp: 1000, title: 'Мастер закаток' },
        { minXp: 2000, title: 'Хранитель погребка' },
        { minXp: 3500, title: 'Заслуженный садовод' },
        { minXp: 6000, title: 'Легенда урожая' }
    ];

    const CELLAR_THEMES = [
        {
            id: 'oak',
            name: 'Солнечная веранда',
            desc: 'Светлое утреннее небо, мёд и яркий контраст плодов',
            price: 0,
            previewColor: '#e7c382',
            woodTop: '#f6e6c2',
            woodMid: '#edd099',
            woodBottom: '#d8ad6b',
            plankStroke: 'rgba(130, 82, 34, 0.14)',
            plankHighlight: 'rgba(255, 252, 235, 0.35)',
            jarTint: 'rgba(255, 255, 255, 0.36)',
            jarStroke: 'rgba(120, 72, 28, 0.42)',
            jarRim: '#9d5b34',
            dangerText: '#7f1d1d',
            dangerIdle: '#9a5815'
        },
        {
            id: 'birch',
            name: 'Летняя полянка',
            desc: 'Нежно-мятная свежесть сада и сочная зелень',
            price: 90,
            previewColor: '#a5d6a7',
            woodTop: '#eaf7e4',
            woodMid: '#cfecc3',
            woodBottom: '#a7d698',
            plankStroke: 'rgba(46, 125, 50, 0.14)',
            plankHighlight: 'rgba(255, 255, 255, 0.4)',
            jarTint: 'rgba(255, 255, 255, 0.38)',
            jarStroke: 'rgba(46, 125, 50, 0.40)',
            jarRim: '#558b2f',
            dangerText: '#991b1b',
            dangerIdle: '#33691e'
        },
        {
            id: 'night',
            name: 'Вечерний погребок',
            desc: 'Глубокий тёмный орех и янтарная лампа',
            price: 160,
            previewColor: '#3a2232',
            woodTop: '#4c2a1b',
            woodMid: '#3a1f14',
            woodBottom: '#26130b',
            plankStroke: 'rgba(20, 8, 2, 0.42)',
            plankHighlight: 'rgba(255, 224, 166, 0.08)',
            jarTint: 'rgba(255, 240, 200, 0.14)',
            jarStroke: 'rgba(255, 255, 255, 0.48)',
            jarRim: '#ffecb3',
            dangerText: '#ff5252',
            dangerIdle: '#ffe082'
        }
    ];

    const SHOP_ITEMS = [
        {
            id: 'scoop',
            name: 'Поварёшка (+1)',
            desc: 'Убирает 1 мешающий плод из банки',
            price: 35,
            grantKey: 'scoop',
            grantAmount: 1,
            iconKey: 'scoop'
        },
        {
            id: 'shake',
            name: 'Встряска банки (+1)',
            desc: 'Встряхивает банку и уплотняет плоды',
            price: 30,
            grantKey: 'shake',
            grantAmount: 1,
            iconKey: 'shake'
        },
        {
            id: 'joker',
            name: 'Перец-Джокер (+1)',
            desc: 'Улучшает любой плод на +1 уровень или снимает корку',
            price: 55,
            grantKey: 'joker',
            grantAmount: 1,
            iconKey: 'joker'
        }
    ];

    const SHOP_UPGRADES = [
        {
            id: 'coin_bonus',
            name: 'Золотой подсолнух',
            desc: 'Больше дачных монет за комбо и выполненные заказы',
            maxLevel: 3,
            prices: [80, 160, 280],
            effectLabels: ['+25% монет', '+50% монет', '+75% монет'],
            iconKey: 'coin'
        },
        {
            id: 'start_scoop',
            name: 'Длинная ручка',
            desc: 'Дополнительная Поварёшка на старте каждой игры',
            maxLevel: 2,
            prices: [110, 220],
            effectLabels: ['+1 Поварёшка на старт', '+2 Поварёшки на старт'],
            iconKey: 'scoop'
        },
        {
            id: 'start_joker',
            name: 'Острая грядка',
            desc: 'Стартовый Перец-Джокер в каждом новом забеге',
            maxLevel: 2,
            prices: [140, 260],
            effectLabels: ['+1 Джокер на старт', '+2 Джокера на старт'],
            iconKey: 'joker'
        }
    ];

    const GAME_ICONS = {
        scoop: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M29 6L16.5 21.5" stroke="#5d2e14" stroke-width="6.5" stroke-linecap="round"/><path d="M29 6L16.5 21.5" stroke="#d99152" stroke-width="3.6" stroke-linecap="round"/><circle cx="13" cy="27" r="9" fill="#f59e0b" stroke="#5d2e14" stroke-width="2.5"/><ellipse cx="13" cy="26" rx="6.2" ry="5.5" fill="#fde68a"/><path d="M9.5 23.5c1.2-1.2 3.2-1.4 4.8-.6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="31" cy="7" r="3.2" fill="#e53935" stroke="#5d2e14" stroke-width="1.6"/></svg>',
        shake: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="11" y="10" width="18" height="23" rx="5" fill="#e0f7fa" stroke="#5d2e14" stroke-width="2.4"/><rect x="13.5" y="15" width="13" height="15.5" rx="3" fill="#81c784"/><circle cx="18" cy="22" r="3" fill="#2e7d32"/><circle cx="22.5" cy="25" r="2.8" fill="#388e3c"/><rect x="10" y="6" width="20" height="5" rx="2" fill="#e53935" stroke="#5d2e14" stroke-width="2"/><path d="M7.5 14L4 20l3.5 6" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 14L36 20l-3.5 6" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        joker: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="22" r="13.5" fill="#f59e0b" stroke="#6d2200" stroke-width="2.5"/><circle cx="17.5" cy="18" r="9" fill="#fde047" fill-opacity="0.55"/><path d="M20 4.5c2 1 2.2 3 1.5 5" stroke="#2e7d32" stroke-width="3.2" stroke-linecap="round"/><path d="M20 13.5l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L20 13.5z" fill="#fffde7" stroke="#b45309" stroke-width="1.6" stroke-linejoin="round"/></svg>',
        recipes: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 10c0-1.6 1.3-3 3-3h9.5c1.4 0 2.5 1.1 2.5 2.5v22c0-1.4-1.6-2.5-3.2-2.5H8c-1.7 0-3-1.3-3-3V10z" fill="#fff8e7" stroke="#5d2e14" stroke-width="2.4"/><path d="M35 10c0-1.6-1.3-3-3-3h-9.5c-1.4 0-2.5 1.1-2.5 2.5v22c0-1.4 1.6-2.5 3.2-2.5H32c1.7 0 3-1.3 3-3V10z" fill="#fde68a" stroke="#5d2e14" stroke-width="2.4"/><circle cx="12.5" cy="17.5" r="3.2" fill="#e53935"/><path d="M12.5 14c.8-1.4 2-1.6 2.8-.8" stroke="#2e7d32" stroke-width="1.8" stroke-linecap="round"/><path d="M24 14h6.5M24 19h6.5M24 24h4.5" stroke="#9d5b34" stroke-width="2.2" stroke-linecap="round"/><path d="M27 7v8l2-1.5L31 15V7" fill="#43a047"/></svg>',
        orders: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="6" width="22" height="28" rx="4" fill="#fff8e7" stroke="#5d2e14" stroke-width="2.5"/><path d="M12 13h12M12 19h12M12 25h7" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/><circle cx="29" cy="28" r="7.5" fill="#43a047" stroke="#fff8e7" stroke-width="2"/><path d="M25.8 28.2l2.2 2.3 4.2-4.4" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        shop: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="16" width="26" height="17" rx="3" fill="#fde68a" stroke="#5d2e14" stroke-width="2.4"/><path d="M4.5 16L8 7h24l3.5 9H4.5z" fill="#e53935" stroke="#5d2e14" stroke-width="2.4" stroke-linejoin="round"/><path d="M12.5 7L11 16M20 7v9M27.5 7L29 16" stroke="#fff8e7" stroke-width="3"/><rect x="15" y="22" width="10" height="11" rx="1.5" fill="#8d4f2a" stroke="#5d2e14" stroke-width="1.8"/><circle cx="20" cy="27" r="2.2" fill="#fbbf24"/></svg>',
        book: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="6" width="25" height="28" rx="4" fill="#f59e0b" stroke="#5d2e14" stroke-width="2.5"/><rect x="7" y="6" width="6" height="28" rx="2" fill="#b45309" stroke="#5d2e14" stroke-width="2.2"/><rect x="16" y="11" width="12" height="8" rx="2" fill="#fff8e7" stroke="#7c3e12" stroke-width="1.6"/><circle cx="22" cy="15" r="2.2" fill="#e53935"/><path d="M17 25h10M17 29h7" stroke="#5d2e14" stroke-width="2.2" stroke-linecap="round"/></svg>',
        coin: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="14" fill="#fbbf24" stroke="#7c3e12" stroke-width="2.5"/><circle cx="20" cy="20" r="9.5" fill="#fde68a" stroke="#d97706" stroke-width="1.8"/><path d="M20 14.5l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6L20 14.5z" fill="#f59e0b"/></svg>',
        tasks: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="7" width="24" height="28" rx="4" fill="#fff8e7" stroke="#5d2e14" stroke-width="2.5"/><rect x="13" y="4" width="12" height="6" rx="2.5" fill="#d97706" stroke="#5d2e14" stroke-width="2"/><path d="M12 15.5l2 2 3.5-3.8M20 16h7M12 22.5l2 2 3.5-3.8M20 23h7M12 29h12" stroke="#2e7d32" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="29" r="7" fill="#fbbf24" stroke="#5d2e14" stroke-width="2"/><path d="M30 24.8l1.2 2.4 2.6.4-1.9 1.8.4 2.6-2.3-1.2-2.3 1.2.4-2.6-1.9-1.8 2.6-.4L30 24.8z" fill="#fffbeb"/></svg>',
        lock: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 18v-5a7 7 0 0 1 14 0v5" stroke="#5d2e14" stroke-width="3.4" stroke-linecap="round"/><rect x="9" y="17" width="22" height="17" rx="4.5" fill="#fbbf24" stroke="#5d2e14" stroke-width="2.5"/><circle cx="20" cy="24.5" r="2.6" fill="#5d2e14"/><path d="M20 26.5v3.5" stroke="#5d2e14" stroke-width="2.4" stroke-linecap="round"/></svg>',
        chest: '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="15" width="30" height="19" rx="4" fill="#9d5b34" stroke="#5d2e14" stroke-width="2.5"/><path d="M6 16c0-5 5-8 14-8s14 3 14 8H6z" fill="#c67843" stroke="#5d2e14" stroke-width="2.5"/><rect x="5" y="15" width="30" height="4" fill="#fbbf24" stroke="#5d2e14" stroke-width="1.8"/><rect x="16.5" y="13.5" width="7" height="9" rx="2" fill="#fde047" stroke="#5d2e14" stroke-width="2"/><circle cx="20" cy="18" r="1.5" fill="#5d2e14"/></svg>'
    };

    const ACHIEVEMENTS = [
        { id: 'first_merge', title: 'Первая пара', desc: 'Соедините 2 любых плода в игре', target: 1, stat: 'totalMerges', reward: 15 },
        { id: 'combo_3', title: 'Ловкая рука', desc: 'Сделайте комбо x3 за один бросок', target: 3, stat: 'bestCombo', reward: 30 },
        { id: 'merges_100', title: 'Сотня закруток', desc: 'Выполните 100 слияний плодов', target: 100, stat: 'totalMerges', reward: 60 },
        { id: 'craft_pumpkin', title: 'Дынный магнат', desc: 'Вырастите 5 спелых дачных дынь', target: 5, stat: 'pumpkinsCrafted', reward: 50 },
        { id: 'craft_pickle_jar', title: 'Мастер засола', desc: 'Закатайте Банку с огурчиками', target: 1, stat: 'pickleJarsCrafted', reward: 80 },
        { id: 'craft_golden_jar', title: 'Золотой пасечник', desc: 'Добудьте бочонок Золотого мёда', target: 1, stat: 'goldenJarsCrafted', reward: 150 },
        { id: 'campaign_6', title: 'Осенний урожай', desc: 'Выполните 6 заказов в Кампании', target: 6, stat: 'completedLevelsCount', reward: 90 },
        { id: 'score_1500', title: 'Полный погреб', desc: 'Наберите 1500 очков в одной игре', target: 1500, stat: 'highScore', reward: 100 }
    ];

    const FRUIT_LORE = [
        'Лесная крупная черника прямо с утренней росы.',
        'Сладкая ароматная клубничка с солнечной грядки.',
        'Хрустящие пупырчатые огурчики прямо из парника!',
        'Спелый мясистый томат с плодородной теплицы.',
        'Бархатный медовый персик, согретый южным солнцем.',
        'Сладкая сетчатая дыня к осеннему столу.',
        'Фирменная трёхлитровая банка хрустящих огурчиков с укропом.',
        'Янтарный бочонок золотого мёда — главный трофей зимы!'
    ];

    const DAILY_QUEST_POOL = [
        { id: 'dq_merges', title: 'Утренняя разминка', desc: 'Соедините плоды 25 раз', stat: 'merges', target: 25, rewardCoins: 35, rewardXp: 40, iconKey: 'scoop' },
        { id: 'dq_combos', title: 'Цепная реакция', desc: 'Сделайте 4 комбо-цепочки (x2+)', stat: 'combos', target: 4, rewardCoins: 45, rewardXp: 50, iconKey: 'joker' },
        { id: 'dq_apples', title: 'Хруст с грядки', desc: 'Соберите 4 порции огурчиков', stat: 'apples', target: 4, rewardCoins: 40, rewardXp: 45, iconKey: 'recipes' },
        { id: 'dq_zucchini', title: 'Персиковая пора', desc: 'Вырастите 2 садовых персика', stat: 'zucchinis', target: 2, rewardCoins: 50, rewardXp: 55, iconKey: 'orders' },
        { id: 'dq_pumpkin', title: 'Гордость бахчи', desc: 'Вырастите спелую дачную дыню', stat: 'pumpkins', target: 1, rewardCoins: 60, rewardXp: 65, iconKey: 'coin' },
        { id: 'dq_score', title: 'Богатый сбор', desc: 'Наберите 600 очков за день', stat: 'dailyScore', target: 600, rewardCoins: 50, rewardXp: 55, iconKey: 'book' },
        { id: 'dq_orders', title: 'Сезонный подряд', desc: 'Выполните 1 заказ на зиму', stat: 'ordersWon', target: 1, rewardCoins: 65, rewardXp: 70, iconKey: 'orders' },
        { id: 'dq_jars', title: 'Хрустящий запас', desc: 'Закатайте Банку огурчиков', stat: 'jars', target: 1, rewardCoins: 75, rewardXp: 80, iconKey: 'shake' }
    ];

    const DAILY_BONUS_CHEST = {
        rewardCoins: 80,
        rewardJoker: 1
    };

    const SNT_BOARD_MASTERS = [
        { name: 'Сосед Кузьмич', title: 'Любитель ягод', tier: 1, score: 300 },
        { name: 'Тётя Валя', title: 'Хозяйка теплицы', tier: 3, score: 700 },
        { name: 'Агроном Петрович', title: 'Знаток персиков', tier: 4, score: 1300 },
        { name: 'Бабушка Нина', title: 'Мастер дынь', tier: 5, score: 2100 },
        { name: 'Шеф Закаток Лев', title: 'Мастер рассола', tier: 6, score: 3200 },
        { name: 'Зоя Павловна', title: 'Председатель СНТ', tier: 7, score: 4600 },
        { name: 'Дед Макар', title: 'Легенда пасеки', tier: 7, score: 6500 }
    ];

    function hashDateKey(dateKey) {
        const str = String(dateKey || '2026-01-01');
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function getDailyQuests(dateKey) {
        const seed = hashDateKey(dateKey);
        const bucketA = ['dq_merges', 'dq_combos', 'dq_score'];
        const bucketB = ['dq_apples', 'dq_zucchini'];
        const bucketC = ['dq_pumpkin', 'dq_orders', 'dq_jars'];
        const pickedIds = [
            bucketA[seed % bucketA.length],
            bucketB[(seed >>> 3) % bucketB.length],
            bucketC[(seed >>> 6) % bucketC.length]
        ];
        const map = {};
        for (let i = 0; i < DAILY_QUEST_POOL.length; i++) {
            map[DAILY_QUEST_POOL[i].id] = DAILY_QUEST_POOL[i];
        }
        return pickedIds.map(function (id) { return map[id]; }).filter(Boolean);
    }

    window.DachaContent = {
        CAMPAIGN_LEVELS,
        RANKS,
        CELLAR_THEMES,
        SHOP_ITEMS,
        SHOP_UPGRADES,
        GAME_ICONS,
        ACHIEVEMENTS,
        FRUIT_LORE,
        DAILY_QUEST_POOL,
        DAILY_BONUS_CHEST,
        SNT_BOARD_MASTERS,
        getDailyQuests,
        getRank(xp) {
            let current = RANKS[0];
            for (let i = 0; i < RANKS.length; i++) {
                if (xp >= RANKS[i].minXp) current = RANKS[i];
            }
            return current;
        }
    };
})();
