// Balanced, anti-inflation catalog for Token Farm & Pond
// Pure semantic icon keys (ZERO Unicode emojis — rendered via bespoke SVG artwork in ui/art.mjs).

export const MAX_LEVEL = 10;
export const MAX_PLOTS = 12;
export const MAX_POND_SLOTS = 6;

export const LEVEL_XP_REQ = [0, 35, 55, 80, 110, 145, 185, 230, 280, 340, 0];

export const PLOT_SPEED_BONUS = [0, 0, 0.05, 0.09, 0.13, 0.17, 0.20, 0.23, 0.25, 0.28, 0.30];
export const PLOT_QUALITY_BONUS = [0, 0, 0.04, 0.08, 0.12, 0.16, 0.19, 0.22, 0.25, 0.28, 0.30];
export const PLOT_MOISTURE_SAVE = [0, 0, 0.03, 0.06, 0.09, 0.12, 0.15, 0.18, 0.20, 0.23, 0.25];

export const SPECIES_VALUE_MULT = [1, 1.00, 1.07, 1.13, 1.19, 1.24, 1.29, 1.33, 1.37, 1.41, 1.45];

export const PLOT_UNLOCK_COSTS = {
  4: 70,
  5: 105,
  6: 145,
  7: 190,
  8: 240,
  9: 295,
  10: 355,
  11: 420,
  12: 490,
};

export const POND_UNLOCK_COSTS = {
  3: 80,
  4: 130,
  5: 185,
  6: 250,
};

export const TANK_LEVELS = [
  { level: 1, cap: 30, costTokens: 0, label: '陶土水缸' },
  { level: 2, cap: 45, costTokens: 45, label: '青石蓄水池' },
  { level: 3, cap: 65, costTokens: 80, label: '竹筒引泉槽' },
  { level: 4, cap: 85, costTokens: 120, label: '灵溪水塔' },
  { level: 5, cap: 110, costTokens: 170, label: '云露观雨亭' },
];

export const WATER_PACKS = [
  { id: 'scoop', name: '小水瓢', water: 6, costTokens: 8, desc: '日常点浇，轻巧补水' },
  { id: 'bucket', name: '竹木水桶', water: 16, costTokens: 20, desc: '划算实惠，够浇多轮' },
  { id: 'rain', name: '灵泉甘露雨', water: 12, costTokens: 40, rainAll: true, desc: '全田浇满 + 鱼塘满氧 + 12 单位入库' },
];

export const COIN_WATER_PACK = {
  id: 'coin_bucket',
  name: '集市挑水',
  water: 4,
  costCoins: 24,
  desc: '用多余农庄币向村口挑一担清水',
};

