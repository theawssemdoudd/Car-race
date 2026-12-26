import { Globe, Monitor, Settings2, Volume2, X } from 'lucide-react';
import type { Translations } from '../game/i18n';
import type { Difficulty, GameSettings, GraphicsQuality, Language } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  t: Translations;
  onChange: (next: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, t, onChange, onClose }: SettingsModalProps) {
  const handleTiltToggle = async () => {
    const nextVal = !settings.tiltSteering;
    if (
      nextVal &&
      typeof window !== 'undefined' &&
      typeof (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } })
        .DeviceOrientationEvent?.requestPermission === 'function'
    ) {
      try {
        const res = await (
          window as unknown as { DeviceOrientationEvent: { requestPermission: () => Promise<string> } }
        ).DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') return;
      } catch {
        return;
      }
    }
    onChange({ tiltSteering: nextVal });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60">
      <div className="hud-surface-strong rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden border border-white/15">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Settings2 className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">{t.settings}</h2>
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

        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {/* Language */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-amber-400" />
              {t.languageLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'ar', label: 'العربية' },
                  { id: 'en', label: 'English' },
                  { id: 'fr', label: 'Français' },
                ] as Array<{ id: Language; label: string }>
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onChange({ language: lang.id })}
                  className={`min-h-[42px] rounded-xl text-sm font-bold transition cursor-pointer ${
                    settings.language === lang.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics & Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Monitor className="w-4 h-4 text-cyan-400" />
                {t.graphicsLabel}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChange({ graphicsQuality: q })}
                    className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {t.graphics[q]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-300">{t.difficultyLabel}</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onChange({ difficulty: d })}
                    className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                      settings.difficulty === d
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {t.difficulties[d]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Audio sliders */}
          <div className="flex flex-col gap-3 rounded-xl bg-white/5 p-3.5 border border-white/10">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-amber-400" />
              Audio
            </span>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <div className="flex justify-between">
                <span>{t.engineVol}</span>
                <span className="font-speed tabular-nums">
                  {Math.round(settings.engineVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.engineVolume}
                onChange={(e) => onChange({ engineVolume: parseFloat(e.target.value) })}
                className="accent-amber-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <div className="flex justify-between">
                <span>{t.sfxVol}</span>
                <span className="font-speed tabular-nums">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onChange({ sfxVolume: parseFloat(e.target.value) })}
                className="accent-amber-500"
              />
            </label>
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <div className="flex justify-between">
                <span>{t.touchSens}</span>
                <span className="font-speed tabular-nums">
                  {settings.touchSensitivity.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.1}
                value={settings.touchSensitivity}
                onChange={(e) => onChange({ touchSensitivity: parseFloat(e.target.value) })}
                className="accent-cyan-400"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChange({ cameraShake: !settings.cameraShake })}
                className="min-h-[44px] rounded-xl bg-white/8 hover:bg-white/14 px-3 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>{t.cameraShake}</span>
                <span className={settings.cameraShake ? 'text-emerald-400' : 'text-slate-500'}>
                  {settings.cameraShake ? t.on : t.off}
                </span>
              </button>
              <button
                type="button"
                onClick={handleTiltToggle}
                className="min-h-[44px] rounded-xl bg-white/8 hover:bg-white/14 px-3 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>{t.tiltSteering}</span>
                <span className={settings.tiltSteering ? 'text-emerald-400' : 'text-slate-500'}>
                  {settings.tiltSteering ? t.on : t.off}
                </span>
              </button>
            </div>
          </div>

          {/* Controls hint & Credits */}
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs text-slate-300 flex flex-col gap-1.5">
            <div className="text-amber-300 font-semibold">{t.controlsHint}</div>
            <div className="text-slate-400 pt-1 border-t border-white/8">
              <strong className="text-slate-200">{t.creditsTitle}: </strong>
              {t.creditsBody}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
