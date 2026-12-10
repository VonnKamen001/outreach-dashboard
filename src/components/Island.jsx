// The island: a small glass pill at the top of the page (bottom on phones) with a little bot inside.
// On a desktop it is the top bar: four page links, the bot, four more page links.
// Click the bot (or press I) and it stretches open into a control centre. Everything it shows is real dashboard state:
// who needs a reply, this week's goal, upcoming events, a focus timer, and whatever just happened
// (sent, moved, saved, failed), which used to appear as a separate toast.
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowUpRight, BarChart3, Building2, CalendarDays, Check, CircleHelp, Columns3, Download, FileText, Home, Inbox, LogOut, MessageCircle, Moon, Music,
  Pause, Play, Plus, RotateCcw, Search, Send, SkipBack, SkipForward, Sun, Sunrise, Timer, Trash2, Users, Volume2, VolumeX, X, Zap,
} from "lucide-react";
import { useOutreach } from "../lib/data.jsx";
import { NAV_GROUPS } from "../lib/nav.js";
import { useLook } from "../lib/look.js";
import { fmtDate, gmailThreadUrl, timeAgo, todayYMD } from "../lib/stats.js";
import { clock, focusTimer, playSound, releaseAudio, setSound, soundSupported, useClickSounds, useFocus, useReducedMotionPref, useSound, useSpringValues } from "../lib/island.js";
import { music, songTime, useMusic } from "../lib/music.js";
import { spotify, spotifySeconds, useSpotify } from "../lib/spotify.js";
import { useLyrics } from "../lib/lyrics.js";
import { scout, SCOUT_DEMO, snapshotOf, useScout } from "../lib/scout.js";
import { composeLink } from "./ContactDrawer.jsx";