// 8 balanced crops: strictly 4.33 - 4.67 net coins/min
export const CROPS = {
  bokchoy: {
    id: 'bokchoy',
    name: '嫩青菜',
    color: '#4a9e5b',
    accent: '#9ee084',
    growSec: 90,
    seedCost: 3,
    baseSell: 10,
    waterUse: 1,
    xpBase: 10,
    preferredWeather: 'cloudy',
    synergyText: '固氮养土，收获后下一轮不降地力',
    traits: {
      3: '抗旱芽：缺水时仍保持 55% 生长速度',
      6: '固氮根：收获额外 +4 地块经验',
      9: '翡翠叶：精品概率额外 +10%',
    },
  },
  radish: {
    id: 'radish',
    name: '脆萝卜',
    color: '#e0723a',
    accent: '#f8be86',
    growSec: 120,
    seedCost: 4,
    baseSell: 13,
    waterUse: 1,
    xpBase: 13,
    preferredWeather: 'sunny',
    synergyText: '深根松土，收获额外 +3 地块经验',
    traits: {
      3: '深根松土：收获地块经验 +25%',
      6: '脆甜心：完成订单时额外 +3 币',
      9: '双生根：20% 概率返还 1 颗种子',
    },
  },
  rice: {
    id: 'rice',
    name: '糯稻谷',
    color: '#d4a334',
    accent: '#f4d97c',
    growSec: 180,
    seedCost: 6,
    baseSell: 19,
    waterUse: 2,
    xpBase: 18,
    preferredWeather: 'rainy',
    synergyText: '稻糠落塘，收获必得 1 份虫饵喂鱼',
    traits: {
      3: '稻糠丰收：收获必得 1 份虫饵',
      6: '水田耐涝：雨天生长额外 +12%',
      9: '金穗满仓：金穗概率 +10%',
    },
  },
  strawberry: {
    id: 'strawberry',
    name: '奶油草莓',
    color: '#dc4e64',
    accent: '#f898a8',
    growSec: 210,
    seedCost: 8,
    baseSell: 24,
    waterUse: 2,
    xpBase: 21,
    preferredWeather: 'rainbow',
    synergyText: '香甜诱人，自带 +8% 精品与金穗概率',
    traits: {
      3: '馥郁果香：精品概率 +8%',
      6: '露水甜度：彩虹或晴天额外 +10% 售价',
      9: '走茎繁育：25% 概率返还 1 颗种子',
    },
  },
  tomato: {
    id: 'tomato',
    name: '樱桃番茄',
    color: '#d64538',
    accent: '#f78e7c',
    growSec: 240,
    seedCost: 8,
    baseSell: 26,
    waterUse: 2,
    xpBase: 24,
    preferredWeather: 'sunny',
    synergyText: '喜阳高产，晴天生长速度 +15%',
    traits: {
      3: '向阳枝：晴天生长 +15%',
      6: '丰盈果串：35% 概率额外掉 1 份虫饵',
      9: '红玉光泽：售价稳定 +8%',
    },
  },
  corn: {
    id: 'corn',
    name: '甜玉米',
    color: '#e0ae24',
    accent: '#fce078',
    growSec: 300,
    seedCost: 10,
    baseSell: 33,
    waterUse: 2,
    xpBase: 30,
    preferredWeather: 'sunny',
    synergyText: '玉米须招虫，收获稳定获得虫饵',
    traits: {
      3: '金须诱虫：收获稳定得 1 至 2 份虫饵',
      6: '耐热高秆：水分蒸发减缓 15%',
      9: '蜜粒饱满：精品概率 +12%',
    },
  },
  lotus: {
    id: 'lotus',
    name: '睡莲藕',
    color: '#cc689c',
    accent: '#f4b4d4',
    growSec: 360,
    seedCost: 12,
    baseSell: 40,
    waterUse: 3,
    xpBase: 36,
    preferredWeather: 'rainy',
    synergyText: '净水共生，收获为鱼塘恢复 +15% 含氧',
    traits: {
      3: '净水清莲：收获为鱼塘 +15% 含氧量',
      6: '莲泥润田：收获赠 1 份富氧塘水',
      9: '并蒂金莲：金穗概率 +12%',
    },
  },
  tea: {
    id: 'tea',
    name: '碧螺茶芽',
    color: '#3a8f67',
    accent: '#84d4ab',
    growSec: 420,
    seedCost: 14,
    baseSell: 45,
    waterUse: 2,
    xpBase: 42,
    preferredWeather: 'cloudy',
    synergyText: '长时挂机优选，需水少且雨雾天加速 +15%',
    traits: {
      3: '云雾润芽：多云或细雨生长 +15%',
      6: '耐放茶韵：成熟稳健，额外 +5 地块经验',
      9: '明前特级：精品与金穗概率 +12%',
    },
  },
};

export const CROP_IDS = Object.keys(CROPS);

