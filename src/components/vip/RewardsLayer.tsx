import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { on, type AchievementEvt, type JackpotEvt, type RankUpEvt } from '@/lib/events';
import { claim, useRewards } from '@/lib/rewards';
import { useRanks, pct } from '@/lib/vip';
import { fmt } from '@/lib/utils';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';
import { whenBigWinClear } from '../BigWin';
import { Button } from '../ui/Button';
import { RankEmblem } from './RankEmblem';

const TIER = { common: '#ece8df', rare: '#7fd6ff', epic: '#b69cff', legendary: '#e6c27a' } as const;

function AchievementToast({ a }: { a: AchievementEvt }) {
  const c = TIER[a.tier];
  return (
    <div className="flex w-[340px] items-center gap-3 overflow-hidden rounded-[4px] border bg-ink-1 p-3 shadow-[0_20px_50px_-20px_rgba(0,0,0,.9)]" style={{ borderColor: `${c}66` }}>
      <motion.div initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} className="grid h-12 w-12 shrink-0 place-items-center rounded-full" style={{ background: `${c}22`, boxShadow: `0 0 20px ${c}55` }}>
        <svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill={c} /></svg>
      </motion.div>
      <div className="min-w-0">
        <div className="label" style={{ color: c }}>Achievement · {a.tier}</div>
        <div className="truncate text-[15px] font-semibold text-paper">{a.name}</div>
        <div className="truncate text-[12px] text-paper/55">{a.desc}{a.reward ? ` · +${fmt(a.reward, 0)}` : ''}</div>
      </div>
    </div>
  );
}

function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const c = animate(0, to, { duration: 2.6, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => ref.current && (ref.current.textContent = fmt(v)) });
    return () => c.stop();
  }, [to]);
  return <span ref={ref}>0.00</span>;
}

/** Listens to reward events and stages the celebrations: toasts, the rank-up takeover and the jackpot. */
export function RewardsLayer() {
  const [rank, setRank] = useState<RankUpEvt | null>(null);
  const [jackpot, setJackpot] = useState<JackpotEvt | null>(null);
  const [busy, setBusy] = useState(false);
  const ranks = useRanks();
  const nav = useNavigate();
  useEffect(() => {
    const offs = [
      on('achievement', (a) => {
        sfx.gem();
        toast.custom(() => <AchievementToast a={a} />, { duration: 5000 });
        useRewards.getState().load();
      }),
      on('mission', (m) => {
        sfx.coin();
        toast.success(`Mission complete — ${m.title}`, { description: `Claim ${m.reward} coins in Rewards`, className: 'zg-toast', action: { label: 'Claim', onClick: () => nav('/rewards') } });
        useRewards.getState().load();
      }),
      on('rankUp', (r) =>
        whenBigWinClear(() => {
          setRank(r);
          sfx.bigWin();
          fx.rain(160);
          useScene.getState().flash(r.color);
          useScene.getState().warp();
          useRewards.getState().load();
        }),
      ),
      on('jackpot', (j) => {
        if (j.mine)
          whenBigWinClear(() => {
            setJackpot(j);
            sfx.bigWin();
            fx.rain(240);
            useScene.getState().flash('#e6c27a');
            useScene.getState().warp();
          });
        else toast(`${j.user} hit the JACKPOT on ${j.game}`, { description: `${fmt(j.amount)} coins`, className: 'zg-toast', duration: 7000 });
      }),
    ];
    return () => offs.forEach((o) => o());
  }, [nav]);
  const perks = rank && ranks?.[rank.index];
  return createPortal(
    <>
      <AnimatePresence>
        {rank && (
          <motion.div key="rank" className="fixed inset-0 z-[96] grid place-items-center overflow-hidden bg-ink-0/90 px-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.svg viewBox="-100 -100 200 200" className="absolute h-[160vmax] w-[160vmax]" animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}>
              {Array.from({ length: 28 }).map((_, i) => <path key={i} d="M0 0 L-5 -100 L5 -100 Z" fill={rank.color} opacity={i % 2 ? 0.04 : 0.09} transform={`rotate(${(i * 360) / 28})`} />)}
            </motion.svg>
            <div className="relative text-center">
              <div className="label text-paper/50">New rank</div>
              <motion.div initial={{ scale: 0.2, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 12, delay: 0.15 }} className="mx-auto mt-4 w-fit">
                <RankEmblem rank={rank.key} color={rank.color} size={220} glow shine />
              </motion.div>
              <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.45 }} className="display mt-4 text-[clamp(4rem,12vw,9rem)] leading-none" style={{ color: rank.color }}>
                {rank.name}
              </motion.div>
              {perks && (
                <div className="label mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 text-paper/60">
                  <span>Rakeback {pct(perks.rakeback, 1)}</span>
                  <span>Daily ×{perks.daily}</span>
                  {perks.cashback > 0 && <span>Cashback {pct(perks.cashback, 0)}</span>}
                  <span>Wheel ×{perks.wheel}</span>
                </div>
              )}
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                {rank.reward > 0 && (
                  <Button
                    size="xl"
                    loading={busy}
                    label={`Claim ${fmt(rank.reward, 0)} coins`}
                    onClick={async (e) => {
                      const el = e.currentTarget;
                      setBusy(true);
                      try {
                        await claim('/rewards/rank');
                        fx.coinsFrom(el, 60, 1.3);
                        sfx.coin();
                        setRank(null);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                )}
                <Button size="xl" variant="line" label={rank.reward > 0 ? 'Later' : 'Nice'} onClick={() => setRank(null)} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {jackpot && (
          <motion.div key="jp" className="fixed inset-0 z-[97] grid place-items-center bg-gold px-4 text-ink-0" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(150% at 50% 50%)' }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }} onClick={() => setJackpot(null)}>
            <div className="text-center">
              <div className="label opacity-60">Progressive jackpot · {jackpot.game}</div>
              <motion.div className="display text-[clamp(5rem,18vw,16rem)] leading-[0.85]" initial={{ scaleY: 1.8, y: '30%' }} animate={{ scaleY: 1, y: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 12, delay: 0.4 }}>
                Jackpot
              </motion.div>
              <div className="num mt-4 text-[clamp(2.5rem,8vw,6rem)] font-semibold"><Count to={jackpot.amount} /></div>
              <div className="label mt-10 animate-blink opacity-60">Click anywhere to continue</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}
