import { useState } from 'react';
import { motion } from 'motion/react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { useStore } from '@/lib/store';
import { burst } from '@/lib/fx';
import { sfx } from '@/lib/sound';
import GradientText from '../reactbits/GradientText/GradientText';

export function AuthModal() {
  const mode = useStore((s) => s.authOpen);
  const open = useStore((s) => s.openAuth);
  const login = useStore((s) => s.login);
  const register = useStore((s) => s.register);
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') await register(u, p);
      else await login(u, p);
      sfx.win();
      burst(0.5, 0.5, 1.2);
      setP('');
    } finally {
      setBusy(false);
    }
  };
  const input = 'h-12 w-full rounded-xl bg-ink-950/70 px-4 font-medium outline-none ring-1 ring-white/10 transition placeholder:text-white/25 focus:ring-2 focus:ring-neon-violet/70';
  return (
    <Modal open={!!mode} onClose={() => open(false)}>
      <div className="mb-6 text-center">
        <motion.div initial={{ rotateY: 0 }} animate={{ rotateY: 360 }} transition={{ duration: 1.2, ease: 'easeOut' }} className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,#ff2bd6,#8b5cf6,#22d3ee)] font-display text-2xl font-black shadow-[0_0_40px_-4px_#ff2bd6]">
          z
        </motion.div>
        <GradientText className="font-display text-2xl font-black" colors={['#ff2bd6', '#a78bfa', '#22d3ee', '#ff2bd6']}>
          {mode === 'register' ? 'Join the party' : 'Welcome back'}
        </GradientText>
        <p className="mt-1 text-sm text-white/50">{mode === 'register' ? 'Get free starting coins instantly.' : 'Your coins missed you.'}</p>
      </div>
      <Segmented
        className="mb-5"
        value={mode || 'login'}
        onChange={(v) => open(v as 'login' | 'register')}
        options={[{ value: 'login', label: 'Log in' }, { value: 'register', label: 'Sign up' }]}
      />
      <form onSubmit={submit} className="space-y-3">
        <input className={input} placeholder="Username" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} />
        <input className={input} placeholder="Password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={p} onChange={(e) => setP(e.target.value)} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {mode === 'register' ? 'Create account' : 'Log in'}
        </Button>
      </form>
      <p className="mt-4 text-center text-xs text-white/35">Play-money casino. Coins have no cash value.</p>
    </Modal>
  );
}
