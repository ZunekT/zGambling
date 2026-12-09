import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { gameLabel } from '@/lib/games';
import { cn, fmt, fmtMult } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { GameIcon } from '../ui/Icons';
import { RankEmblem } from './RankEmblem';
import type { RankInfo } from '@/lib/vip';

type Profile = {
  username: string; role: string; banned: boolean; joined: number; bio: string; rank: RankInfo; bets: number; wagered: number;
  bestMultiplier: number; biggestWin: number; bestStreak: number; favorites: { game: string; name: string; bets: number }[];
  achievements: { key: string; name: string; tier: string; unlockedAt: number }[]; achievementsTotal: number;
};
const TIER: Record<string, string> = { common: '#ece8df', rare: '#7fd6ff', epic: '#b69cff', legendary: '#e6c27a' };

const useProfile = create<{ name: string | null }>(() => ({ name: null }));
/** Open the public profile of any player (chat, live tape, leaderboards). */
export const openProfile = (name: string) => useProfile.setState({ name });

export function ProfileModal() {
  const name = useProfile((s) => s.name);
  const me = useStore((s) => s.user);
  const tipsOn = useStore((s) => s.config?.features?.tips ?? true);
  const [p, setP] = useState<Profile | null>(null);
  const [tip, setTip] = useState('10');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setP(null);
    if (name) api<Profile>(`/users/${encodeURIComponent(name)}`, { silent: true }).then(setP).catch(() => useProfile.setState({ name: null }));
  }, [name]);
  const close = () => useProfile.setState({ name: null });
  const c = p?.rank.color ?? '#8d8f96';
  return (
    <Modal open={!!name} onClose={close} kicker="(Player) — public file" title={p?.username ?? name ?? ''} className="max-w-2xl">
      {!p ? (
        <p className="label py-10 text-center text-paper/40">Loading…</p>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-5">
            <RankEmblem rank={p.rank.key} color={c} size={96} glow shine />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="display text-4xl" style={{ color: c }}>{p.rank.name}</span>
                {p.role === 'admin' && <span className="label rounded-[2px] bg-gold px-1.5 font-bold text-ink-0">Staff</span>}
              </div>
              <div className="label mt-1 text-paper/45">joined {new Date(p.joined).toLocaleDateString()} · {p.achievements.length}/{p.achievementsTotal} achievements</div>
              {p.bio && <p className="serif mt-2 text-xl leading-tight text-paper/75">“{p.bio}”</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-px bg-paper/10 sm:grid-cols-5">
            {[
              ['Bets', p.bets.toLocaleString()],
              ['Wagered', fmt(p.wagered, 0)],
              ['Best ×', fmtMult(p.bestMultiplier)],
              ['Biggest win', fmt(p.biggestWin, 0)],
              ['Best streak', String(p.bestStreak)],
            ].map(([k, v]) => (
              <div key={k} className="bg-ink-1 p-3">
                <div className="label text-paper/40">{k}</div>
                <div className="num mt-1 text-lg font-semibold">{v}</div>
              </div>
            ))}
          </div>
          {p.favorites.length > 0 && (
            <div>
              <div className="label mb-2 text-paper/45">Favourite games</div>
              <div className="flex flex-wrap gap-2">
                {p.favorites.map((f) => (
                  <span key={f.game} className="flex items-center gap-2 rounded-[3px] border border-paper/12 px-2.5 py-1.5 text-[13px]">
                    <GameIcon id={f.game} size={15} className="text-paper/60" />
                    {gameLabel(f.game) || f.name}
                    <span className="num text-[11px] text-paper/40">{f.bets}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {p.achievements.length > 0 && (
            <div>
              <div className="label mb-2 text-paper/45">Achievements</div>
              <div className="flex flex-wrap gap-1.5">
                {p.achievements.slice(0, 24).map((a) => (
                  <span key={a.key} className="label rounded-[2px] border px-2 py-1" style={{ borderColor: `${TIER[a.tier]}55`, color: TIER[a.tier] }}>{a.name}</span>
                ))}
              </div>
            </div>
          )}
          {me && me.username !== p.username && tipsOn && (
            <form
              className="flex items-end gap-2 border-t border-paper/10 pt-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const el = e.currentTarget;
                setBusy(true);
                try {
                  const r = await api<{ amount: number; balance: number }>('/tips', { body: { to: p.username, amount: Number(tip) } });
                  useStore.getState().setBalance(r.balance);
                  fx.coinsFrom(el, 24, 1);
                  sfx.coin();
                  toast.success(`Tipped ${p.username} ${fmt(r.amount)} coins`, { className: 'zg-toast' });
                } catch {
                  /* toast */
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="flex-1">
                <span className="label text-paper/45">Tip {p.username}</span>
                <input value={tip} onChange={(e) => setTip(e.target.value)} inputMode="decimal" className={cn('num mt-1 h-11 w-full rounded-[3px] border border-paper/15 bg-ink-0/70 px-3 outline-none focus:border-acid')} />
              </label>
              <Button size="md" className="h-11" loading={busy} type="submit" label="Send tip" />
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
