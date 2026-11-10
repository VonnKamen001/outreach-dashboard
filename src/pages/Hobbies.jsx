// /hobbies — your hobbies as cards; /hobbies/:id — that hobby's page.
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, Settings } from "lucide-react";
import { useOutreach } from "../lib/data.jsx";
import { HOBBIES, hobbyPath, myHobbies } from "../lib/hobbies.js";
import StockDeck, { Watchlist } from "./StockDeck.jsx";
import Surfing from "./hobbies/Surfing.jsx";
import OutdoorDay, { GOLF, HIKING } from "./hobbies/OutdoorDay.jsx";
import Snow from "./hobbies/Snow.jsx";
import Fishing from "./hobbies/Fishing.jsx";
import Fitness from "./hobbies/Fitness.jsx";
import Sports from "./hobbies/Sports.jsx";
import SchoolSports from "./hobbies/SchoolSports.jsx";
import Betting from "./hobbies/Betting.jsx";

const Crypto = () => (
  <div className="flex flex-col gap-4">
    <header>
      <h1 className="display text-[28px] leading-tight sm:text-[32px]">Crypto</h1>
      <p className="muted text-[12px]">Coins you're following, live.</p>
    </header>
    <Watchlist list="crypto" />
  </div>
);

const PAGES = {
  stocks: StockDeck, surfing: Surfing, hiking: () => <OutdoorDay cfg={HIKING} />, golf: () => <OutdoorDay cfg={GOLF} />,
  snow: Snow, fishing: Fishing, fitness: Fitness, sports: Sports, school: SchoolSports, betting: Betting, crypto: Crypto,
};

export function HobbyPage() {
  const { id } = useParams();
  const Page = PAGES[id];
  if (!Page) return <Navigate to="/hobbies" replace />;
  return <Page key={id} />;
}

export default function Hobbies() {
  const { settings } = useOutreach();
  const mine = myHobbies(settings);
  const rest = HOBBIES.filter((h) => !mine.includes(h));
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Hobbies</h1>
          <p className="muted text-[12px]">The things you do outside the job hunt.</p>
        </div>
        <Link to="/settings#hobbies" className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium"><Settings size={13} /> Edit hobbies</Link>
      </header>
      {mine.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {mine.map((h) => (
            <li key={h.id}>
              <Link to={hobbyPath(h.id)} className="tile ws-card flex items-center gap-3 rounded-[20px] p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--p-deep)] text-white"><h.icon size={18} /></span>
                <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold">{h.label}</span><span className="faint block truncate text-[11px]">{h.blurb}</span></span>
                <ArrowRight size={15} className="faint" />
              </Link>
            </li>
          ))}
        </ul>
      ) : <div className="tile faint grid h-40 place-items-center rounded-[22px] text-center text-[13px]">No hobbies picked yet. Choose some in Settings.</div>}
      {rest.length > 0 && <p className="faint text-[11px]">Also available: {rest.map((h) => h.label).join(", ")}. Turn them on in Settings.</p>}
    </div>
  );
}
