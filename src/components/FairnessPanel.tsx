import { useEffect, useState } from 'react';
import { Copy, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { Button } from './ui/Button';

type Fair = { serverSeedHash: string; clientSeed: string; nonce: number };

export function FairnessPanel() {
  const user = useStore((s) => s.user);
  const [fair, setFair] = useState<Fair | null>(null);
  const [seed, setSeed] = useState('');
  const [prev, setPrev] = useState<null | { serverSeed: string; serverSeedHash: string; clientSeed: string; nonce: number }>(null);
  useEffect(() => {
    if (user) api<Fair>('/fair').then((f) => { setFair(f); setSeed(f.clientSeed); });
  }, [user]);
  if (!user) return <p className="text-sm text-white/60">Log in to see your seeds.</p>;
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast.success('Copied'); };
  const box = 'flex items-center gap-2 rounded-xl bg-ink-950/70 px-3 py-2.5 font-mono text-xs ring-1 ring-white/10 break-all';
  return (
    <div className="space-y-4 text-sm">
      <p className="text-white/60">
        Every result = <span className="font-mono text-neon-cyan">HMAC_SHA256(serverSeed, clientSeed:nonce:round)</span>. The server seed is hidden (you see its SHA-256 hash) until you rotate it — then you can verify every past bet.
      </p>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-white/40">Server seed (hashed)</div>
        <div className={box}><span className="flex-1">{fair?.serverSeedHash ?? '…'}</span><button onClick={() => fair && copy(fair.serverSeedHash)}><Copy size={14} /></button></div>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-white/40">Client seed</div>
          <input value={seed} onChange={(e) => setSeed(e.target.value)} className="h-10 w-full rounded-xl bg-ink-950/70 px-3 font-mono text-xs outline-none ring-1 ring-white/10 focus:ring-neon-violet/60" />
        </div>
        <Button size="sm" variant="ghost" className="mt-5 h-10" onClick={async () => { const r = await api<{ clientSeed: string }>('/fair/client-seed', { body: { clientSeed: seed } }); setFair((f) => f && { ...f, clientSeed: r.clientSeed }); toast.success('Client seed updated'); }}>Save</Button>
      </div>
      <div className="text-xs text-white/50">Nonce: <span className="font-mono text-white">{fair?.nonce ?? 0}</span></div>
      <Button variant="glass" className="w-full" onClick={async () => { const r = await api('/fair/rotate', { body: {} }); setPrev(r.previous); setFair(r.current); toast.success('Seed rotated — previous seed revealed'); }}>
        <RefreshCw size={16} /> Rotate server seed
      </Button>
      {prev && (
        <div className="space-y-2 rounded-2xl bg-win/5 p-3 ring-1 ring-win/20">
          <div className="text-xs font-bold uppercase tracking-wider text-win">Revealed previous seed</div>
          <div className={box}><span className="flex-1">{prev.serverSeed}</span><button onClick={() => copy(prev.serverSeed)}><Copy size={14} /></button></div>
          <div className="text-xs text-white/50">Used for nonces 0 – {prev.nonce - 1} with client seed <span className="font-mono">{prev.clientSeed}</span></div>
        </div>
      )}
    </div>
  );
}