// 6 balanced fish species: strictly 4.43 - 4.67 net coins/min
export const FISH = {
  shrimp: {
    id: 'shrimp',
    name: '河虾群',
    color: '#e57456',
    growSec: 90,
    fryCost: 4,
    baseSell: 11,
    xpBase: 10,
    aquaponicsNote: '清道夫，在塘时减缓含氧消耗 20%',
    traits: {
      3: '清藻能手：减缓鱼塘缺氧',
      6: '跃动群游：收获必得 1 份塘泥水',
      9: '晶莹青虾：精品概率 +10%',
    },
  },
  crucian: {
    id: 'crucian',
    name: '小鲫鱼',
    color: '#5399cc',
    growSec: 120,
    fryCost: 5,
    baseSell: 14,
    xpBase: 13,
    aquaponicsNote: '皮实好养，低含氧也能正常成长',
    traits: {
      3: '耐低氧：缺氧时仍保持 78% 速度',
      6: '银鳞丰腴：收获 +3 额外鱼种经验',
      9: '双尾欢跃：20% 概率返还 1 尾鱼苗',
    },
  },
  puffer: {
    id: 'puffer',
    name: '胖河豚',
    color: '#de9f35',
    growSec: 210,
    fryCost: 8,
    baseSell: 24,
    xpBase: 21,
    aquaponicsNote: '爱吐泡泡，野生垂钓冒泡更快出现',
    traits: {
      3: '泡泡达人：野生冒泡刷新提速 20%',
      6: '圆滚福气：手钓成功额外 +2 农庄币',
      9: '黄金河豚：金品概率 +10%',
    },
  },
  koi: {
    id: 'koi',
    name: '锦鲤宝宝',
    color: '#e6583a',
    growSec: 240,
    fryCost: 9,
    baseSell: 27,
    xpBase: 24,
    aquaponicsNote: '锦鲤护田，在塘时全场作物精品率 +5%',
    traits: {
      3: '祥瑞锦鲤：在塘时农田精品率 +5%',
      6: '跃龙门：彩虹天生长 +20%',
      9: '御锦风华：精品概率 +12%',
    },
  },
  crab: {
    id: 'crab',
    name: '清水蟹',
    color: '#cb4d3d',
    growSec: 300,
    fryCost: 11,
    baseSell: 34,
    xpBase: 30,
    aquaponicsNote: '爱翻池底，收获必带 2 份富氧塘泥水',
    traits: {
      3: '翻泥能手：收获必得 2 份富氧塘水',
      6: '青壳满黄：精品售价额外 +6%',
      9: '蟹肥菊黄：完成订单额外 +4 币',
    },
  },
  turtle: {
    id: 'turtle',
    name: '灵纹小龟',
    color: '#3f9468',
    growSec: 420,
    fryCost: 15,
    baseSell: 46,
    xpBase: 42,
    aquaponicsNote: '悠闲长寿，在塘时全农田蒸发减缓 15%',
    traits: {
      3: '聚湿龟息：在塘时全田蒸发 -15%',
      6: '慢享长乐：不耗氧气，收获赠 2 份塘水',
      9: '玄玉灵甲：金品概率 +12%',
    },
  },
};

export const FISH_IDS = Object.keys(FISH);

export const WEATHERS = {
  sunny: {
    id: 'sunny',
    name: '晴朗微风',
    iconKey: 'sun',
    desc: '番茄与玉米生长 +15%，水分正常蒸发',
    evapMult: 1.0,
    autoWaterPerMin: 0,
    qualityBonus: 0.03,
  },
  cloudy: {
    id: 'cloudy',
    name: '多云凉爽',
    iconKey: 'cloud',
    desc: '蒸发减半，青菜与茶芽生长 +12%',
    evapMult: 0.5,
    autoWaterPerMin: 0,
    qualityBonus: 0.04,
  },
  rainy: {
    id: 'rainy',
    name: '绵绵细雨',
    iconKey: 'rain',
    desc: '自动润田，稻谷与睡莲加速 +15%',
    evapMult: 0.15,
    autoWaterPerMin: 9,
    qualityBonus: 0.05,
  },
  rainbow: {
    id: 'rainbow',
    name: '雨后彩虹',
    iconKey: 'rainbow',
    desc: '全农场精品与金穗率 +12%，垂钓好运',
    evapMult: 0.7,
    autoWaterPerMin: 2,
    qualityBonus: 0.12,
  },
};

export const WEATHER_IDS = Object.keys(WEATHERS);

