import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Palette, Wrench, Car, Lock, Play } from 'lucide-react';
import type { Translations } from '../game/i18n';
import { getCarCustomization, getCarUpgrades } from '../game/storage';
import type {
  Language,
  PlayerProfile,
  UpgradeKey,
  VehicleClass,
  VehicleCustomization,
} from '../game/types';
import {
  BODY_KIT_STYLES,
  computeEffectiveStats,
  DECAL_STYLES,
  getVehicleById,
  PAINT_SWATCHES,
  RIM_STYLES,
  RIM_SWATCHES,
  SPOILER_STYLES,
  UPGRADE_COSTS,
  UPGRADE_KEYS,
  VEHICLES,
} from '../game/vehicles';

interface GaragePanelProps {
  profile: PlayerProfile;
  language: Language;
  t: Translations;
  onSelectCar: (carId: string) => void;
  onBuyCar: (carId: string) => void;
  onUpgrade: (carId: string, key: UpgradeKey) => void;
  onCustomize: (carId: string, patch: Partial<VehicleCustomization>) => void;
  onBack: () => void;
  onStartRace: () => void;
}

type GarageTab = 'vehicles' | 'upgrades' | 'customize';

export function GaragePanel({
  profile,
  language,
  t,
  onSelectCar,
  onBuyCar,
  onUpgrade,
  onCustomize,
  onBack,
  onStartRace,
}: GaragePanelProps) {
  const [tab, setTab] = useState<GarageTab>('vehicles');
  const [classFilter, setClassFilter] = useState<'all' | VehicleClass>('all');

  const selectedSpec = getVehicleById(profile.selectedCarId);
  const upgrades = getCarUpgrades(profile, selectedSpec.id);
  const custom = getCarCustomization(profile, selectedSpec.id);
  const eff = computeEffectiveStats(selectedSpec, upgrades);
  const BackIcon = t.dir === 'rtl' ? ArrowRight : ArrowLeft;
  const originCls = t.dir === 'rtl' ? 'origin-right' : 'origin-left';

  const filteredVehicles =
    classFilter === 'all' ? VEHICLES : VEHICLES.filter((v) => v.vehicleClass === classFilter);

  const statRows = [
    { label: t.statsSpeed, value: eff.display.speed, color: '#38bdf8' },
    { label: t.statsAccel, value: eff.display.accel, color: '#f59e0b' },
    { label: t.statsHandling, value: eff.display.handling, color: '#22c55e' },
    { label: t.statsBraking, value: eff.display.braking, color: '#ef4444' },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
      {/* Top header */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="hud-surface min-h-[44px] px-3.5 rounded-xl text-slate-100 hover:bg-white/12 transition flex items-center gap-2 text-sm font-semibold cursor-pointer"
          >
            <BackIcon className="w-4 h-4" />
            <span className="hidden sm:inline">{t.backToMenu}</span>
          </button>
          <div className="hud-surface px-3.5 py-2 rounded-xl flex flex-col leading-tight">
            <span className="text-white font-bold text-sm sm:text-base">
              {selectedSpec.name[language]}
            </span>
            <span className="text-[11px] text-amber-300 font-semibold">
              {t.classes[selectedSpec.vehicleClass]}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hud-surface min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 font-speed tabular-nums">
            <span className="text-amber-400 font-bold text-base">
              {profile.credits.toLocaleString()}
            </span>
            <span className="text-[11px] text-slate-300">{t.credits}</span>
          </div>
          <button
            type="button"
            onClick={onStartRace}
            className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition cursor-pointer shadow-lg shadow-amber-500/20"
          >
            <Play className="w-4 h-4 fill-current" />
            <span className="hidden sm:inline">{t.startRace}</span>
          </button>
        </div>
      </div>

      {/* Live performance card (compact top-edge under header on wide screens) */}
      <div className="hidden md:flex justify-end mt-2 pointer-events-none">
        <div className="hud-surface rounded-2xl p-3.5 w-[236px] flex flex-col gap-2">
          {statRows.map((s) => (
            <div key={s.label} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">{s.label}</span>
                <span className="font-speed text-white font-bold tabular-nums">{s.value}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-transform duration-200 ${originCls}`}
                  style={{
                    width: '100%',
                    transform: `scaleX(${s.value / 100})`,
                    backgroundColor: s.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Subtle orbit cue */}
      <div className="pointer-events-none flex-1 flex items-end justify-center pb-2">
        <span className="hud-surface text-[11px] text-slate-300 px-3 py-1 rounded-lg">
          {t.dragToRotate}
        </span>
      </div>

      {/* Bottom Dock */}
      <div className="pointer-events-auto hud-surface-strong rounded-2xl p-3 sm:p-4 max-h-[44vh] flex flex-col gap-3">
        {/* Tab selector */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'vehicles', label: t.vehiclesTab, Icon: Car },
                { id: 'upgrades', label: t.upgradesTab, Icon: Wrench },
                { id: 'customize', label: t.customizeTab, Icon: Palette },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/6 text-slate-200 hover:bg-white/12'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'vehicles' && (
            <div className="flex items-center gap-1 overflow-x-auto">
              {(['all', 'street', 'muscle', 'sport', 'supercar'] as const).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    classFilter === cls
                      ? 'bg-white/20 text-white'
                      : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {cls === 'all' ? 'ALL' : t.classes[cls]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tab body */}
        <div className="overflow-y-auto pr-1">
          {tab === 'vehicles' && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {filteredVehicles.map((car) => {
                const owned = profile.ownedCars.includes(car.id);
                const selected = profile.selectedCarId === car.id;
                const canAfford = profile.credits >= car.price;
                return (
                  <div
                    key={car.id}
                    className={`min-w-[178px] sm:min-w-[196px] rounded-xl p-3 border flex flex-col justify-between gap-2.5 transition ${
                      selected
                        ? 'bg-amber-500/14 border-amber-400/70'
                        : 'bg-white/5 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-white font-bold text-sm leading-tight">
                          {car.name[language]}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {t.classes[car.vehicleClass]}
                        </div>
                      </div>
                      <span
                        className="w-5 h-5 rounded-md border border-white/30 shrink-0"
                        style={{ backgroundColor: car.defaultColors.body }}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-slate-300 font-speed tabular-nums">
                      <span>SPD {car.displayStats.speed}</span>
                      <span>ACC {car.displayStats.accel}</span>
                      <span>HND {car.displayStats.handling}</span>
                      <span>BRK {car.displayStats.braking}</span>
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        onClick={() => onSelectCar(car.id)}
                        className={`min-h-[38px] w-full rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                          selected
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/12 text-white hover:bg-white/20'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                        <span>{selected ? t.selected : t.select}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyCar(car.id)}
                        className={`min-h-[38px] w-full rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition font-speed tabular-nums ${
                          canAfford
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!canAfford && <Lock className="w-3 h-3" />}
                        <span>
                          {t.buy} · {car.price.toLocaleString()} {t.credits}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {UPGRADE_KEYS.map((key) => {
                const lvl = upgrades[key] ?? 0;
                const isMax = lvl >= 3;
                const cost = isMax ? 0 : UPGRADE_COSTS[lvl];
                const canAfford = profile.credits >= cost;
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-1.5 flex-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white font-bold">{t.upgradeNames[key]}</span>
                        <span className="font-speed text-amber-400 font-bold tabular-nums">
                          {lvl}/3
                        </span>
                      </div>
                      <div className="flex gap-1">
                        {[0, 1, 2].map((seg) => (
                          <div
                            key={seg}
                            className={`h-2 flex-1 rounded-sm ${
                              seg < lvl ? 'bg-amber-400' : 'bg-white/12'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onUpgrade(selectedSpec.id, key)}
                      className={`min-h-[40px] min-w-[92px] px-2.5 rounded-lg text-[11px] font-bold font-speed tabular-nums transition ${
                        isMax
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? t.maxed : `${cost.toLocaleString()} ${t.credits}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'customize' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Paint */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] text-slate-300 font-semibold">{t.paint}</span>
                <div className="flex flex-wrap gap-2">
                  {PAINT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onCustomize(selectedSpec.id, { paint: hex })}
                      className={`w-8 h-8 rounded-lg border-2 transition cursor-pointer ${
                        custom.paint === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                </div>
              </div>

              {/* Rims */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] text-slate-300 font-semibold">{t.rims}</span>
                <div className="flex flex-wrap gap-1.5">
                  {RIM_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => onCustomize(selectedSpec.id, { rimStyle: style })}
                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        custom.rimStyle === style
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      {t.rimNames[style]}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5 mt-1">
                  {RIM_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onCustomize(selectedSpec.id, { rimColor: hex })}
                      className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                        custom.rimColor === hex ? 'border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                </div>
              </div>

              {/* Spoiler, Body Kit, Decal */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-300 font-semibold">{t.spoiler}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {SPOILER_STYLES.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => onCustomize(selectedSpec.id, { spoiler: sp })}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          custom.spoiler === sp
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/8 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {t.spoilerNames[sp]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-300 font-semibold">{t.bodyKit}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BODY_KIT_STYLES.map((kit) => (
                      <button
                        key={kit}
                        type="button"
                        onClick={() => onCustomize(selectedSpec.id, { bodyKit: kit })}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          custom.bodyKit === kit
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/8 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {t.kitNames[kit]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-300 font-semibold">{t.decal}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {DECAL_STYLES.map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        onClick={() => onCustomize(selectedSpec.id, { decal: dec })}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          custom.decal === dec
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/8 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {t.decalNames[dec]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
