import { useEffect, useRef, useState } from 'react';
import { LuCamera, LuClipboardPaste } from 'react-icons/lu';
import { DEMO } from '../lib/env';
import { demoCodeFor } from '../demo/server';
import { Button, Field } from './ui';

interface Detector { detect: (s: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
declare global {
  interface Window { BarcodeDetector?: new (o: { formats: string[] }) => Detector }
}

/** Camera scanning where the browser supports it, and a paste box everywhere else. */
export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<'idle' | 'on' | 'unavailable'>('idle');
  const [pasted, setPasted] = useState('');
  const supported = typeof window !== 'undefined' && !!window.BarcodeDetector && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    if (camera !== 'on') return;
    let stream: MediaStream | undefined;
    let timer = 0;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!video.current || stopped) return;
        video.current.srcObject = stream;
        await video.current.play();
        const detector = new window.BarcodeDetector!({ formats: ['qr_code'] });
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            if (found[0]) { onCode(found[0].rawValue); return; }
          } catch { /* a frame that cannot be read is skipped */ }
          timer = window.setTimeout(tick, 250);
        };
        void tick();
      } catch {
        setCamera('unavailable');
      }
    })();
    return () => { stopped = true; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera, onCode]);

  return (
    <div className="space-y-4">
      {camera === 'on' ? (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={video} muted playsInline className="aspect-square w-full object-cover" />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/80" />
        </div>
      ) : supported ? (
        <Button tone="quiet" className="w-full" onClick={() => setCamera('on')}><LuCamera /> Use camera</Button>
      ) : (
        <p className="rounded-xl bg-raised p-3 text-sm text-ink-soft">This browser can’t scan with the camera. Paste the code instead, or scan from the phone app.</p>
      )}
      {camera === 'unavailable' && <p className="text-sm text-danger">The camera couldn’t start. Allow camera access, or paste the code instead.</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (pasted.trim()) onCode(pasted.trim()); }} className="space-y-3">
        <Field label="Or paste a code" placeholder="chatqr:…" value={pasted} onChange={(e) => setPasted(e.target.value)} />
        <Button type="submit" tone="quiet" className="w-full" disabled={!pasted.trim()}><LuClipboardPaste /> Use this code</Button>
      </form>
      {DEMO && (
        <div className="rounded-xl border border-dashed border-line p-3 text-sm">
          <p className="mb-2 font-medium text-ink">Try a demo code</p>
          <div className="flex flex-wrap gap-2">
            {['ibrahim', 'sade'].map((u) => (
              <button key={u} onClick={() => onCode(demoCodeFor(u))} className="rounded-lg bg-raised px-3 py-1.5 font-medium text-ink hover:bg-sent-soft">@{u}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
