import { useState } from 'react';
import { Award, Calendar, CheckCircle2, Lock, Play, Star, Trophy, X } from 'lucide-react';
import type { Translations } from '../game/i18n';
import { getTotalCareerStars } from '../game/storage';
import { ACHIEVEMENTS, CAREER_EVENTS, TRACK_CONFIGS } from '../game/tracks';
import type { CareerEvent, Language, PlayerProfile } from '../game/types';

interface CareerPanelProps {
  profile: PlayerProfile;
  language: Language;
  t: Translations;
  onLaunchEvent: (ev: CareerEvent) => void;
  onClose: () => void;
}

type CareerTab = 'events' | 'daily' | 'achievements' | 'leaderboards';

function formatRaceTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec - Math.floor(totalSec)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function CareerPanel({
  profile,
  language,
  t,
  onLaunchEvent,
  onClose,
}: CareerPanelProps) {
  const [tab, setTab] = useState<CareerTab>('events');
  const totalStars = getTotalCareerStars(profile);
  const maxStars = CAREER_EVENTS.length * 3;
  const originCls = t.dir === 'rtl' ? 'origin-right' : 'origin-left';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/60">
      <div className="hud-surface-strong rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden border border-white/15">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-lg font-bold text-white leading-tight">{t.career}</h2>
              <div className="text-xs text-amber-300 font-speed tabular-nums flex items-center gap-1.5 mt-0.5">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>
                  {totalStars} / {maxStars}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-4 sm:px-6 py-3 border-b border-white/10 overflow-x-auto">
          {(
            [
              { id: 'events', label: t.events, Icon: Trophy },
              { id: 'daily', label: t.dailyChallenges, Icon: Calendar },
              { id: 'achievements', label: t.achievements, Icon: Award },
              { id: 'leaderboards', label: t.leaderboards, Icon: Star },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
                tab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {tab === 'events' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {CAREER_EVENTS.map((ev) => {
                const stars = profile.careerStars[ev.id] ?? 0;
                const locked = totalStars < ev.unlockStarsRequired;
                const track = TRACK_CONFIGS[ev.trackId];
                return (
                  <div
                    key={ev.id}
                    className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                      locked
                        ? 'bg-white/4 border-white/8 opacity-65'
                        : 'bg-white/7 border-white/15'
                    }`}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-speed text-xs font-bold text-amber-400">
                          #{String(ev.index).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-bold text-white truncate">
                          {ev.title[language]}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {track.name[language]} · {t.modes[ev.mode]} · {t.difficulties[ev.difficulty]}
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-0.5">
                          {[0, 1, 2].map((i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < stars
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-600'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-speed text-emerald-400 tabular-nums">
                          +{ev.rewardCr.toLocaleString()} {t.credits}
                        </span>
                      </div>
                    </div>

                    {locked ? (
                      <div className="flex flex-col items-center gap-0.5 text-[10px] text-slate-400 shrink-0 min-w-[66px]">
                        <Lock className="w-4 h-4" />
                        <span className="font-speed tabular-nums">
                          {ev.unlockStarsRequired} ★
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onLaunchEvent(ev)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{t.startRace}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'daily' && (
            <div className="flex flex-col gap-3">
              {profile.dailyChallenges.map((dc) => {
                const pct = Math.min(1, dc.progress / Math.max(1, dc.target));
                return (
                  <div
                    key={dc.id}
                    className={`rounded-xl p-4 border flex flex-col gap-2.5 ${
                      dc.completed
                        ? 'bg-emerald-500/12 border-emerald-400/40'
                        : 'bg-white/6 border-white/12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {dc.completed && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        <span className="text-sm font-bold text-white">{dc.title[language]}</span>
                      </div>
                      <span className="font-speed text-xs font-bold text-amber-400 tabular-nums shrink-0">
                        +{dc.rewardCr.toLocaleString()} {t.credits}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${originCls}`}
                          style={{
                            width: '100%',
                            transform: `scaleX(${pct})`,
                            backgroundColor: dc.completed ? '#22c55e' : '#f59e0b',
                          }}
                        />
                      </div>
                      <span className="font-speed text-xs text-slate-300 tabular-nums">
                        {dc.progress}/{dc.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = profile.unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl p-3.5 border flex items-start justify-between gap-3 ${
                      unlocked
                        ? 'bg-amber-500/12 border-amber-400/40'
                        : 'bg-white/5 border-white/10 opacity-70'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Award
                        className={`w-5 h-5 mt-0.5 shrink-0 ${
                          unlocked ? 'text-amber-400' : 'text-slate-500'
                        }`}
                      />
                      <div>
                        <div className="text-sm font-bold text-white">{ach.title[language]}</div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          {ach.desc[language]}
                        </div>
                      </div>
                    </div>
                    <span className="font-speed text-[11px] font-bold text-emerald-400 tabular-nums shrink-0">
                      +{ach.rewardCr.toLocaleString()} {t.credits}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'leaderboards' && (
            <div className="flex flex-col gap-2">
              {profile.leaderboards.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-sm">{t.noRecords}</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="text-slate-400 border-b border-white/10">
                        <th className="py-2 text-start font-semibold">{t.racer}</th>
                        <th className="py-2 text-start font-semibold">{t.modes.circuit}</th>
                        <th className="py-2 text-start font-semibold">{t.vehiclesTab}</th>
                        <th className="py-2 text-end font-semibold">{t.score}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.leaderboards.slice(0, 20).map((entry) => {
                        const tr = TRACK_CONFIGS[entry.trackId];
                        const isPoints = entry.mode === 'drift' || entry.mode === 'pursuit';
                        return (
                          <tr key={entry.id} className="border-b border-white/6 text-slate-200">
                            <td className="py-2.5 font-semibold">{entry.playerName}</td>
                            <td className="py-2.5 text-slate-300">
                              {tr.name[language]} · {t.modes[entry.mode]}
                            </td>
                            <td className="py-2.5 text-slate-300">{entry.vehicleName}</td>
                            <td className="py-2.5 text-end font-speed font-bold text-amber-400 tabular-nums">
                              {isPoints
                                ? entry.score.toLocaleString()
                                : formatRaceTime(entry.score)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