// The island is one blue throughout. Sections no longer change its colour; only a failure turns the light red.
const BLUE = "#5d8dff";
const TABS = [
  { id: "home", label: "Home", icon: Home, accent: BLUE },
  { id: "scout", label: "Scout", icon: MessageCircle, accent: BLUE },
  { id: "inbox", label: "Needs you", icon: Inbox, accent: BLUE },
  { id: "focus", label: "Focus", icon: Timer, accent: BLUE },
  { id: "music", label: "Music", icon: Music, accent: BLUE },
  { id: "calendar", label: "Up next", icon: CalendarDays, accent: BLUE },
  { id: "actions", label: "Actions", icon: Zap, accent: BLUE },
];
const TONE = { music: BLUE, calm: BLUE, warm: BLUE, focus: BLUE, event: BLUE, good: BLUE, bad: "#ff6b6b" };
const TILE = { needs: "#2f5fd8", week: "#5d8dff", focus: "#3d8bf2" };
const PAGES = NAV_GROUPS.flatMap((g) => g.items);
const PILL = { w: 188, h: 36 };
// The main pages. These used to be the tabs in the top bar.
const MAIN = [
  { to: "/dashboard", label: "Overview", icon: Sunrise, badge: "today" },
  { to: "/replies", label: "Replies", icon: Inbox, badge: "owe" },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/firms", label: "Firms", icon: Building2 },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/automation", label: "Automation", icon: Zap },
];

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const replies = (n) => `${n} ${n === 1 ? "reply" : "replies"}`;
const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "·";
const time12 = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
function dayAway(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  const now = new Date();
  const n = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/* ─────────────── small pieces ─────────────── */

// Scout, the island's bot: a small head with an antenna and two eyes.
// The eyes follow the pointer and blink; the mood changes with what the dashboard is doing.
//   idle · alert (someone needs you) · focus (timer running) · good (something worked) · bad (something failed) · open
function Bot({ mood = "idle", size }) {
  return (
    <span className="isl-bot" data-mood={mood} data-size={size} aria-hidden>
      <i className="isl-bot-antenna" />
      <span className="isl-bot-head"><i className="isl-bot-eye" /><i className="isl-bot-eye" /></span>
    </span>
  );
}

function PageNav({ items, counts, label }) {
  return (
    <nav className="isl-nav" aria-label={label}>
      {items.map(({ to, label, icon: Icon, badge }) => (
        <NavLink key={to} to={to} end title={label}>
          <Icon size={14} /><span>{label}</span>{counts[badge] > 0 && <b className="isl-count tabular">{counts[badge]}</b>}
        </NavLink>
      ))}
    </nav>
  );
}

// What just happened, shown inside the open island. The same message the old toast showed, with Undo when the action offers it.
function Activity({ toast, busy, onUndo, onDismiss }) {
  const Icon = toast.error ? AlertCircle : Check;
  return (
    <div className="isl-activity">
      <span className="isl-activity-icon" aria-hidden><Icon size={13} strokeWidth={2.6} /></span>
      <span className="isl-activity-text">{toast.text}</span>
      {toast.undo && <button type="button" onClick={onUndo} disabled={busy} data-hold className="isl-chip">{busy ? "Undoing…" : "Undo"}</button>}
      <button type="button" onClick={onDismiss} aria-label="Dismiss" data-hold className="isl-x"><X size={13} /></button>
    </div>
  );
}

function Burst({ id }) {
  return <span key={id} className="isl-burst" aria-hidden>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--a": `${i * 36 + (i % 2) * 14}deg`, "--d": `${18 + (i % 3) * 7}px` }} />)}</span>;
}

/* ─────────────── modules ─────────────── */

function HomeModule({ data, focus, go, setTab, close }) {
  const { stats, openDraft, next, best } = data;
  const needs = stats.owe.length + stats.followUps.length;
  const sent = stats.thisWeek.sent, goal = stats.weeklyGoal;
  const pct = Math.min(1, goal ? sent / goal : 0);
  return (
    <div className="isl-home">
      <div className="isl-tiles">
        <button type="button" className="isl-tile isl-rise" style={{ "--tile": TILE.needs, "--i": 0 }} data-snd="none" onClick={() => setTab("inbox")}>
          <span className="isl-eyebrow">Needs you</span>
          <span className="isl-big tabular">{needs}</span>
          <span className="isl-sub">{needs ? `${replies(stats.owe.length)} · ${plural(stats.followUps.length, "follow\u2011up")}` : "You're all caught up"}</span>
        </button>
        <div className="isl-tile is-wide isl-rise" style={{ "--tile": TILE.week, "--i": 1 }}>
          <span className="isl-eyebrow">This week</span>
          <span className="isl-big tabular">{sent}<small> / {goal} emails</small></span>
          <span className="isl-meter" role="img" aria-label={`${sent} of ${goal} emails sent this week`}><i style={{ "--pct": pct }} /></span>
          <span className="isl-sub has-button">{replies(stats.thisWeek.replies)} · {stats.thisWeek.replyRate}% reply rate</span>
          <button type="button" className="isl-round" aria-label="Write a new email" onClick={() => go("/compose")}><Plus size={16} /></button>
        </div>
        <div className="isl-tile isl-rise" style={{ "--tile": TILE.focus, "--i": 2 }}>
          <span className="isl-eyebrow">Focus</span>
          <span className="isl-big tabular">{clock(focus.left)}</span>
          <span className="isl-sub has-button">{focus.state === "running" ? "In session" : focus.state === "paused" ? "Paused" : focus.sessions ? `${plural(focus.sessions, "session")} today` : "Ready when you are"}</span>
          <button type="button" className="isl-round" aria-label={focus.state === "running" ? "Pause focus timer" : "Start focus timer"}
            onClick={() => (focus.state === "running" ? focusTimer.pause() : focusTimer.start())}>
            {focus.state === "running" ? <Pause size={15} /> : <Play size={15} className="translate-x-px" />}
          </button>
        </div>
      </div>
      {(best || next) && (
        <div className="isl-rows">
          {best && (
            <div className="isl-row isl-rise" style={{ "--i": 3 }}>
              <span className="isl-avatar">{initials(best.c.name)}</span>
              <span className="isl-row-text"><b>{best.title}</b><span>{best.sub}</span></span>
              {best.kind === "reply"
                ? <button type="button" className="isl-chip is-solid" onClick={() => { close(); openDraft(best.c.email); }}>Reply</button>
                : <button type="button" className="isl-chip is-solid" onClick={() => go(composeLink(best.c))}>Follow up</button>}
            </div>
          )}
          {next && (
            <button type="button" className="isl-row is-link isl-rise" style={{ "--i": 4 }} data-snd="none" onClick={() => setTab("calendar")}>
              <span className="isl-avatar is-event"><CalendarDays size={14} /></span>
              <span className="isl-row-text"><b>{next.title}</b><span>{[fmtDate(next.date), time12(next.time)].filter(Boolean).join(" · ")}</span></span>
              <span className="isl-when">{dayAway(next.date)}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function InboxModule({ data, go, close }) {
  const { stats, openDraft, openContact } = data;
  const rows = [
    ...stats.owe.map((c) => ({ c, kind: "reply", text: c.lastThread?.snippet ? `“${c.lastThread.snippet.slice(0, 64)}”` : "Replied to you", when: timeAgo(c.lastThread?.at) })),
    ...stats.followUps.map((c) => ({ c, kind: "follow", text: "No reply yet", when: timeAgo(c.lastSentAt) })),
  ];
  if (!rows.length) return <p className="isl-empty isl-rise">You're all caught up. Nobody is waiting on you.</p>;
  const shown = rows.slice(0, 4);
  return (
    <div className="isl-rows">
      {shown.map(({ c, kind, text, when }, i) => (
        <div key={`${kind}-${c.email}`} className="isl-row isl-rise" style={{ "--i": i }}>
          <button type="button" className="isl-avatar" aria-label={`Open ${c.name}`} onClick={() => { close(); openContact(c.email); }}>{initials(c.name)}</button>
          <span className="isl-row-text"><b>{c.name}{c.firm ? <em> · {c.firm}</em> : null}</b><span>{text}</span></span>
          <span className="isl-when">{when}</span>
          {kind === "reply"
            ? (c.lastThread?.threadId ? <button type="button" className="isl-chip is-solid" onClick={() => { close(); openDraft(c.email); }}>Reply</button> : null)
            : <button type="button" className="isl-chip" onClick={() => go(composeLink(c))}>Follow up</button>}
        </div>
      ))}
      <div className="isl-foot isl-rise" style={{ "--i": shown.length }}>
        {stats.owe.length > 0 && <button type="button" className="isl-link" onClick={() => go("/replies")}>All {replies(stats.owe.length)} <ArrowUpRight size={12} /></button>}
        {stats.followUps.length > 0 && <button type="button" className="isl-link" onClick={() => go("/pipeline?view=follow-ups")}>All {plural(stats.followUps.length, "follow-up")} <ArrowUpRight size={12} /></button>}
      </div>
    </div>
  );
}

function FocusModule({ focus }) {
  const running = focus.state === "running", idle = focus.state === "idle";
  const doneAt = new Date(focus.endsAt || Date.now() + focus.left * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (
    <div className="isl-focus">
      <div className="isl-focus-top isl-rise" style={{ "--i": 0 }}>
        <div>
          <p className="isl-clock tabular" aria-live="off">{clock(focus.left)}</p>
          <p className="isl-sub">{running ? `Done at ${doneAt}` : focus.state === "paused" ? "Paused" : `Start now, finish at ${doneAt}`}{focus.sessions ? ` · ${plural(focus.sessions, "session")} today` : ""}</p>
        </div>
        <div className="isl-focus-buttons">
          {!idle && <button type="button" className="isl-chip" onClick={focusTimer.reset}><RotateCcw size={12} /> Reset</button>}
          <button type="button" className="isl-go" onClick={running ? focusTimer.pause : focusTimer.start}>
            {running ? <><Pause size={14} /> Pause</> : <><Play size={14} /> {idle ? "Start" : "Resume"}</>}
          </button>
        </div>
      </div>
      {idle ? (
        <label className="isl-ruler isl-rise" style={{ "--i": 1, "--at": (focus.minutes - 5) / 55 }}>
          <span className="sr-only">Session length in minutes</span>
          <input type="range" min="5" max="60" step="5" value={focus.minutes} data-snd="none"
            onChange={(e) => { focusTimer.setMinutes(Number(e.target.value)); playSound("tap"); }} aria-valuetext={`${focus.minutes} minutes`} />
          <span className="isl-ruler-scale" aria-hidden>{[5, 15, 25, 35, 45, 60].map((n) => <i key={n} style={{ left: `${((n - 5) / 55) * 100}%` }}>{n}</i>)}</span>
        </label>
      ) : (
        <div className="isl-progress isl-rise" style={{ "--i": 1 }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(focus.progress * 100)} aria-label="Focus session progress">
          <i style={{ "--pct": focus.progress }} />
        </div>
      )}
    </div>
  );
}

// A cover for songs that carry no picture of their own: a record, tinted from the song's name so each one differs.
function Cover({ track, playing }) {
  if (track?.coverUrl) return <span className="isl-cover"><img src={track.coverUrl} alt="" /></span>;
  const hue = 222; // the island's blue
  return (
    <span className={`isl-cover is-drawn ${playing ? "is-spinning" : ""}`} style={{ "--hue": hue }} aria-hidden>
      <i /><i /><i />
    </span>
  );
}

// The part both sources share: cover, title, seek bar and transport.
function NowPlaying({ cover, title, artist, time, duration, playing, onToggle, onPrev, onNext, onSeek, lyricsOn, onLyrics, children }) {
  return (
    <div className="isl-now isl-rise" style={{ "--i": 0 }}>
      {cover}
      <div className="min-w-0 flex-1">
        <p className="isl-song">{title}</p>
        <p className="isl-sub">{artist}</p>
        <label className="isl-seek" style={{ "--at": duration ? Math.min(1, time / duration) : 0 }}>
          <span className="tabular">{songTime(time)}</span>
          <input type="range" min="0" max={Math.max(1, Math.floor(duration))} step="1" value={Math.min(Math.floor(time), Math.floor(duration) || 0)} data-snd="none"
            onChange={(e) => onSeek(Number(e.target.value))} aria-label="Position in the song" aria-valuetext={`${songTime(time)} of ${songTime(duration)}`} />
          <span className="tabular">{duration ? `-${songTime(Math.max(0, duration - time))}` : "0:00"}</span>
        </label>
        <div className="isl-transport">
          <button type="button" className="isl-tool is-icon" aria-label="Previous song" onClick={onPrev}><SkipBack size={16} /></button>
          <button type="button" className="isl-round is-static" aria-label={playing ? "Pause" : "Play"} onClick={onToggle}>{playing ? <Pause size={16} /> : <Play size={16} className="translate-x-px" />}</button>
          <button type="button" className="isl-tool is-icon" aria-label="Next song" onClick={onNext}><SkipForward size={16} /></button>
          <span className="ml-auto flex items-center gap-2">
            {children}
            {onLyrics && <button type="button" className="isl-chip" aria-pressed={lyricsOn} onClick={onLyrics}>Lyrics</button>}
          </span>
        </div>
      </div>
    </div>
  );
}

// The words to the song that's playing, shown in place of the song list. Musixmatch licenses them and asks
// for its tracking pixel to load whenever they're on screen, so it sits at the foot of the panel.
const NO_LYRICS = { not_found: "Musixmatch doesn't have lyrics for this song.", instrumental: "This one's instrumental.", restricted: "Musixmatch can't show these lyrics in your region." };
function LyricsPanel({ song, go }) {
  const l = useLyrics(song, true);
  const box = useRef(null);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [song?.title, song?.artist]);
  let body;
  if (!song?.title) body = <p className="isl-sub">Play a song to see its lyrics.</p>;
  else if (l.status === "loading" || l.status === "idle") body = <p className="isl-sub" role="status">Finding the lyrics…</p>;
  else if (l.status === "no_key") body = (
    <p className="isl-sub">Lyrics come from Musixmatch. Add a free Musixmatch key in Settings to see them. <button type="button" className="isl-link underline" onClick={() => go("/settings")}>Open Settings</button></p>
  );
  else if (l.status === "error") body = <p className="isl-sub" role="alert">{l.error}</p>;
  else if (l.status === "none") body = <p className="isl-sub">{NO_LYRICS[l.reason] || NO_LYRICS.not_found}</p>;
  else body = (
    <>
      <p className="isl-lyrics-text">{l.text}</p>
      {l.partial && <p className="isl-sub">Musixmatch's free key shows part of each song. A paid Musixmatch plan shows all of it.</p>}
      <p className="isl-lyrics-credit">Lyrics from Musixmatch{l.copyright ? `. ${l.copyright}` : ""}</p>
      {l.pixel && <img src={l.pixel} alt="" width="1" height="1" className="isl-pixel" referrerPolicy="no-referrer-when-downgrade" />}
    </>
  );
  return <div ref={box} className="isl-lyrics isl-rise" style={{ "--i": 1 }} aria-label={song?.title ? `Lyrics for ${song.title}` : "Lyrics"} tabIndex={l.status === "found" ? 0 : undefined}>{body}</div>;
}

function FilesView({ player, lyricsOn, onLyrics, go }) {
  const picker = useRef(null);
  const { tracks, index, playing, time, duration, error } = player;
  const track = tracks[index];
  const add = (
    <>
      <input ref={picker} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac" multiple hidden
        onChange={(e) => { music.add(e.target.files); e.target.value = ""; }} />
      <button type="button" className="isl-chip" onClick={() => picker.current?.click()}><Plus size={12} /> Add songs</button>
    </>
  );
  if (!tracks.length) return (
    <div className="isl-music-empty isl-rise">
      <Cover />
      <div>
        <p className="isl-song">Play your own music while you work</p>
        <p className="isl-sub">Add MP3, M4A or WAV files from this computer. They stay in this browser and are never uploaded.</p>
        <div className="mt-3 flex items-center gap-2">{add}</div>
        {error && <p className="isl-sub" role="alert">{error}</p>}
      </div>
    </div>
  );
  return (
    <>
      <NowPlaying cover={<Cover track={track} playing={playing} />} title={track?.title} artist={track?.artist || "From your files"} time={time} duration={duration} playing={playing}
        onToggle={() => { spotify.pause(); music.toggle(); }} onPrev={() => music.prev()} onNext={() => music.next()} onSeek={(v) => music.seek(v)} lyricsOn={lyricsOn} onLyrics={onLyrics}>{add}</NowPlaying>
      {error && <p className="isl-sub px-1" role="alert">{error}</p>}
      {lyricsOn ? <LyricsPanel song={track ? { title: track.title, artist: track.artist } : null} go={go} /> : <ul className="isl-queue isl-rise" style={{ "--i": 1 }} aria-label="Your songs">
        {tracks.map((t, i) => (
          <li key={t.id} className={i === index ? "is-current" : ""}>
            <button type="button" className="isl-queue-song" aria-current={i === index ? "true" : undefined} onClick={() => { spotify.pause(); music.play(i); }}>
              <span className="isl-queue-mark tabular">{i === index && playing ? <i className="isl-eq"><b /><b /><b /></i> : i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{t.title}{t.artist ? <em> · {t.artist}</em> : null}</span>
            </button>
            <button type="button" className="isl-x" aria-label={`Remove ${t.title}`} onClick={() => music.remove(t.id)}><Trash2 size={13} /></button>
          </li>
        ))}
      </ul>}
    </>
  );
}

function SpotifyView({ sp, lyricsOn, onLyrics, go }) {
  const [list, setList] = useState("liked");
  // Spotify gives a position and a moment; re-draw each second while a song runs so the bar moves.
  const [, tick] = useState(0);
  useEffect(() => {
    if (sp.paused || !sp.track) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [sp.paused, sp.track?.id]);

  if (sp.status === "off" || sp.status === "error") return (
    <div className="isl-music-empty isl-rise">
      <Cover />
      <div>
        <p className="isl-song">Play Spotify here</p>
        <p className="isl-sub">You log in on Spotify's own page, then this tab becomes one of your Spotify devices. Needs Spotify Premium.</p>
        <div className="mt-3 flex items-center gap-2"><button type="button" className="isl-chip is-solid" onClick={() => spotify.connect()}>Connect Spotify</button></div>
        {sp.error && <p className="isl-sub" role="alert">{sp.error}</p>}
      </div>
    </div>
  );
  if (sp.status === "connecting") return <p className="isl-empty isl-rise" role="status">Connecting to Spotify…</p>;

  const t = sp.track;
  const where = sp.here ? "Playing in this browser" : t ? `Playing on ${sp.device || "another device"}` : sp.status === "ready" ? "This browser is ready as a Spotify device" : "Controlling your Spotify app";
  return (
    <>
      <NowPlaying cover={t?.cover ? <span className="isl-cover"><img src={t.cover} alt="" /></span> : <Cover />} title={t?.title || "Nothing playing"} artist={t?.artist || where}
        time={t ? spotifySeconds(sp) : 0} duration={sp.duration / 1000} playing={Boolean(t) && !sp.paused}
        onToggle={() => { music.toggle(false); spotify.toggle(); }} onPrev={() => spotify.prev()} onNext={() => spotify.next()} onSeek={(v) => spotify.seek(v)}
        lyricsOn={lyricsOn} onLyrics={onLyrics}>
        {sp.status === "ready" && t && !sp.here && <button type="button" className="isl-chip" onClick={() => { music.toggle(false); spotify.playHere(); }}>Play here</button>}
      </NowPlaying>
      <p className="isl-sub px-1">{t ? where : ""}{sp.error ? <span role="alert">{t ? " · " : ""}{sp.error}</span> : null}</p>
      {lyricsOn ? <LyricsPanel song={t ? { title: t.title, artist: t.artist } : null} go={go} /> : <>
      <div className="isl-source" role="group" aria-label="What to play">
        {[["liked", "Liked songs"], ["playlists", "Playlists"]].map(([id, label]) => <button key={id} type="button" aria-pressed={list === id} onClick={() => setList(id)}>{label}</button>)}
      </div>
      {list === "liked" && sp.needsLogin && (
        <p className="isl-sub px-1">Spotify needs one more permission to show your Liked songs. <button type="button" className="isl-link underline" onClick={() => spotify.connect()}>Reconnect Spotify</button></p>
      )}
      {list === "liked" && !sp.needsLogin && sp.liked.length === 0 && <p className="isl-sub px-1">{sp.likedLoaded ? "No Liked songs found on this account." : "Loading your Liked songs…"}</p>}
      {list === "liked" && sp.liked.length > 0 && (
        <ul className="isl-queue isl-rise" style={{ "--i": 1 }} aria-label="Your Liked songs">
          {sp.liked.map((song, i) => (
            <li key={song.id} className={t?.id === song.id ? "is-current" : ""}>
              <button type="button" className="isl-queue-song" aria-current={t?.id === song.id ? "true" : undefined} onClick={() => { music.toggle(false); spotify.playLiked(i); }}>
                <span className="isl-queue-art">{song.cover ? <img src={song.cover} alt="" loading="lazy" /> : null}</span>
                <span className="min-w-0 flex-1 truncate">{song.title}{song.artist ? <em> · {song.artist}</em> : null}</span>
                {t?.id === song.id && !sp.paused && <i className="isl-eq"><b /><b /><b /></i>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {list === "playlists" && (sp.playlists.length > 0 ? (
        <ul className="isl-queue isl-rise" style={{ "--i": 1 }} aria-label="Your playlists">
          {sp.playlists.map((pl) => (
            <li key={pl.uri}>
              <button type="button" className="isl-queue-song" onClick={() => { music.toggle(false); spotify.play(pl.uri); }}>
                <span className="isl-queue-art">{pl.cover ? <img src={pl.cover} alt="" loading="lazy" /> : null}</span>
                <span className="min-w-0 flex-1 truncate">{pl.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="isl-sub px-1">No playlists found on this account.</p>)}
      </>}
      <div className="isl-foot"><button type="button" className="isl-link" onClick={() => spotify.disconnect()}>Disconnect Spotify</button></div>
    </>
  );
}

function MusicModule({ player, sp, go }) {
  const [lyricsOn, setLyricsOn] = useState(() => { try { return localStorage.getItem("island-lyrics") === "on"; } catch { return false; } });
  const toggleLyrics = () => setLyricsOn((on) => { try { localStorage.setItem("island-lyrics", on ? "off" : "on"); } catch {} return !on; });
  const [source, setSource] = useState(() => {
    try { const s = localStorage.getItem("island-music-source"); if (s === "spotify" || s === "files") return s; } catch {}
    return sp.status !== "off" || !player.tracks.length ? "spotify" : "files";
  });
  const pick = (s) => { setSource(s); try { localStorage.setItem("island-music-source", s); } catch {} };
  return (
    <div className="isl-music">
      <div className="isl-source" role="group" aria-label="Music source">
        {[["spotify", "Spotify"], ["files", "Your files"]].map(([id, label]) => <button key={id} type="button" aria-pressed={source === id} onClick={() => pick(id)}>{label}</button>)}
      </div>
      {source === "spotify" ? <SpotifyView sp={sp} lyricsOn={lyricsOn} onLyrics={toggleLyrics} go={go} /> : <FilesView player={player} lyricsOn={lyricsOn} onLyrics={toggleLyrics} go={go} />}
    </div>
  );
}

// Talk to Scout. It answers from your dashboard and can open drafts, start the timer or open a page.
// It never sends email: anything it prepares waits for you.
const ASK_FIRST = ["Brief me on today", "Who's waiting on me?", "Draft my follow-ups"];
// An email Scout wrote. You can change it here; saving puts it in your Gmail drafts, in that conversation. Nothing sends.
function DraftCard({ d, account, notify }) {
  const done = d.state === "saved", saving = d.state === "saving";
  const [copied, setCopied] = useState(false);
  const rows = Math.min(9, Math.max(5, d.body.split("\n").length + Math.floor(d.body.length / 90)));
  const save = async () => { if (await scout.saveDraft(d.id)) notify(`Draft saved in Gmail for ${d.name.split(" ")[0]}`); };
  const copy = async () => { try { await navigator.clipboard.writeText(d.body); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} };
  return (
    <div className="isl-draft" data-state={d.state}>
      <div className="isl-draft-head">
        <span>{d.kind === "reply" ? "Reply" : "Follow-up"} to {d.name}</span>
        {done && <span className="isl-did"><Check size={11} strokeWidth={2.6} />In your Gmail drafts</span>}
      </div>
      <textarea value={d.body} rows={rows} readOnly={done || saving} onChange={(e) => scout.editDraft(d.id, e.target.value)} aria-label={`Email to ${d.name}`} spellCheck="true" />
      {d.error && <p role="alert" className="isl-draft-error">{d.error}</p>}
      <div className="isl-draft-foot">
        {done ? (
          d.threadId ? <a className="isl-chip" href={gmailThreadUrl(d.threadId, account)} target="_blank" rel="noreferrer">Open in Gmail to send</a> : <span className="isl-sub">Open Gmail to send it.</span>
        ) : (
          <>
            <button type="button" className="isl-chip is-solid" data-snd="success" onClick={save} disabled={saving || !d.body.trim()}>{saving ? "Saving…" : "Save to Gmail drafts"}</button>
            <button type="button" className="isl-chip" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            <button type="button" className="isl-link" onClick={() => scout.dismissDraft(d.id)} disabled={saving}>Dismiss</button>
          </>
        )}
      </div>
    </div>
  );
}

function ScoutModule({ chat, onAsk, mood, account, notify }) {
  const [text, setText] = useState("");
  const log = useRef(null), field = useRef(null);
  useEffect(() => {
    const box = log.current;
    if (!box) return;
    // New emails to review: start at Scout's message so the first one is in view, not the last.
    const newest = chat.messages[chat.messages.length - 1];
    const bubbles = box.querySelectorAll(".isl-msg.is-assistant:not(.is-waiting)");
    const start = !chat.busy && newest?.drafts?.length ? bubbles[bubbles.length - 1] : null;
    box.scrollTo({ top: start ? start.offsetTop - box.offsetTop : box.scrollHeight });
  }, [chat.messages.length, chat.busy]);
  const send = (value) => { const q = (value ?? text).trim(); if (!q || chat.busy) return; setText(""); onAsk(q); field.current?.focus(); };
  return (
    <div className="isl-scout">
      {chat.messages.length === 0 ? (
        <div className="isl-scout-hello isl-rise">
          <Bot mood={mood} size="lg" />
          <div>
            <p className="isl-song">Ask Scout</p>
            <p className="isl-sub">It answers from your dashboard, briefs you on the day, and writes replies and follow-ups for you to review. It never sends an email for you.{SCOUT_DEMO ? " This is the demo, so it knows a short list of things." : ""}</p>
          </div>
        </div>
      ) : (
        <div ref={log} className="isl-chat" role="log" aria-label="Conversation with Scout" aria-live="polite">
          {chat.messages.map((m, i) => (
            <Fragment key={i}>
              <div className={`isl-msg is-${m.role} ${m.error ? "is-error" : ""}`}>
                <p>{m.content}</p>
                {m.error && /AI key/.test(m.content) && (
                  <a href="/settings#keys" className="isl-chip is-solid" style={{ alignSelf: "flex-start", marginTop: 6 }}>Set up the AI key</a>
                )}
                {m.did?.map((line) => <span key={line} className="isl-did"><Check size={11} strokeWidth={2.6} />{line}</span>)}
              </div>
              {m.drafts?.filter((d) => d.state !== "dismissed").map((d) => <DraftCard key={d.id} d={d} account={account} notify={notify} />)}
              {m.drafts?.filter((d) => d.state === "new").length > 1 && (
                <button type="button" className="isl-chip is-solid isl-save-all" data-snd="success"
                  onClick={async () => { const n = await scout.saveDrafts(m.drafts.filter((d) => d.state === "new").map((d) => d.id)); if (n) notify(`${n} ${n === 1 ? "draft" : "drafts"} saved in Gmail`); }}>
                  Save all {m.drafts.filter((d) => d.state === "new").length} to Gmail drafts
                </button>
              )}
            </Fragment>
          ))}
          {chat.busy && <div className="isl-msg is-assistant is-waiting" aria-label={chat.working || "Scout is thinking"}><i /><i /><i />{chat.working && <span>{chat.working}</span>}</div>}
        </div>
      )}
      {chat.messages.length === 0 && (
        <div className="isl-ask-first isl-rise" style={{ "--i": 1 }}>
          {ASK_FIRST.map((q) => <button key={q} type="button" className="isl-chip" onClick={() => send(q)}>{q}</button>)}
        </div>
      )}
      <form className="isl-ask" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Ask Scout, or tell it what to do" aria-label="Message Scout" autoComplete="off" enterKeyHint="send" />
        {chat.messages.length > 0 && <button type="button" className="isl-link" onClick={() => scout.clear()}>Clear</button>}
        <button type="submit" className="isl-round is-static is-small" aria-label="Send" disabled={!text.trim() || chat.busy}><Send size={14} /></button>
      </form>
    </div>
  );
}

function CalendarModule({ data, go, close }) {
  const { events, openContact } = data;
  if (!events.length) return (
    <div className="isl-rows">
      <p className="isl-empty isl-rise">Nothing on your calendar yet.</p>
      <div className="isl-foot isl-rise" style={{ "--i": 1 }}><button type="button" className="isl-link" onClick={() => go("/calendar")}>Open calendar <ArrowUpRight size={12} /></button></div>
    </div>
  );
  return (
    <div className="isl-rows">
      {events.map((e, i) => {
        const [, m, d] = e.date.split("-").map(Number);
        const soon = e.type === "Deadline" && ["today", "tomorrow", "in 2 days", "in 3 days"].includes(dayAway(e.date));
        return (
          <button key={e.id || `${e.title}-${e.date}`} type="button" className="isl-row is-link isl-rise" style={{ "--i": i }}
            onClick={() => (e.contact && e.source === "contact" ? (close(), openContact(e.contact)) : go("/calendar"))}>
            <span className="isl-date"><b className="tabular">{d}</b><i>{new Date(2000, m - 1, 1).toLocaleString("en-US", { month: "short" })}</i></span>
            <span className="isl-row-text"><b>{e.title}</b><span>{[e.type, e.firm, time12(e.time)].filter(Boolean).join(" · ")}</span></span>
            <span className={`isl-when ${soon ? "is-soon" : ""}`}>{dayAway(e.date)}</span>
          </button>
        );
      })}
      <div className="isl-foot isl-rise" style={{ "--i": events.length }}><button type="button" className="isl-link" onClick={() => go("/calendar")}>Open calendar <ArrowUpRight size={12} /></button></div>
    </div>
  );
}

function ActionsModule({ data, go, close, pathname, light, toggleTheme, onShortcuts, onLogout }) {
  const { setPalette, best, openDraft, scheduled } = data;
  const queued = scheduled.filter((x) => x.status === "pending").length;
  const actions = [
    { label: "New email", hint: "C", icon: Plus, to: "/compose" },
    { label: "Search", hint: "⌘K", icon: Search, run: () => { close(); setPalette(true); } },
    { label: "Templates", icon: FileText, to: "/templates" },
    { label: "Automation", hint: queued ? `${queued} queued` : "", icon: Zap, to: "/automation" },
    { label: "Analytics", icon: BarChart3, to: "/analytics" },
    { label: "Import from Gmail", icon: Download, to: "/import" },
    { label: light ? "Dark mode" : "Light mode", icon: light ? Moon : Sun, run: toggleTheme },
    { label: "Shortcuts", hint: "?", icon: CircleHelp, run: () => { close(); onShortcuts(); } },
    onLogout && { label: "Log out", icon: LogOut, run: onLogout },
  ].filter((a) => a && a.to !== pathname);
  return (
    <div className="isl-actions">
      {best && (
        <div className="isl-row isl-rise" style={{ "--i": 0 }}>
          <span className="isl-avatar">{initials(best.c.name)}</span>
          <span className="isl-row-text"><b>Suggested: {best.title}</b><span>{best.sub}</span></span>
          {best.kind === "reply"
            ? <button type="button" className="isl-chip is-solid" onClick={() => { close(); openDraft(best.c.email); }}>Reply</button>
            : <button type="button" className="isl-chip is-solid" onClick={() => go(composeLink(best.c))}>Follow up</button>}
        </div>
      )}
      <div className="isl-grid">
        {actions.map(({ label, hint, icon: Icon, to, run }, i) => (
          <button key={label} type="button" className="isl-action isl-rise" style={{ "--i": i + 1 }} onClick={() => (to ? go(to) : run())}>
            <Icon size={15} /><span>{label}</span>{hint && <kbd>{hint}</kbd>}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─────────────── the island ─────────────── */

export default function Island({ light, toggleTheme, onShortcuts, onLogout }) {
  const outreach = useOutreach();
  const { stats, calendar, toast, dismissToast, notify, palette, drawer, draftFor, scheduled = [], settings } = outreach;
  const look = useLook();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotionPref();
  const sound = useSound();
  const focus = useFocus();
  const player = useMusic();
  const sp = useSpotify();
  const chat = useScout();
  useEffect(() => { music.init(); spotify.init(); }, []);
  useClickSounds(sound);

  const [open, setOpen] = useState(false);
  const [tab, setTabState] = useState("home");
  const [dir, setDir] = useState("fwd");
  const [fact, setFact] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [focusedIn, setFocusedIn] = useState(false);
  const [burst, setBurst] = useState(0);
  const [opens, setOpens] = useState(0);
  const [view, setView] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [pillSize, setPillSize] = useState(PILL);
  const [panelH, setPanelH] = useState(320);
  const [marker, setMarker] = useState(null);

  const box = useRef(null), pill = useRef(null), panel = useRef(null), main = useRef(null), tabsRef = useRef(null);
  const openRef = useRef(open); openRef.current = open;

  /* —— what to show —— */
  const today = todayYMD();
  const events = useMemo(() => calendar.filter((e) => e.date >= today).slice(0, 4), [calendar, today]);
  const next = events[0] || null;
  const best = useMemo(() => {
    const reply = stats.owe.find((c) => c.lastThread?.threadId);
    if (reply) return { kind: "reply", c: reply, title: `Reply to ${reply.name}`, sub: `${reply.firm ? `${reply.firm} · ` : ""}wrote ${timeAgo(reply.lastThread.at)}` };
    const follow = stats.followUps[0];
    if (follow) return { kind: "follow", c: follow, title: `Follow up with ${follow.name}`, sub: `${follow.firm ? `${follow.firm} · ` : ""}emailed ${timeAgo(follow.lastSentAt)}` };
    return null;
  }, [stats.owe, stats.followUps]);

  // The pill cycles through whatever is true right now. The page you're on decides what leads.
  const facts = useMemo(() => {
    const list = [];
    const owe = stats.owe.length, follow = stats.followUps.length;
    if (owe || follow) list.push({ id: "needs", tone: "warm", text: [owe && replies(owe), follow && plural(follow, "follow-up")].filter(Boolean).join(" · ") });
    if (next) list.push({ id: "next", tone: next.type === "Deadline" ? "warm" : "event", text: `${next.title} · ${dayAway(next.date)}` });
    list.push({ id: "goal", tone: "calm", text: stats.thisWeek.sent >= stats.weeklyGoal ? `Weekly goal hit · ${stats.thisWeek.sent} sent` : `${stats.thisWeek.sent} of ${stats.weeklyGoal} sent this week` });
    const lead = pathname === "/calendar" ? "next" : pathname === "/analytics" || pathname === "/compose" ? "goal" : "needs";
    return list.sort((a, b) => (b.id === lead) - (a.id === lead));
  }, [stats.owe.length, stats.followUps.length, stats.thisWeek.sent, stats.weeklyGoal, next, pathname]);
  const shownFact = facts[fact % facts.length];

  useEffect(() => { setFact(0); }, [pathname]);
  useEffect(() => {
    if (open || hovered || reduced || toast || focus.state !== "idle" || facts.length < 2) return;
    const id = setInterval(() => { if (!document.hidden) setFact((n) => n + 1); }, 6500);
    return () => clearInterval(id);
  }, [open, hovered, reduced, toast, focus.state, facts.length]);

  /* —— things that just happened —— */
  useEffect(() => focusTimer.onDone((minutes) => notify(`Focus session done · ${minutes} min`, { focus: true })), [notify]);
  useEffect(() => {
    setFocusedIn(false);
    if (!toast) return;
    setBusy(false);
    playSound(toast.error ? "error" : toast.focus ? "done" : "success");
    if (!toast.error && (toast.focus || /sent|scheduled|replied|call set|referral/i.test(toast.text))) setBurst(toast.id);
  }, [toast?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!toast || hovered || focusedIn || busy) return;
    const id = setTimeout(() => dismissToast(toast.id), toast.undo ? 8000 : toast.error ? 6000 : 3600);
    return () => clearTimeout(id);
  }, [toast, hovered, focusedIn, busy, dismissToast]);
  // Undo and Dismiss vanish once used. If one of them had keyboard focus, hand it to the nearest thing that stays.
  const keepFocus = () => {
    if (!box.current?.contains(document.activeElement)) return () => {};
    return () => requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      (openRef.current ? tabsRef.current?.querySelector('[aria-selected="true"]') : main.current)?.focus({ preventScroll: true });
    });
  };
  const undo = async () => {
    const refocus = keepFocus();
    setBusy(true);
    refocus();
    try { await toast.undo(); notify("Undone"); } catch (error) { notify(error.message, { error: true }); }
    refocus();
  };
  const dismiss = () => { const refocus = keepFocus(); dismissToast(toast.id); refocus(); };

  /* —— opening, closing, moving between modules —— */
  const close = useCallback((refocus) => {
    if (!openRef.current) return;
    setOpen(false);
    playSound("close");
    if (refocus) requestAnimationFrame(() => main.current?.focus());
  }, []);
  const show = useCallback((to) => {
    if (to) { setDir("fwd"); setTabState(to); }
    setOpen(true);
    setOpens((n) => n + 1);
    playSound("open");
    requestAnimationFrame(() => tabsRef.current?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true }));
  }, []);
  const setTab = (id) => {
    if (id === tab) return;
    setDir(TABS.findIndex((t) => t.id === id) > TABS.findIndex((t) => t.id === tab) ? "fwd" : "back");
    setTabState(id);
    playSound("switch");
  };
  const go = (to) => { close(); navigate(to); };

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => () => releaseAudio(), []);
  useEffect(() => {
    const key = (event) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape" && openRef.current) { event.preventDefault(); close(true); return; }
      const editing = event.target instanceof Element && event.target.closest("input:not([type='range']), textarea, select, [contenteditable], [role='textbox']");
      if (editing || palette || drawer || draftFor || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.key.toLowerCase() === "i" && !document.querySelector("dialog[open]")) { event.preventDefault(); openRef.current ? close(true) : show(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close, show, palette, drawer, draftFor]);

  const tabKeys = (event) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const to = event.key === "ArrowRight" ? (i + 1) % TABS.length : event.key === "ArrowLeft" ? (i - 1 + TABS.length) % TABS.length : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    setTab(TABS[to].id);
    requestAnimationFrame(() => tabsRef.current?.querySelector('[aria-selected="true"]')?.focus());
  };

  // Whichever face is hidden is taken out of the tab order and away from screen readers.
  useLayoutEffect(() => {
    if (pill.current) pill.current.inert = open;
    if (panel.current) panel.current.inert = !open;
  }, [open]);

  /* —— measuring —— */
  useEffect(() => {
    const measure = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      if (pill.current) setPillSize({ w: Math.ceil(pill.current.offsetWidth), h: Math.ceil(pill.current.offsetHeight) });
      if (panel.current) setPanelH(Math.ceil(panel.current.offsetHeight));
    });
    if (pill.current) ro.observe(pill.current);
    if (panel.current) ro.observe(panel.current);
    return () => ro.disconnect();
  }, []);
  // The highlight under the active tab glides to wherever that tab is.
  useLayoutEffect(() => {
    const place = () => {
      const el = tabsRef.current?.querySelector('[aria-selected="true"]');
      if (el) setMarker({ left: el.offsetLeft, width: el.offsetWidth });
    };
    place();
    const ro = new ResizeObserver(place);
    if (tabsRef.current) ro.observe(tabsRef.current);
    return () => ro.disconnect();
  }, [tab, view.w]);

  /* —— the morph —— */
  // In the workspace look on a desktop the island hangs at the top centre. Everywhere else, and while a
  // drawer or dialog is up, it floats at the bottom centre and stays out of the way.
  const covered = Boolean(drawer || draftFor || palette);
  const top = look === "workspace" && view.w >= 1024 && !covered;
  // At the top it is a bar of page links around the bot. A message takes the bar over for a moment.
  const bar = top && !toast;
  const gutter = top ? 12 : 8;
  const wide = Math.min(800, view.w - gutter * 2);
  const maxH = Math.max(240, view.h - 28);
  const centre = (w) => (view.w - w) / 2;
  const target = open
    ? { x: centre(wide), y: 10, w: wide, h: Math.min(panelH, maxH), r: 28 }
    : { x: centre(pillSize.w), y: top ? 10 : 14, w: pillSize.w, h: pillSize.h, r: Math.min(24, pillSize.h / 2) };
  // Snap (don't glide) on first paint and when the dock moves between the top bar and the bottom edge.
  const [ready, setReady] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true))); return () => cancelAnimationFrame(id); }, []);
  const lastDock = useRef(top);
  const docked = lastDock.current !== top;
  useEffect(() => { lastDock.current = top; });
  useSpringValues(target, (v) => {
    const el = box.current;
    if (!el) return;
    el.style.right = `${v.x}px`;
    el.style[top ? "top" : "bottom"] = `${v.y}px`;
    el.style[top ? "bottom" : "top"] = "auto";
    el.style.width = `${Math.max(0, v.w)}px`;
    el.style.height = `${Math.max(0, v.h)}px`;
    el.style.borderRadius = `${Math.max(0, v.r)}px`;
  }, { instant: reduced || !ready || docked, stiffness: open ? 300 : 380, damping: open ? 25 : 30 });

  // Scout watches the pointer wherever it is on the page.
  useEffect(() => {
    if (reduced) return;
    let frame = 0, last = null;
    const watch = () => {
      frame = 0;
      const el = box.current;
      if (!el || !last) return;
      const r = el.getBoundingClientRect();
      const dx = last.x - (r.left + r.width / 2), dy = last.y - (r.top + 18);
      const far = Math.hypot(dx, dy) || 1, reach = Math.min(1, far / 220);
      el.style.setProperty("--ex", `${((dx / far) * 2 * reach).toFixed(2)}px`);
      el.style.setProperty("--ey", `${((dy / far) * 1.6 * reach).toFixed(2)}px`);
      el.style.setProperty("--tilt", `${((dx / far) * 5 * reach).toFixed(2)}deg`);
    };
    const move = (event) => { last = { x: event.clientX, y: event.clientY }; if (!frame) frame = requestAnimationFrame(watch); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, [reduced]);

  // Light under the glass follows the pointer; the closed pill leans toward it a little.
  const pointer = (event) => {
    const el = box.current;
    if (!el || reduced) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${event.clientX - r.left}px`);
    el.style.setProperty("--my", `${event.clientY - r.top}px`);
    if (!openRef.current && event.pointerType === "mouse") {
      el.style.setProperty("--tx", `${((event.clientX - r.left) / r.width - 0.5) * 5}px`);
      el.style.setProperty("--ty", `${((event.clientY - r.top) / r.height - 0.5) * 3}px`);
    }
    const tile = event.target instanceof Element && event.target.closest(".isl-tile, .isl-action");
    if (tile) {
      const t = tile.getBoundingClientRect();
      tile.style.setProperty("--px", `${event.clientX - t.left}px`);
      tile.style.setProperty("--py", `${event.clientY - t.top}px`);
    }
  };
  const settle = () => { box.current?.style.setProperty("--tx", "0px"); box.current?.style.setProperty("--ty", "0px"); };

  const spPlaying = Boolean(sp.track) && !sp.paused;
  const nowPlaying = spPlaying ? sp.track : player.playing ? player.tracks[player.index] : null;
  const active = TABS.find((t) => t.id === tab);
  const state = toast ? (toast.error ? "bad" : toast.focus ? "focus" : "good") : focus.state !== "idle" ? "focus" : nowPlaying ? "music" : shownFact.tone;
  const accent = open ? active.accent : TONE[state];
  const needs = stats.owe.length + stats.followUps.length;
  const page = pathname === "/dashboard" ? "Overview" : PAGES.find((p) => p.to === pathname)?.label || (pathname.startsWith("/hobbies") ? "Hobbies" : "");
  const data = { ...outreach, scheduled, events, next, best };

  // What Scout is allowed to do here. Every action is checked against real dashboard data before it runs,
  // and none of them sends anything.
  const PAGE_PATHS = { overview: "/dashboard", replies: "/replies", pipeline: "/pipeline", contacts: "/contacts", firms: "/firms", calendar: "/calendar", analytics: "/analytics", automation: "/automation", compose: "/compose", templates: "/templates", settings: "/settings" };
  const runScoutAction = ({ name, input = {} }) => {
    const person = outreach.contacts.find((c) => c.email === input.email);
    if (name === "start_focus") {
      const minutes = Math.min(60, Math.max(5, Math.round(Number(input.minutes) || 25)));
      focusTimer.setMinutes(minutes); focusTimer.start();
      return `Started a ${minutes}-minute focus session`;
    }
    if (name === "open_page" && PAGE_PATHS[input.page]) { setTimeout(() => go(PAGE_PATHS[input.page]), 900); return `Opening ${input.page}`; }
    if (!person) return "";
    if (name === "draft_reply") {
      if (!person.lastThread?.threadId) return "";
      setTimeout(() => { close(); outreach.openDraft(person.email); }, 900);
      return `Opened a reply draft to ${person.name}`;
    }
    if (name === "write_email") {
      const text = String(input.body || "").trim();
      return text ? { draft: { email: person.email, name: person.name, kind: input.kind === "reply" ? "reply" : "follow_up", body: text.slice(0, 2500) } } : "";
    }
    if (name === "open_contact") { setTimeout(() => { close(); outreach.openContact(person.email); }, 900); return `Opened ${person.name}`; }
    return "";
  };
  const askScout = (question) => scout.ask(question, snapshotOf(outreach, focus), runScoutAction);
  const counts = { today: needs, owe: stats.owe.length };
  const first = (settings?.name || "").trim().split(/\s+/)[0] || "";
  const mood = chat.busy ? "think" : toast ? (toast.error ? "bad" : "good") : focus.state === "running" ? "focus" : open ? "open" : needs > 0 ? "alert" : "idle";
  const pillLabel = focus.state === "running" ? `Focus timer, ${clock(focus.left)} left` : focus.state === "paused" ? `Focus timer paused at ${clock(focus.left)}` : shownFact.text;

  return (
    <>
      <div className="isl-scrim" data-open={open} aria-hidden onPointerDown={() => close()} />
      <section ref={box} className="isl" aria-label="Island" data-open={open} data-ready={ready} data-bar={bar} data-over={covered} data-hidden={covered && !toast && !open} data-dock={top ? "top" : "bottom"} data-state={state} data-activity={Boolean(toast)}
        style={{ "--isl-accent": accent }}
        onPointerMove={pointer} onPointerEnter={() => setHovered(true)} onPointerLeave={() => { setHovered(false); settle(); }}
        onFocus={(e) => { setFocusedIn(Boolean(e.target.closest?.("[data-hold]"))); }} onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return;
          setFocusedIn(false);
          if (e.relatedTarget) close(); // tabbed out of the open island
        }}>
        <span className="sr-only" role={toast?.error ? "alert" : "status"}>{toast?.text || ""}</span>
        {burst > 0 && <Burst id={burst} />}
        <div className="isl-clip">
        <span className="isl-glow" aria-hidden />
        <span className="isl-shine" aria-hidden />

        {/* closed: the pill */}
        <div ref={pill} className="isl-pill" >
          {bar && <PageNav items={MAIN.slice(0, 4)} counts={counts} label="Main pages" />}
          <button ref={main} type="button" className="isl-main" data-snd="none" aria-expanded={open} aria-controls="island-panel"
            aria-label={`${toast ? toast.text : pillLabel}. Open the island`} title="Open the island · I" onClick={() => show(toast ? undefined : focus.state !== "idle" ? "focus" : nowPlaying ? "music" : undefined)}>
            <Bot mood={mood} />
            {toast
              ? <span key={toast.id} className="isl-fact is-activity">{toast.text}</span>
              : focus.state !== "idle"
                ? <span className="isl-fact"><b className="tabular">{clock(focus.left)}</b>{bar ? "" : focus.state === "paused" ? " paused" : " focus"}</span>
                : nowPlaying ? <span className="isl-fact is-song"><i className="isl-eq"><b /><b /><b /></i>{nowPlaying.title}</span>
                  : bar ? null : <span key={shownFact.id} className="isl-fact">{shownFact.text}</span>}
            {!bar && !toast && !nowPlaying && needs > 0 && focus.state === "idle" && shownFact.id !== "needs" && <span className="isl-count tabular">{needs}</span>}
          </button>
          {bar && <PageNav items={MAIN.slice(4)} counts={counts} label="More pages" />}
          {toast?.undo && <button type="button" onClick={undo} disabled={busy} data-hold className="isl-chip">{busy ? "Undoing…" : "Undo"}</button>}
          {toast && <button type="button" onClick={dismiss} aria-label="Dismiss" data-hold className="isl-x"><X size={13} /></button>}
        </div>

        {/* open: the control centre */}
        <div ref={panel} id="island-panel" className="isl-panel" role="dialog" aria-label="Island control centre" 
          style={{ width: wide, maxHeight: maxH }}>
          {/* in keyboard order: sections, then the section itself, then sound and close. CSS puts them back in visual order. */}
          <div ref={tabsRef} className="isl-tabs" role="tablist" aria-label="Island sections" onKeyDown={tabKeys}>
            {marker && <span className="isl-marker" aria-hidden style={{ left: marker.left, width: marker.width }} />}
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" role="tab" id={`island-tab-${id}`} aria-selected={tab === id} aria-controls={`island-${id}`} tabIndex={tab === id ? 0 : -1}
                data-snd="none" className="isl-tab" onClick={() => setTab(id)} title={label}>
                <span className="isl-tab-icon"><Icon size={15} />{((id === "focus" && focus.state === "running") || (id === "music" && (player.playing || spPlaying))) && <i className="isl-live" />}</span>
                <span className="isl-tab-label">{label}</span>
                {id === "inbox" && needs > 0 && <span className="isl-count tabular">{needs}</span>}
              </button>
            ))}
          </div>
          <div key={`${tab}-${opens}`} className="isl-body" data-dir={dir} role="tabpanel" id={`island-${tab}`} aria-labelledby={`island-tab-${tab}`}>
            {tab === "home" && <HomeModule data={data} focus={focus} go={go} setTab={setTab} close={close} />}
            {tab === "scout" && <ScoutModule chat={chat} onAsk={askScout} mood={mood} account={outreach.gmail?.email} notify={outreach.notify} />}
            {tab === "inbox" && <InboxModule data={data} go={go} close={close} />}
            {tab === "focus" && <FocusModule focus={focus} />}
            {tab === "music" && <MusicModule player={player} sp={sp} go={go} />}
            {tab === "calendar" && <CalendarModule data={data} go={go} close={close} />}
            {tab === "actions" && <ActionsModule data={data} go={go} close={close} pathname={pathname} light={light} toggleTheme={toggleTheme} onShortcuts={onShortcuts} onLogout={onLogout} />}
          </div>

          {toast && <Activity key={toast.id} toast={toast} busy={busy} onUndo={undo} onDismiss={dismiss} />}
          <header className="isl-head">
            <Bot mood={mood} size="lg" />
            <p className="isl-stamp">{first ? <b>{first}'s Outreach · </b> : null}{new Date().toLocaleDateString("en-US", { weekday: "short", day: "2-digit", month: "short" })}{page ? <span> / {page}</span> : null}</p>
            <div className="isl-head-tools">
              {soundSupported() && (
                <button type="button" className="isl-tool" data-snd="none" aria-pressed={sound} aria-label="Sound effects" onClick={() => setSound(!sound)} title={sound ? "Turn sound off" : "Turn sound on"}>
                  {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}<span>{sound ? "Sound on" : "Sound off"}</span>
                </button>
              )}
              <button type="button" className="isl-tool is-icon" data-snd="none" aria-label="Close the island" title="Close · Esc" onClick={() => close(true)}><X size={15} /></button>
            </div>
          </header>
        </div>
        </div>
      </section>
    </>
  );
}