export const DECORATIONS = [
  { id: 'scarecrow', name: '草帽稻草人', costCoins: 65, zone: 'yard', defaultSpot: 'field_left', desc: '立在田埂边替你看守麦浪，微风轻晃' },
  { id: 'windchime', name: '青竹风铃架', costCoins: 95, zone: 'yard', defaultSpot: 'house_front', desc: '竹架风铃随微风轻摆，清脆悦耳' },
  { id: 'lantern', name: '苔藓石灯笼', costCoins: 130, zone: 'any', defaultSpot: 'pond_shore_l', desc: '夜间点亮暖黄灯光，映照鱼塘石阶' },
  { id: 'bridge', name: '荷塘小木桥', costCoins: 175, zone: 'pond', defaultSpot: 'pond_bridge', desc: '架在院中鱼塘上的迷你木拱桥' },
  { id: 'koinobori', name: '迷你鲤鱼旗', costCoins: 220, zone: 'any', defaultSpot: 'hill_right', desc: '双色鲤鱼旗随天气微风高高飘扬' },
  { id: 'pavilion', name: '摸鱼小茶亭', costCoins: 290, zone: 'yard', defaultSpot: 'garden_top', desc: '泡一壶碧螺茶，听雨赏鱼好去处' },
  { id: 'mailbox', name: '田园红信箱', costCoins: 55, zone: 'yard', defaultSpot: 'gate_left', desc: '立在院门边的复古铁皮信箱，随时收信' },
  { id: 'flowerbed', name: '绣球花坛', costCoins: 85, zone: 'yard', defaultSpot: 'house_side', desc: '石砌圆花坛里簇拥着盛开的绣球花' },
  { id: 'haystack', name: '金穗草垛', costCoins: 110, zone: 'yard', defaultSpot: 'field_bottom_l', desc: '晒得松软的丰收草垛，插着一把木叉' },
  { id: 'doghouse', name: '守园柴犬窝', costCoins: 155, zone: 'yard', defaultSpot: 'yard_mid_l', desc: '经典农庄小木窝，呆萌柴犬探头摇尾' },
  { id: 'swing', name: '树荫木秋千', costCoins: 195, zone: 'yard', defaultSpot: 'front_right', desc: '午休摸鱼时荡一荡的原木小秋千' },
  { id: 'windmill', name: '荷兰小风车', costCoins: 260, zone: 'yard', defaultSpot: 'hill_left', desc: '风车叶片随风转动，AI 思考时转得更欢' },
];

export const FARM_SKIN_SLOTS = ['house', 'fence', 'backdrop', 'well'];

export const FARM_SKIN_SLOT_LABELS = {
  house: '农舍主屋',
  fence: '庭院围栏',
  backdrop: '远景草地',
  well: '水井风貌',
};

export const FARM_SKINS = {
  house: [
    { id: 'cottage', name: '原木茅舍', costCoins: 0, desc: '质朴温馨的农庄初始木屋' },
    { id: 'redbrick', name: '红瓦农庄', costCoins: 150, desc: '经典红瓦坡顶与暖木门廊的田园农舍' },
    { id: 'courtyard', name: '青瓦竹院', costCoins: 210, desc: '白墙黛瓦马头墙，自带江南庭院雅韵' },
    { id: 'greenhouse', name: '玻璃阳光花房', costCoins: 280, desc: '通透拱形玻璃花房，绿意与暖灯交织' },
  ],
  fence: [
    { id: 'wood', name: '原木篱笆', costCoins: 0, desc: '朴素耐看的田园木栅栏' },
    { id: 'white', name: '白漆田园栏', costCoins: 110, desc: '清新洁白的经典尖顶农场围栏' },
    { id: 'bamboo', name: '翠竹矮篱', costCoins: 160, desc: '麻绳扎结的青翠竹篱，清风雅致' },
    { id: 'wrought', name: '雕花庄园栏', costCoins: 230, desc: '炭黑锻铁配金顶柱头的精致矮栏' },
  ],
  backdrop: [
    { id: 'meadow', name: '晨曦田园', costCoins: 0, desc: '明朗翠绿的丘陵草坡与晴空远山' },
    { id: 'sakura', name: '樱花山谷', costCoins: 140, desc: '粉霞山坡与春日落樱微风' },
    { id: 'jiangnan', name: '烟雨江南', costCoins: 180, desc: '水墨青黛远山与朦胧水乡白墙' },
    { id: 'autumn', name: '金秋枫林', costCoins: 220, desc: '层林尽染的琥珀色丰收牧场' },
  ],
  well: [
    { id: 'wooden', name: '木架压水井', costCoins: 0, desc: '经典手摇压井配原木水桶' },
    { id: 'stone', name: '青石古井', costCoins: 120, desc: '苔痕斑驳的青石井栏与瓦顶井亭' },
    { id: 'waterwheel', name: '竹筒引泉轮', costCoins: 185, desc: '缓缓转动的引泉水车与石水槽' },
    { id: 'fountain', name: '白玉灵泉池', costCoins: 250, desc: '三层雕石涌泉，水花清冽飞溅' },
  ],
};

