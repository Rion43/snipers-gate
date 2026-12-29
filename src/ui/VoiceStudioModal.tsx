import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import {
  deleteVoiceRecording,
  exportVoicePack,
  getVoiceRecording,
  importVoicePack,
  listSavedVoiceIds,
  saveVoiceRecording,
  VOICE_STUDIO_EVENTS,
  VoiceEventId,
} from '../audio/voiceStudioDB';
import { audioManager } from '../audio/AudioManager';
import { socketClient } from '../net/socketClient';

function detectRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const m of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      // ignore
    }
  }
  return '';
}

export const VoiceStudioModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const [savedIds, setSavedIds] = useState<Set<VoiceEventId>>(new Set());
  const [recordingId, setRecordingId] = useState<VoiceEventId | null>(null);
  const [vuLevel, setVuLevel] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeModal !== 'voiceStudio') return;
    listSavedVoiceIds().then((ids) => setSavedIds(new Set(ids)));
    return () => releaseMicTracks();
  }, [activeModal]);

  // Only stops mic tracks & VU meter — NEVER aborts an in-flight MediaRecorder flush!
  const releaseMicTracks = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setVuLevel(0);
  };

  const stopActiveRecorder = () => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      try {
        rec.requestData();
      } catch {
        // some browsers ignore requestData right before stop
      }
      try {
        rec.stop();
      } catch {
        releaseMicTracks();
      }
    } else {
      releaseMicTracks();
    }
    recorderRef.current = null;
  };

  const toggleRecord = async (eventId: VoiceEventId) => {
    setErrorMsg('');
    setStatusMsg('');

    // Clicking DURDUR gracefully stops & flushes MediaRecorder (onstop saves automatically!)
    if (recordingId === eventId) {
      setRecordingId(null);
      stopActiveRecorder();
      return;
    }

    // Stop any other active recording cleanly first
    if (recorderRef.current) {
      setRecordingId(null);
      stopActiveRecorder();
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Bu tarayıcıda mikrofon kaydı desteklenmiyor (HTTPS veya localhost gerekli).');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('Tarayıcın MediaRecorder desteklemiyor. Bunun yerine ses dosyası yükleyebilirsin.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;

      // Live AnalyserNode VU Meter
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const actx = new Ctx();
      if (actx.state === 'suspended') await actx.resume().catch(() => {});
      audioCtxRef.current = actx;
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analyserRef.current = analyser;
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const tickVu = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(dataArr);
        let sum = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const v = (dataArr[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArr.length);
        setVuLevel(Math.min(1, rms * 4.2));
        rafRef.current = requestAnimationFrame(tickVu);
      };
      tickVu();

      const mime = detectRecorderMime();
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };
      rec.onstop = async () => {
        const finalType = rec.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        chunksRef.current = [];
        releaseMicTracks();

        if (blob.size < 200) {
          setErrorMsg('Ses çok kısa veya boş kaydedildi — en az 0.5 sn konuşup DURDUR butonuna bas.');
          return;
        }
        try {
          await saveVoiceRecording(eventId, blob);
          await audioManager.refreshVoiceCache(eventId);
          setSavedIds((prev) => new Set(prev).add(eventId));
          setStatusMsg(`"${VOICE_STUDIO_EVENTS.find((e) => e.id === eventId)?.label}" kaydedildi ve aktif edildi!`);
          void socketClient.broadcastVoicePack();
        } catch {
          setErrorMsg('Tarayıcı depolamasına (IndexedDB) kaydedilirken hata oluştu.');
        }
      };
      rec.onerror = () => {
        releaseMicTracks();
        setRecordingId(null);
        setErrorMsg('Kayıt sırasında mikrofon hatası oluştu. Tekrar dene.');
      };

      // 120ms timeslice guarantees chunks are always flushed even on short clips!
      rec.start(120);
      recorderRef.current = rec;
      setRecordingId(eventId);
    } catch {
      releaseMicTracks();
      setErrorMsg('Mikrofon izni reddedildi veya cihazda aktif mikrofon bulunamadı.');
    }
  };

  const handleUploadClip = async (eventId: VoiceEventId, file: File) => {
    setErrorMsg('');
    setStatusMsg('');
    if (file.size > 2_000_000) {
      setErrorMsg('Ses dosyası 2 MB sınırını aşıyor.');
      return;
    }
    try {
      await saveVoiceRecording(eventId, file);
      await audioManager.refreshVoiceCache(eventId);
      setSavedIds((prev) => new Set(prev).add(eventId));
      setStatusMsg(`"${file.name}" yüklendi ve aktif edildi!`);
      void socketClient.broadcastVoicePack();
    } catch {
      setErrorMsg('Ses dosyası kaydedilemedi.');
    }
  };

  const handlePreview = async (eventId: VoiceEventId) => {
    setErrorMsg('');
    const blob = await getVoiceRecording(eventId);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      a.volume = 1.0;
      a.onended = () => URL.revokeObjectURL(url);
      a.play().catch(() => {
        setErrorMsg('Tarayıcı ses çalmayı engelledi — tekrar tıkla.');
      });
    } else {
      audioManager.playVoiceEvent(eventId);
    }
  };

  const handleDelete = async (eventId: VoiceEventId) => {
    await deleteVoiceRecording(eventId);
    await audioManager.refreshVoiceCache(eventId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.delete(eventId);
      return next;
    });
    setStatusMsg('Kayıt silindi, varsayılan sese dönüldü.');
  };

  const handleExportPack = async () => {
    const pack = await exportVoicePack();
    const count = Object.keys(pack).length;
    if (count === 0) {
      setErrorMsg('Dışa aktarılacak kayıtlı ses yok. Önce en az 1 ses kaydet.');
      return;
    }
    const json = JSON.stringify(pack);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'snipers-gate-ses-paketi.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`${count} özel ses paket olarak indirildi! Herkes "PAKET YÜKLE" ile kullanabilir.`);
  };

  const handleImportPack = async (file: File) => {
    try {
      const text = await file.text();
      const pack = JSON.parse(text);
      const imported = await importVoicePack(pack);
      for (const id of imported) {
        await audioManager.refreshVoiceCache(id);
      }
      const all = await listSavedVoiceIds();
      setSavedIds(new Set(all));
      setStatusMsg(`${imported.length} özel ses yüklendi ve aktif edildi!`);
      void socketClient.broadcastVoicePack();
    } catch {
      setErrorMsg('Geçersiz ses paketi dosyası.');
    }
  };

  if (activeModal !== 'voiceStudio') return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(6, 9, 16, 0.86)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 740,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#14171f',
          border: '3px solid #0b0d12',
          borderRadius: 16,
          boxShadow: '0 8px 0 #0b0d12',
          padding: '20px 24px',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: '0.2em', color: '#f97316' }}>
              SESLENDİRME STÜDYOSU · ODADAKİ HERKESE OTOMATİK PAYLAŞILIR
            </div>
            <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 30, fontWeight: 900, lineHeight: 1.05 }}>
              ÖZEL SES KAYDI &amp; PAKET
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              onClick={() => void handleExportPack()}
              style={{
                background: '#facc15',
                border: '2px solid #0b0d12',
                borderRadius: 10,
                boxShadow: '0 3px 0 #0b0d12',
                color: '#111318',
                padding: '6px 12px',
                fontSize: 11,
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              PAKETİ İNDİR
            </button>
            <button
              onClick={() => importInputRef.current?.click()}
              style={{
                background: '#38bdf8',
                border: '2px solid #0b0d12',
                borderRadius: 10,
                boxShadow: '0 3px 0 #0b0d12',
                color: '#111318',
                padding: '6px 12px',
                fontSize: 11,
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              PAKET YÜKLE
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportPack(f);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => {
                setRecordingId(null);
                stopActiveRecorder();
                setActiveModal('none');
              }}
              style={{
                background: '#272c38',
                border: '2px solid #0b0d12',
                borderRadius: 10,
                boxShadow: '0 3px 0 #0b0d12',
                color: '#f8fafc',
                padding: '6px 14px',
                fontSize: 11,
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              KAPAT
            </button>
          </div>
        </div>

        {/* Live Microphone VU Meter */}
        <div style={{ background: '#1c212c', padding: '10px 14px', border: '2px solid #0b0d12', borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 800, color: '#94a3b8', marginBottom: 6 }}>
            <span>CANLI MİKROFON SEVİYESİ (DURDUR DEYİNCE OTOMATİK KAYDEDİLİR)</span>
            <span style={{ color: recordingId ? '#ef4444' : '#22c55e' }}>
              {recordingId ? `● KAYDEDİLİYOR: ${recordingId.toUpperCase()}` : 'HAZIR'}
            </span>
          </div>
          <div style={{ height: 10, background: '#0f131a', overflow: 'hidden', borderRadius: 6, border: '1px solid #2b3242' }}>
            <div
              style={{
                width: `${Math.round(vuLevel * 100)}%`,
                height: '100%',
                background: vuLevel > 0.7 ? '#ef4444' : vuLevel > 0.35 ? '#facc15' : '#22c55e',
                transition: 'width 0.05s linear',
              }}
            />
          </div>
        </div>

        {statusMsg && (
          <div style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(34,197,94,0.18)', border: '2px solid #22c55e', color: '#bbf7d0', fontSize: 12, fontWeight: 700 }}>
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(239,68,68,0.2)', border: '2px solid #ef4444', color: '#fecaca', fontSize: 12, fontWeight: 700 }}>
            {errorMsg}
          </div>
        )}

        {/* Voice Events List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {VOICE_STUDIO_EVENTS.map((ev) => {
            const isRec = recordingId === ev.id;
            const isSaved = savedIds.has(ev.id);
            return (
              <div
                key={ev.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: isRec ? '#2c171b' : '#1b202b',
                  border: '2px solid #0b0d12',
                  borderLeft: `5px solid ${isRec ? '#ef4444' : isSaved ? '#22c55e' : '#475569'}`,
                }}
              >
                <div style={{ minWidth: 185 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 900 }}>
                    {ev.label}{' '}
                    {isSaved && (
                      <span style={{ fontSize: 10, color: '#4ade80', marginLeft: 6 }}>[AKTİF]</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{ev.hint}</div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    onClick={() => void toggleRecord(ev.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      background: isRec ? '#ef4444' : '#dc2626',
                      border: '2px solid #0b0d12',
                      boxShadow: '0 2px 0 #0b0d12',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 900,
                      cursor: 'pointer',
                    }}
                  >
                    {isRec ? '■ DURDUR & KAYDET' : '● KAYDET'}
                  </button>

                  <label
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: '#334155',
                      border: '2px solid #0b0d12',
                      boxShadow: '0 2px 0 #0b0d12',
                      color: '#f8fafc',
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    DOSYA
                    <input
                      type="file"
                      accept="audio/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadClip(ev.id, f);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <button
                    onClick={() => void handlePreview(ev.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      background: '#0ea5e9',
                      border: '2px solid #0b0d12',
                      boxShadow: '0 2px 0 #0b0d12',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 900,
                      cursor: 'pointer',
                    }}
                  >
                    ▶ DİNLE
                  </button>

                  <button
                    onClick={() => void handleDelete(ev.id)}
                    disabled={!isSaved}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: isSaved ? '#475569' : '#1e2430',
                      border: '2px solid #0b0d12',
                      color: isSaved ? '#fecaca' : '#475569',
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: isSaved ? 'pointer' : 'not-allowed',
                    }}
                  >
                    SİL
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
