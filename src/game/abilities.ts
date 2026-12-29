export type AbilityRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type RunnerAbilityId =
  | 'swap'
  | 'flashbang'
  | 'clones'
  | 'ant'
  | 'bubble'
  | 'ghost'
  | 'sugar'
  | 'spring'
  | 'playdead'
  | 'confetti'
  | 'bandage'
  | 'popupbox';

export type SniperAbilityId =
  | 'freeze_shot'
  | 'thermal_pulse'
  | 'rapid_bolt'
  | 'shockwave';

export type AbilityId = RunnerAbilityId | SniperAbilityId;

export interface AbilityDef {
  id: AbilityId;
  role: 'runner' | 'sniper';
  name: string;
  shortLabel: string;
  description: string;
  rarity: AbilityRarity;
  cooldown: number;
  duration: number;
  code: string;
  accent: string;
}

export const RARITY_COLORS: Record<AbilityRarity, { color: string; bg: string; label: string }> = {
  common: { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', label: 'YAYGIN' },
  rare: { color: '#a855f7', bg: 'rgba(168, 85, 247, 0.18)', label: 'NADİR' },
  epic: { color: '#ec4899', bg: 'rgba(236, 72, 153, 0.18)', label: 'EPİK' },
  legendary: { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.22)', label: 'EFSANEVİ' },
};

export const RUNNER_ABILITIES: AbilityDef[] = [
  {
    id: 'swap',
    role: 'runner',
    name: 'Rastgele Yer Değiştirme',
    shortLabel: 'YER DEĞİŞTİR',
    description: 'Başka bir koşucu ile anında yer değiştir.',
    rarity: 'rare',
    cooldown: 25,
    duration: 0.5,
    code: 'SWP',
    accent: '#a855f7',
  },
  {
    id: 'flashbang',
    role: 'runner',
    name: 'Sniper Kör Etme',
    shortLabel: 'FLAŞ',
    description: 'Sniper ekranını 2 sn bembeyaz flaşla kör et.',
    rarity: 'legendary',
    cooldown: 22,
    duration: 2.8,
    code: 'FLS',
    accent: '#f59e0b',
  },
  {
    id: 'clones',
    role: 'runner',
    name: 'Gölge Klonlama',
    shortLabel: 'KLONLA',
    description: 'Kapıya koşan 2 adet sahte AI klon çıkar.',
    rarity: 'epic',
    cooldown: 20,
    duration: 6,
    code: 'CLN',
    accent: '#ec4899',
  },
  {
    id: 'ant',
    role: 'runner',
    name: 'Karınca Modu',
    shortLabel: 'MİNİ BOY',
    description: '5 sn boyunca %45 boyuta ve hitboxa küçül.',
    rarity: 'rare',
    cooldown: 18,
    duration: 5,
    code: 'ANT',
    accent: '#a855f7',
  },
  {
    id: 'bubble',
    role: 'runner',
    name: 'Sabun Köpüğü Kalkanı',
    shortLabel: 'KALKAN',
    description: '5 sn boyunca 1 Sniper mermisini sıfır hasarla em.',
    rarity: 'legendary',
    cooldown: 26,
    duration: 5,
    code: 'SHD',
    accent: '#f59e0b',
  },
  {
    id: 'ghost',
    role: 'runner',
    name: 'Hayalet Modu',
    shortLabel: 'HAYALET',
    description: '4 sn boyunca %92 şeffaf ve sessiz ol.',
    rarity: 'epic',
    cooldown: 24,
    duration: 4,
    code: 'GHT',
    accent: '#ec4899',
  },
  {
    id: 'sugar',
    role: 'runner',
    name: 'Şeker Krizi',
    shortLabel: 'TURBO HIZ',
    description: '3.5 sn boyunca +%75 turbo koşu hızı.',
    rarity: 'common',
    cooldown: 16,
    duration: 3.5,
    code: 'TRB',
    accent: '#38bdf8',
  },
  {
    id: 'spring',
    role: 'runner',
    name: 'Süper Yay',
    shortLabel: 'MEGA ZIPLA',
    description: '2.5x yükseğe ve ileriye fırlatır.',
    rarity: 'common',
    cooldown: 15,
    duration: 0.6,
    code: 'SPR',
    accent: '#38bdf8',
  },
  {
    id: 'playdead',
    role: 'runner',
    name: 'Sahte Ölüm',
    shortLabel: 'SAHTE ÖLÜM',
    description: '4 sn yere devrilip ölü taklidi yap.',
    rarity: 'common',
    cooldown: 18,
    duration: 4,
    code: 'DED',
    accent: '#38bdf8',
  },
  {
    id: 'confetti',
    role: 'runner',
    name: 'Konfeti Sis Bombası',
    shortLabel: 'KONFETİ SİS',
    description: '6 sn görüş ve lazer kesen renkli sis bırak.',
    rarity: 'common',
    cooldown: 20,
    duration: 6,
    code: 'CNF',
    accent: '#38bdf8',
  },
  {
    id: 'bandage',
    role: 'runner',
    name: 'Acil Bandaj',
    shortLabel: 'BANDAJ',
    description: 'Yaralıysan iyileş, sağlamsan hız bonusu al.',
    rarity: 'rare',
    cooldown: 22,
    duration: 3,
    code: 'MED',
    accent: '#a855f7',
  },
  {
    id: 'popupbox',
    role: 'runner',
    name: 'Taşınabilir Siper',
    shortLabel: 'SİPER KOY',
    description: 'Önüne anında kırılabilir dev Lego/karton siper koy.',
    rarity: 'epic',
    cooldown: 24,
    duration: 8,
    code: 'BOX',
    accent: '#ec4899',
  },
];

export const SNIPER_ABILITIES: AbilityDef[] = [
  {
    id: 'freeze_shot',
    role: 'sniper',
    name: 'Buz Mermisi',
    shortLabel: 'BUZ MERMİ',
    description: 'Sonraki isabet hedefi 2.5 sn buz küpüne dondurur.',
    rarity: 'epic',
    cooldown: 18,
    duration: 10,
    code: 'ICE',
    accent: '#38bdf8',
  },
  {
    id: 'thermal_pulse',
    role: 'sniper',
    name: 'Termal Bakış',
    shortLabel: 'X-RAY',
    description: '3 sn ayakta/eğilen kaçakları duvar arkasından gör.',
    rarity: 'rare',
    cooldown: 20,
    duration: 3,
    code: 'XRY',
    accent: '#a855f7',
  },
  {
    id: 'rapid_bolt',
    role: 'sniper',
    name: 'Hızlı Sürgü',
    shortLabel: 'SERİ ATIŞ',
    description: '5 sn sürgü çekme beklemesi sıfırlanır.',
    rarity: 'legendary',
    cooldown: 18,
    duration: 5,
    code: 'RPD',
    accent: '#f59e0b',
  },
  {
    id: 'shockwave',
    role: 'sniper',
    name: 'Şok Dalgası',
    shortLabel: 'ŞOK DALGA',
    description: 'Sonraki mermi 4m çevredeki kaçakları siperden savurur.',
    rarity: 'epic',
    cooldown: 20,
    duration: 10,
    code: 'SHK',
    accent: '#ec4899',
  },
];

export const ALL_ABILITIES: Record<AbilityId, AbilityDef> = [...RUNNER_ABILITIES, ...SNIPER_ABILITIES].reduce(
  (acc, ab) => {
    acc[ab.id] = ab;
    return acc;
  },
  {} as Record<AbilityId, AbilityDef>
);

export function getAbilityPoolForRole(role: 'runner' | 'sniper'): AbilityDef[] {
  return role === 'sniper' ? SNIPER_ABILITIES : RUNNER_ABILITIES;
}

export function pickRandomAbility(role: 'runner' | 'sniper'): AbilityDef {
  const pool = getAbilityPoolForRole(role);
  return pool[Math.floor(Math.random() * pool.length)];
}