export const DEFAULT_FARM_EQUIPPED = {
  house: 'cottage',
  fence: 'wood',
  backdrop: 'meadow',
  well: 'wooden',
};

export const DEFAULT_OWNED_SKINS = [
  'house:cottage',
  'fence:wood',
  'backdrop:meadow',
  'well:wooden',
];

// Curated 2.5D isometric placement spots on the 960x468 courtyard scene (zero overlap with plots/house/well)
export const FARM_DECOR_SPOTS = [
  { id: 'hill_left', label: '农舍左丘', x: 76, y: 192, zone: 'yard', scale: 0.9, layer: 'back' },
  { id: 'house_side', label: '屋侧花畦', x: 306, y: 178, zone: 'yard', scale: 0.9, layer: 'back' },
  { id: 'garden_top', label: '北坡观景台', x: 484, y: 154, zone: 'yard', scale: 0.92, layer: 'back' },
  { id: 'pond_shore_l', label: '池畔左岸', x: 628, y: 192, zone: 'any', scale: 0.92, layer: 'back' },
  { id: 'pond_bridge', label: '荷塘水心', x: 798, y: 210, zone: 'pond', scale: 1.02, layer: 'pond' },
  { id: 'hill_right', label: '东岸高坡', x: 898, y: 170, zone: 'any', scale: 0.92, layer: 'back' },
  { id: 'house_front', label: '屋前庭院', x: 204, y: 232, zone: 'yard', scale: 0.9, layer: 'back' },
  { id: 'yard_mid_l', label: '左院草坪', x: 134, y: 344, zone: 'yard', scale: 0.96, layer: 'front' },
  { id: 'field_left', label: '田埂西侧', x: 226, y: 366, zone: 'yard', scale: 0.96, layer: 'front' },
  { id: 'pond_shore_b', label: '池塘南岸', x: 748, y: 332, zone: 'any', scale: 0.96, layer: 'front' },
  { id: 'pond_shore_r', label: '东畔石阶', x: 892, y: 320, zone: 'any', scale: 0.96, layer: 'front' },
  { id: 'gate_left', label: '院门左侧', x: 88, y: 424, zone: 'yard', scale: 0.98, layer: 'front' },
  { id: 'field_bottom_l', label: '南田草坪', x: 296, y: 430, zone: 'yard', scale: 0.98, layer: 'front' },
  { id: 'front_right', label: '右前树荫', x: 658, y: 418, zone: 'yard', scale: 1.0, layer: 'front' },
  { id: 'corner_br', label: '东南花园', x: 826, y: 408, zone: 'yard', scale: 1.0, layer: 'front' },
];

export function isDecorCompatibleWithSpot(decor, spot) {
  if (!decor || !spot) return false;
  if (decor.zone === 'pond') return spot.zone === 'pond';
  if (spot.zone === 'pond') return false;
  return true;
}

