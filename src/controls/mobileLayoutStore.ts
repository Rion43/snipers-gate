import { create } from 'zustand';

export type MobileBtnId =
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'item'
  | 'emote'
  | 'ability'
  | 'sniperFire'
  | 'sniperFireLeft'
  | 'sniperScope'
  | 'sniperReload'
  | 'sniperBreath'
  | 'sniperThermal';

export interface MobileBtnPos {
  /** Percentage from left edge (0..100) */
  xPct: number;
  /** Percentage from top edge (0..100) */
  yPct: number;
  /** Scale multiplier (0.75..1.35) */
  scale: number;
  /** Opacity (0.3..1.0) */
  opacity: number;
}

// Default PUBG Mobile / COD Mobile Ergonomic Landscape Layout!
// Jump = upper-right, Prone = bottom-right, Crouch = bottom-left of arc,
// Item = mid-upper-right, Special Ability = upper-mid-left/center-right!
export const DEFAULT_MOBILE_LAYOUT: Record<MobileBtnId, MobileBtnPos> = {
  // Runner Controls (PUBG Mobile Arc)
  jump: { xPct: 91, yPct: 62, scale: 1.0, opacity: 0.88 },
  prone: { xPct: 91, yPct: 84, scale: 1.0, opacity: 0.88 },
  crouch: { xPct: 81, yPct: 82, scale: 1.0, opacity: 0.88 },
  item: { xPct: 80, yPct: 62, scale: 1.0, opacity: 0.92 },
  emote: { xPct: 72, yPct: 83, scale: 0.9, opacity: 0.72 },
  ability: { xPct: 69, yPct: 58, scale: 1.0, opacity: 0.95 },

  // Sniper Controls (PUBG Mobile Sniper Ergonomics)
  sniperFire: { xPct: 91, yPct: 80, scale: 1.0, opacity: 0.92 },
  sniperFireLeft: { xPct: 9, yPct: 30, scale: 1.0, opacity: 0.88 },
  sniperScope: { xPct: 81, yPct: 74, scale: 1.0, opacity: 0.9 },
  sniperReload: { xPct: 73, yPct: 84, scale: 1.0, opacity: 0.88 },
  sniperBreath: { xPct: 10, yPct: 82, scale: 1.0, opacity: 0.88 },
  sniperThermal: { xPct: 19, yPct: 82, scale: 1.0, opacity: 0.88 },
};

const STORAGE_KEY = 'sg_mobile_layout_v1';

function loadSavedLayout(): Record<MobileBtnId, MobileBtnPos> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MOBILE_LAYOUT };
    const parsed = JSON.parse(raw) as Partial<Record<MobileBtnId, MobileBtnPos>>;
    const merged = { ...DEFAULT_MOBILE_LAYOUT };
    (Object.keys(DEFAULT_MOBILE_LAYOUT) as MobileBtnId[]).forEach((k) => {
      if (parsed[k] && typeof parsed[k]!.xPct === 'number') {
        merged[k] = {
          xPct: Math.max(5, Math.min(95, parsed[k]!.xPct)),
          yPct: Math.max(12, Math.min(92, parsed[k]!.yPct)),
          scale: Math.max(0.75, Math.min(1.35, parsed[k]!.scale ?? 1)),
          opacity: Math.max(0.3, Math.min(1, parsed[k]!.opacity ?? 0.9)),
        };
      }
    });
    return merged;
  } catch {
    return { ...DEFAULT_MOBILE_LAYOUT };
  }
}

interface MobileLayoutStore {
  layout: Record<MobileBtnId, MobileBtnPos>;
  editing: boolean;
  selectedBtn: MobileBtnId | null;
  setEditing: (editing: boolean) => void;
  selectBtn: (id: MobileBtnId | null) => void;
  updateBtn: (id: MobileBtnId, patch: Partial<MobileBtnPos>) => void;
  saveLayout: () => void;
  resetLayout: () => void;
  cancelEdit: () => void;
}

export const useMobileLayoutStore = create<MobileLayoutStore>((set, get) => ({
  layout: loadSavedLayout(),
  editing: false,
  selectedBtn: null,

  setEditing: (editing) => set({ editing, selectedBtn: editing ? 'jump' : null }),
  selectBtn: (selectedBtn) => set({ selectedBtn }),

  updateBtn: (id, patch) =>
    set((s) => ({
      layout: {
        ...s.layout,
        [id]: {
          ...s.layout[id],
          ...patch,
        },
      },
    })),

  saveLayout: () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(get().layout));
    } catch {
      // ignore storage quota errors
    }
    set({ editing: false, selectedBtn: null });
  },

  resetLayout: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ layout: { ...DEFAULT_MOBILE_LAYOUT } });
  },

  cancelEdit: () => set({ layout: loadSavedLayout(), editing: false, selectedBtn: null }),
}));
