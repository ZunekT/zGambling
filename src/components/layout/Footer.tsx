import { Link } from 'react-router-dom';
import { ORIGINALS } from '@/lib/games';
import TextPressure from '../reactbits/TextPressure/TextPressure';
import { RollText } from '../ui/RollText';

export function Footer() {
  return (
    <footer className="relative mt-32 border-t border-paper/10">
      <div className="mx-auto grid max-w-[1680px] gap-10 px-4 py-14 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <div className="label text-paper/40">(Fine print)</div>
          <p className="serif mt-3 max-w-md text-3xl leading-tight text-paper/85">
            A play-money casino. Nothing here can be bought, cashed out or withdrawn — only bragged about.
          </p>
        </div>
        <div>
          <div className="label mb-3 text-paper/40">Originals · {ORIGINALS.length}</div>
          <ul className="columns-2 gap-4 space-y-1.5">
            {ORIGINALS.map((g) => (
              <li key={g.id} className="break-inside-avoid">
                <Link to={g.path} className="group text-sm text-paper/70 hover:text-paper"><RollText text={g.name} /></Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="label mb-3 text-paper/40">Floor</div>
          <ul className="space-y-1.5">
            {[['/games', 'All games'], ['/slots', 'Slots'], ['/rewards', 'Rewards'], ['/vip', 'VIP club'], ['/leaderboard', 'Ranking & race'], ['/profile', 'Level, fairness & seeds']].map(([to, l]) => (
              <li key={to}><Link to={to} className="group text-sm text-paper/70 hover:text-paper"><RollText text={l} /></Link></li>
            ))}
          </ul>
          <div className="label mt-8 text-paper/30">18+ · Play responsibly</div>
        </div>
      </div>
      <div className="relative h-[24vw] max-h-[340px] overflow-hidden px-2" data-cursor="PUSH">
        <TextPressure text="ZGAMBLING" fontFamily="Archivo Variable" fontUrl="data:text/css," width weight italic={false} alpha={false} flex stroke={false} scale={false} textColor="#ece8df" minFontSize={48} />
      </div>
      <div className="label flex justify-between border-t border-paper/10 px-4 py-3 text-paper/30 md:px-8">
        <span>© {new Date().getFullYear()} zGambling</span>
        <span>HMAC-SHA256 · server-side outcomes</span>
      </div>
    </footer>
  );
}
