// IndexedDB storage for User Custom Voice Studio Recordings (soundStudioDB)
export type VoiceEventId =
  | 'intro'
  | 'countdown'
  | 'headshot'
  | 'kill'
  | 'sumo_ringout'
  | 'color_drop'
  | 'victory'
  | 'swap'
  | 'blind';

export interface VoiceEventMeta {
  id: VoiceEventId;
  label: string;
  hint: string;
  speechFallback: string;
}

export const VOICE_STUDIO_EVENTS: VoiceEventMeta[] = [
  { id: 'intro', label: 'Sinematik Giriş', hint: 'Harita turu sırasında çalar', speechFallback: 'Arenaya hoş geldiniz! Hazırlanın!' },
  { id: 'countdown', label: 'Geri Sayım (3-2-1)', hint: 'Maç başlangıç geri sayımı', speechFallback: 'Başla!' },
  { id: 'headshot', label: 'Headshot!', hint: 'Tam kafadan vuruş anı', speechFallback: 'Tam kafadan!' },
  { id: 'kill', label: 'Elenme / Vuruş', hint: 'Bir oyuncu elendiğinde', speechFallback: 'Bir oyuncu elendi!' },
  { id: 'sumo_ringout', label: 'Sumo Ring Dışı!', hint: 'Masa Sumosunda rakip düşerken', speechFallback: 'Ring dışına uçtu!' },
  { id: 'color_drop', label: 'Kareler Düşüyor!', hint: 'Renk & Sembol blokları kırılırken', speechFallback: 'Zemin açılıyor!' },
  { id: 'victory', label: 'Zafer Fanfarı', hint: 'Maç/Podyum kazanıldığında', speechFallback: 'Şampiyon belli oldu!' },
  { id: 'swap', label: 'Yer Değiştirme', hint: 'Teleport Swap yeteneği', speechFallback: 'Yer değiştirildi!' },
  { id: 'blind', label: 'Flaş / Kör Etme', hint: 'Sniper kör edildiğinde', speechFallback: 'Gözler kamaştı!' },
];

const DB_NAME = 'soundStudioDB';
const STORE_NAME = 'recordings';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVoiceRecording(eventId: VoiceEventId, blob: Blob): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, eventId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getVoiceRecording(eventId: VoiceEventId): Promise<Blob | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(eventId);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteVoiceRecording(eventId: VoiceEventId): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(eventId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listSavedVoiceIds(): Promise<VoiceEventId[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve((req.result as VoiceEventId[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportVoicePack(): Promise<Partial<Record<VoiceEventId, string>>> {
  const ids = await listSavedVoiceIds();
  const pack: Partial<Record<VoiceEventId, string>> = {};
  for (const id of ids) {
    const blob = await getVoiceRecording(id);
    if (blob && blob.size > 0 && blob.size <= 1_500_000) {
      pack[id] = await blobToDataUrl(blob);
    }
  }
  return pack;
}

export async function importVoicePack(pack: Partial<Record<VoiceEventId, string>>): Promise<VoiceEventId[]> {
  const imported: VoiceEventId[] = [];
  for (const ev of VOICE_STUDIO_EVENTS) {
    const dataUrl = pack[ev.id];
    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:audio/')) {
      try {
        const blob = await dataUrlToBlob(dataUrl);
        if (blob.size > 0) {
          await saveVoiceRecording(ev.id, blob);
          imported.push(ev.id);
        }
      } catch {
        // skip invalid entry
      }
    }
  }
  return imported;
}