export const WILD_CATCHES = [
  { id: 'drift_note', name: '职场漂流瓶', coins: 8, xpBonus: 6, flavor: '里面写着：带薪喝水，益寿延年。' },
  { id: 'pearl_clam', name: '微光河蚌', coins: 14, xpBonus: 8, flavor: '蚌壳里滚出一颗圆润的小珍珠。' },
  { id: 'silver_minnow', name: '野生银鲦', coins: 11, xpBonus: 7, flavor: '水花一溅，肥美又机灵。' },
  { id: 'seed_pouch', name: '遗落种子袋', coins: 6, randomSeed: true, xpBonus: 5, flavor: '防水布包里藏着饱满的良种。' },
  { id: 'rain_shell', name: '聚露海螺', coins: 7, bonusWater: 2, xpBonus: 5, flavor: '倒出 2 单位清冽的灵泉水。' },
  { id: 'golden_loach', name: '金尾泥鳅', coins: 18, bonusPondWater: 1, xpBonus: 10, flavor: '滑溜溜的稀客，还带起一捧肥沃塘泥。' },
];

export const SLACK_QUOTES = [
  '带薪种地，心情美丽。',
  '模型在深度思考，地里的番茄正在加速抽芽。',
  '每一笔 Token 都在滋润今天的稻穗。',
  '别急，慢养的田地和鱼一样有回甘。',
  '适当放空三十秒，思路自己会清晰。',
  '雨停了，去看看锦鲤冒泡了没有。',
  '轮作养地，就像工作和摸鱼交替进行。',
  '有 Token 就种几株灵豆，僵尸只敢按你的预算排队来送金币。',
];

// Token-Driven Lawn Defense (PvZ) Catalog — Strict Anti-Inflation & Fair Wave Tiers
// Zero Unicode emojis; every plant & zombie is rendered via bespoke vector Canvas/SVG code.
export const DEFENSE_PLANTS = {
  peashooter: {
    id: 'peashooter',
    name: '灵豆射手',
    costTokens: 6,
    hp: 100,
    dmg: 22,
    fireSec: 1.45,
    burst: 1,
    cooldownSec: 2.5,
    dpsScore: 15,
    role: '主力输出',
    accent: '#4aa85b',
    desc: '稳定发射灵豆，性价比最高的草坪主力',
  },
  sunbloom: {
    id: 'sunbloom',
    name: '聚能向阳花',
    costTokens: 5,
    hp: 85,
    dmg: 0,
    fireSec: 9.0,
    sunYield: 2,
    cooldownSec: 4.0,
    dpsScore: 4,
    role: '战术供能',
    accent: '#e0a624',
    desc: '每 9 秒凝聚 +2 战术灵能，助你零额外消耗补齐防线',
  },
  wallnut: {
    id: 'wallnut',
    name: '硬壳坚果',
    costTokens: 4,
    hp: 440,
    dmg: 0,
    fireSec: 0,
    cooldownSec: 6.0,
    dpsScore: 7,
    role: '前排肉盾',
    accent: '#b57b42',
    desc: '超高耐久硬壳挡路，给后排射手创造安全输出空间',
  },
  snowpea: {
    id: 'snowpea',
    name: '霜露寒冰豆',
    costTokens: 10,
    hp: 100,
    dmg: 20,
    fireSec: 1.5,
    burst: 1,
    slowPct: 0.42,
    slowSec: 3.6,
    cooldownSec: 4.5,
    dpsScore: 18,
    role: '减速控场',
    accent: '#39a3cc',
    desc: '发射冰霜弹使僵尸移速与啃咬减速 42%，稳控精英怪',
  },
  repeater: {
    id: 'repeater',
    name: '双发连珠藤',
    costTokens: 14,
    hp: 115,
    dmg: 22,
    fireSec: 1.5,
    burst: 2,
    cooldownSec: 5.5,
    dpsScore: 29,
    role: '双倍火力',
    accent: '#2c8a4b',
    desc: '单次齐射两枚灵豆，高效击破路障与铁桶装甲',
  },
  cherrybomb: {
    id: 'cherrybomb',
    name: '绯红爆裂果',
    costTokens: 12,
    hp: 120,
    dmg: 340,
    fireSec: 0,
    instantAoe: true,
    cooldownSec: 11.0,
    dpsScore: 16,
    role: '救场清屏',
    accent: '#d64545',
    desc: '落地瞬间引爆周围 3x3 范围高额伤害，关键时刻一键清场',
  },
};

