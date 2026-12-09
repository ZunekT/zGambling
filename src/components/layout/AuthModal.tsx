import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { useStore } from '@/lib/store';
import { sfx } from '@/lib/sound';
import { fx } from '@/three/fxBus';
import { useScene } from '@/three/state';

function Field({ label, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="group block">
      <span className="label text-paper/40 transition-colors group-focus-within:text-acid">{label}</span>
      <input {...p} className="mt-1 h-12 w-full border-b border-paper/15 bg-transparent text-lg font-medium outline-none transition-colors placeholder:text-paper/20 focus:border-acid" />
    </label>
  );
}

export function AuthModal() {
  const mode = useStore((s) => s.authOpen);
  const open = useStore((s) => s.openAuth);
  const login = useStore((s) => s.login);
  const register = useStore((s) => s.register);
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [busy, setBusy] = useState(false);
  const bonus = useStore((s) => s.config?.features?.referrals !== false);
  const ref = typeof localStorage !== 'undefined' ? localStorage.getItem('zg-ref') : null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') await register(u, p);
      else await login(u, p);
      sfx.win();
      fx.coins(innerWidth / 2, innerHeight / 2, mode === 'register' ? 70 : 30, 1.2);
      useScene.getState().flash();
      setP('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!mode} onClose={() => open(false)} kicker={mode === 'register' ? '(New player) — 1,000 coins on us' : '(Access) — Members'} title={mode === 'register' ? 'Join the floor' : 'Welcome back'}>
      <Segmented className="mb-6" value={mode || 'login'} onChange={(v) => open(v as 'login' | 'register')} options={[{ value: 'login', label: 'Log in' }, { value: 'register', label: 'Sign up' }]} />
      <form onSubmit={submit} className="space-y-5">
        <Field label="Username" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} placeholder="nightowl_77" />
        <Field label="Password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={p} onChange={(e) => setP(e.target.value)} placeholder="••••••••" />
        {mode === 'register' && ref && bonus && (
          <div className="label flex items-center justify-between rounded-[3px] border border-acid/30 bg-acid/[.06] px-3 py-2.5 text-acid">
            <span>Invite code {ref}</span>
            <span>bonus on sign-up</span>
          </div>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy} label={mode === 'register' ? 'Create account →' : 'Enter →'} />
      </form>
      <p className="label mt-5 text-center text-paper/30">Play money only · coins have no cash value</p>
    </Modal>
  );
}
