import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { Button } from './ui/Button';
import { Icon } from './ui/Icons';

type Fair = { serverSeedHash: string; clientSeed: string; nonce: number };

export function FairnessPanel() {
  const user = useStore((s) => s.user);
  const [fair, setFair] = useState<Fair | null>(null);
  const [seed, setSeed] = useState('');
  const [prev, setPrev] = useState<null | { serverSeed: string; serverSeedHash: string; clientSeed: string; nonce: number }>(null);
  useEffect(() => {
    if (user) api<Fair>('/fair').then((f) => { setFair(f); setSeed(f.clientSeed); });
  }, [user]);
  if (!user) return <p className="serif text-xl text-paper/60">Log in to see and change your seeds.</p>;
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast('Copied', { className: 'zg-toast' }); };
  const box = 'num flex items-start gap-2 break-all border border-paper/10 bg-ink-0/70 px-3 py-2.5 text-[11px] leading-relaxed';
  return (
    <div className="space-y-5">
      <p className="serif text-lg leading-snug text-paper/65">
        Each result is <span className="num text-[13px] not-italic text-acid">HMAC_SHA256(serverSeed, clientSeed:nonce:round)</span>. You only see the hash of the server seed until you rotate it.
      </p>
      <div>
        <div className="label mb-1.5 text-paper/40">Server seed · sha256</div>
        <div className={box}><span className="flex-1">{fair?.serverSeedHash ?? '…'}</span><button onClick={() => fair && copy(fair.serverSeedHash)} className="text-paper/50 hover:text-acid"><Icon.copy size={14} /></button></div>
      </div>
      <div>
        <div className="label mb-1.5 text-paper/40">Client seed</div>
        <div className="flex gap-2">
          <input value={seed} onChange={(e) => setSeed(e.target.value)} className="num h-11 flex-1 border border-paper/10 bg-ink-0/70 px-3 text-xs outline-none focus:border-acid" />
          <Button size="md" variant="ghost" label="Save" onClick={async () => { const r = await api<{ clientSeed: string }>('/fair/client-seed', { body: { clientSeed: seed } }); setFair((f) => f && { ...f, clientSeed: r.clientSeed }); toast('Client seed updated', { className: 'zg-toast' }); }} />
        </div>
      </div>
      <div className="label flex justify-between text-paper/40"><span>Nonce</span><span className="num text-paper">{fair?.nonce ?? 0}</span></div>
      <Button variant="paper" className="w-full" label="Rotate server seed" onClick={async () => { const r = await api('/fair/rotate', { body: {} }); setPrev(r.previous); setFair(r.current); toast('Seed rotated — previous revealed', { className: 'zg-toast' }); }} />
      {prev && (
        <div className="space-y-2 border border-acid/40 bg-acid/5 p-3">
          <div className="label text-acid">Revealed previous seed</div>
          <div className={box}><span className="flex-1">{prev.serverSeed}</span><button onClick={() => copy(prev.serverSeed)} className="text-paper/50 hover:text-acid"><Icon.copy size={14} /></button></div>
          <div className="label text-paper/45">Nonces 0 – {Math.max(0, prev.nonce - 1)} · client seed {prev.clientSeed}</div>
        </div>
      )}
    </div>
  );
}
