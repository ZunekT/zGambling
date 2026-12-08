import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

const HEX = '0123456789abcdef';
const randHex = (n: number) => Array.from({ length: n }, () => HEX[Math.floor(Math.random() * 16)]).join('');

async function hmac(key: string, msg: string) {
  if (!crypto?.subtle) return randHex(64);
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function sha256(s: string) {
  if (!crypto?.subtle) return randHex(64);
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Text that scrambles through hex before landing on its value. */
function Scramble({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0, raf = 0;
    const total = 22;
    const run = () => {
      frame++;
      const p = frame / total;
      const out = [...value].map((c, i) => (i / value.length < p ? c : HEX[Math.floor(Math.random() * 16)])).join('');
      if (ref.current) ref.current.textContent = out;
      if (frame < total) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span ref={ref} className={className}>{value}</span>;
}

function Box({ k, v, accent, className }: { k: string; v: string; accent?: boolean; className?: string }) {
  return (
    <div className={`ticks relative border border-paper/10 bg-ink-1/90 p-3 ${className ?? ''}`}>
      <div className="label text-paper/40">{k}</div>
      <div className={`num mt-1.5 break-all text-[12px] leading-relaxed ${accent ? 'text-acid' : 'text-paper/85'}`}>
        <Scramble value={v} />
      </div>
    </div>
  );
}

/** Live, real HMAC-SHA256 pipeline running in the browser — the same maths the server uses. */
export function FairDiagram() {
  const [server] = useState(() => randHex(64));
  const [hash, setHash] = useState('…');
  const [nonce, setNonce] = useState(1284);
  const [out, setOut] = useState({ hmac: '…', float: 0, roll: 0 });
  useEffect(() => {
    sha256(server).then(setHash);
  }, [server]);
  useEffect(() => {
    let alive = true;
    hmac(server, `nightowl:${nonce}:0`).then((h) => {
      if (!alive) return;
      const b = h.match(/../g)!.slice(0, 4).map((x) => parseInt(x, 16));
      const f = b[0] / 256 + b[1] / 256 ** 2 + b[2] / 256 ** 3 + b[3] / 256 ** 4;
      setOut({ hmac: h, float: f, roll: Math.floor(f * 10001) / 100 });
    });
    const t = setTimeout(() => setNonce((n) => n + 1), 3200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [server, nonce]);
  return (
    <div className="relative grid gap-3 md:grid-cols-[1fr_60px_1fr_60px_0.8fr]">
      <div className="space-y-3">
        <Box k="Server seed · sha256 (public)" v={hash.slice(0, 32)} />
        <Box k="Client seed (yours)" v="nightowl" />
        <Box k="Nonce" v={String(nonce)} />
      </div>
      <Wire />
      <div className="flex flex-col justify-center">
        <Box k="HMAC-SHA256(server, client:nonce:0)" v={out.hmac.slice(0, 48)} accent />
      </div>
      <Wire />
      <div className="flex flex-col justify-center gap-3">
        <Box k="Float · first 4 bytes" v={out.float.toFixed(10)} />
        <div className="border border-acid/50 bg-acid p-3 text-ink-0">
          <div className="label opacity-60">Dice roll</div>
          <motion.div key={out.roll} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="display mt-1 text-6xl">
            {out.roll.toFixed(2)}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

function Wire() {
  return (
    <div className="relative hidden items-center md:flex">
      <div className="h-px w-full bg-paper/15" />
      <motion.div className="absolute h-[3px] w-6 bg-acid shadow-[0_0_12px_#d4ff3a]" animate={{ left: ['0%', '100%'] }} transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }} />
    </div>
  );
}