export const DEFENSE_PLANT_IDS = Object.keys(DEFENSE_PLANTS);

export const DEFENSE_ZOMBIES = {
  walker: {
    id: 'walker',
    name: '摸鱼小僵',
    hp: 85,
    armorHp: 0,
    speed: 17.5,
    dps: 12,
    coinDrop: 4,
    threat: 6,
    minDeployedPower: 6,
    minSessionTokens: 0,
    accent: '#7a9478',
    desc: '基础轻甲僵尸，单株灵豆射手即可轻松击败',
  },
  conehead: {
    id: 'conehead',
    name: '路障工牌僵',
    hp: 85,
    armorHp: 105,
    speed: 16.5,
    dps: 14,
    coinDrop: 8,
    threat: 13,
    minDeployedPower: 15,
    minSessionTokens: 18,
    accent: '#d97a2b',
    desc: '佩戴路障护甲，需双株火力或坚果配合才会出动',
  },
  runner: {
    id: 'runner',
    name: '疾跑需求僵',
    hp: 130,
    armorHp: 0,
    speed: 26.5,
    dps: 15,
    coinDrop: 10,
    threat: 15,
    minDeployedPower: 22,
    minSessionTokens: 28,
    accent: '#c94c40',
    desc: '移速较快但护甲薄弱，极易被寒冰豆减速拦截',
  },
  buckethead: {
    id: 'buckethead',
    name: '铁桶加班僵',
    hp: 90,
    armorHp: 225,
    speed: 15.0,
    dps: 18,
    coinDrop: 15,
    threat: 22,
    minDeployedPower: 30,
    minSessionTokens: 40,
    accent: '#59748f',
    desc: '高耐久铁桶护头，仅在防线火力成型且投入足够 Token 后解锁',
  },
  juggernaut: {
    id: 'juggernaut',
    name: 'DDL 橄榄球僵',
    hp: 180,
    armorHp: 320,
    speed: 13.5,
    dps: 22,
    coinDrop: 26,
    threat: 36,
    minDeployedPower: 48,
    minSessionTokens: 65,
    accent: '#993640',
    desc: '高赏金精英首领，只在高战力防线就绪后现身送大额金币',
  },
};

export const DEFENSE_ZOMBIE_IDS = Object.keys(DEFENSE_ZOMBIES);

export const DEFENSE_WAVE_PACKS = [
  {
    id: 'patrol',
    name: '轻量巡逻潮',
    costTokens: 8,
    threatBudget: 15,
    maxCoinYield: 19,
    desc: '消耗 8 能量召唤轻度尸潮，按当前防线战力动态限强',
  },
  {
    id: 'guard',
    name: '标准攻防潮',
    costTokens: 16,
    threatBudget: 31,
    maxCoinYield: 39,
    desc: '消耗 16 能量召唤中等尸潮，掉落丰厚农庄币',
  },
  {
    id: 'elite',
    name: '精锐赏金潮',
    costTokens: 32,
    threatBudget: 64,
    maxCoinYield: 80,
    desc: '消耗 32 能量挑战精英赏金潮，高投入高回报且不超模',
  },
];

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function getXpReq(level) {
  if (level >= MAX_LEVEL) return 0;
  return LEVEL_XP_REQ[level] || 340;
}

export function addBoundedXp(entity, xpGain) {
  const prevLevel = entity.level;
  if (entity.level >= MAX_LEVEL) {
    entity.xp = 0;
    return { leveledUp: false, prevLevel, newLevel: MAX_LEVEL };
  }
  entity.xp = Math.round((entity.xp || 0) + xpGain);
  while (entity.level < MAX_LEVEL) {
    const req = getXpReq(entity.level);
    if (entity.xp >= req) {
      entity.xp -= req;
      entity.level += 1;
    } else {
      break;
    }
  }
  if (entity.level >= MAX_LEVEL) entity.xp = 0;
  return { leveledUp: entity.level > prevLevel, prevLevel, newLevel: entity.level };
}
