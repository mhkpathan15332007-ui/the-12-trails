import React, { useState } from 'react';
import {
  X,
  MessageSquare,
  Zap,
  Lock,
  Radio,
  Sun,
  Compass,
  Crown,
  Car,
  BookOpen,
  Check,
  AlertCircle,
} from 'lucide-react';
import { Language, PuzzleKind, VehicleType } from '../types/game';
import { t } from '../i18n/translations';
import { soundEngine } from '../services/audio';

interface DialogueModalProps {
  lang: Language;
  npcName: string;
  npcRole: string;
  text: string;
  onContinue: () => void;
}

export const DialogueModal: React.FC<DialogueModalProps> = ({
  lang,
  npcName,
  npcRole,
  text,
  onContinue,
}) => (
  <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 pointer-events-auto">
    <div className="w-full max-w-xl bg-slate-900/95 border-2 border-amber-400/70 rounded-2xl p-5 shadow-2xl space-y-3 text-slate-100">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-amber-400">{npcName}</div>
            <div className="text-[11px] text-slate-400">{npcRole}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onContinue();
          }}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
        >
          {t(lang, 'dialogueContinueBtn')}
        </button>
      </div>
      <p className="text-sm text-slate-100 leading-relaxed">{text}</p>
    </div>
  </div>
);

interface BuildingInteriorModalProps {
  lang: Language;
  onExit: () => void;
}

export const BuildingInteriorModal: React.FC<BuildingInteriorModalProps> = ({
  lang,
  onExit,
}) => (
  <div className="fixed inset-0 bg-slate-950/88 z-50 flex items-center justify-center p-4">
    <div className="w-full max-w-lg bg-slate-900 border border-sky-500/50 rounded-2xl p-6 shadow-2xl space-y-5 text-slate-100">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400">
          <BookOpen className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-sky-300">
          {t(lang, 'buildingArchiveTitle')}
        </h2>
      </div>
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 leading-relaxed">
        {t(lang, 'buildingArchiveText')}
      </div>
      <button
        type="button"
        onClick={() => {
          soundEngine.playPurchase();
          onExit();
        }}
        className="w-full py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm cursor-pointer"
      >
        {t(lang, 'hudExitBuilding')}
      </button>
    </div>
  </div>
);

interface PuzzleModalProps {
  lang: Language;
  kind: PuzzleKind;
  expectedCode?: string;
  onSolved: () => void;
  onClose: () => void;
}

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  lang,
  kind,
  expectedCode = '472',
  onSolved,
  onClose,
}) => {
  // Circuit breakers
  const [breakers, setBreakers] = useState([true, false, true, false]);
  // Passcode
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState(false);
  // Frequency sliders (target 70-85 each)
  const [freqs, setFreqs] = useState([52, 91, 60]);
  // Symbols sequence: Sun -> Compass -> Crown
  const [seq, setSeq] = useState<string[]>([]);

  const handleSubmitCircuit = () => {
    if (breakers.every(Boolean)) {
      soundEngine.playPurchase();
      onSolved();
    }
  };

  const handleSubmitCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (codeInput.trim() === expectedCode) {
      soundEngine.playPurchase();
      onSolved();
    } else {
      soundEngine.playDamage();
      setCodeError(true);
    }
  };

  const handleSubmitFreq = () => {
    if (freqs.every((v) => v >= 70 && v <= 85)) {
      soundEngine.playPurchase();
      onSolved();
    } else {
      soundEngine.playDamage();
    }
  };

  const handlePickSymbol = (sym: string) => {
    soundEngine.playClick();
    const next = [...seq, sym];
    const expected = ['sun', 'compass', 'crown'];
    const idx = next.length - 1;
    if (next[idx] !== expected[idx]) {
      soundEngine.playDamage();
      setSeq([]);
      return;
    }
    setSeq(next);
    if (next.length === 3) {
      soundEngine.playPurchase();
      onSolved();
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/88 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-amber-500/45 rounded-2xl p-6 shadow-2xl space-y-5 text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {kind === 'circuit' && <Zap className="w-5 h-5 text-amber-400" />}
            {kind === 'passcode' && <Lock className="w-5 h-5 text-sky-400" />}
            {kind === 'frequency' && <Radio className="w-5 h-5 text-emerald-400" />}
            {kind === 'symbols' && <Crown className="w-5 h-5 text-amber-400" />}
            <h2 className="text-lg font-bold">
              {kind === 'circuit' && t(lang, 'puzzleCircuitTitle')}
              {kind === 'passcode' && t(lang, 'puzzlePasscodeTitle')}
              {kind === 'frequency' && t(lang, 'puzzleFrequencyTitle')}
              {kind === 'symbols' && t(lang, 'puzzleSymbolsTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {kind === 'circuit' && t(lang, 'puzzleCircuitDesc')}
          {kind === 'passcode' && t(lang, 'puzzlePasscodeDesc')}
          {kind === 'frequency' && t(lang, 'puzzleFrequencyDesc')}
          {kind === 'symbols' && t(lang, 'puzzleSymbolsDesc')}
        </p>

        {kind === 'circuit' && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2.5">
              {breakers.map((on, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    soundEngine.playSwitch();
                    setBreakers((prev) =>
                      prev.map((v, idx) => (idx === i ? !v : v))
                    );
                  }}
                  className={`py-4 rounded-xl border font-mono-tabular text-xs font-extrabold cursor-pointer transition-colors ${
                    on
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/50 text-rose-300'
                  }`}
                >
                  #{i + 1}
                  <div className="mt-1">{on ? 'ON' : 'OFF'}</div>
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!breakers.every(Boolean)}
              onClick={handleSubmitCircuit}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-45 cursor-pointer"
            >
              {t(lang, 'puzzleVerifyBtn')}
            </button>
          </div>
        )}

        {kind === 'passcode' && (
          <form onSubmit={handleSubmitCode} className="space-y-3">
            <input
              type="text"
              maxLength={3}
              value={codeInput}
              onChange={(e) => {
                setCodeError(false);
                setCodeInput(e.target.value);
              }}
              placeholder="000"
              className="w-full text-center text-2xl font-mono-tabular tracking-[0.5em] py-3 rounded-xl bg-slate-950 border border-slate-700 text-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {codeError && (
              <div className="flex items-center gap-1.5 text-xs text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {t(lang, 'puzzlePasscodeWrong')}
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              {t(lang, 'puzzleVerifyBtn')}
            </button>
          </form>
        )}

        {kind === 'frequency' && (
          <div className="space-y-4">
            {freqs.map((val, idx) => {
              const ok = val >= 70 && val <= 85;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono-tabular">
                    <span>Band {idx + 1}</span>
                    <span className={ok ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                      {val} Hz {ok ? '✓' : '(Target 70–85)'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={val}
                    onChange={(e) => {
                      const nv = Number(e.target.value);
                      setFreqs((prev) => prev.map((v, i) => (i === idx ? nv : v)));
                    }}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              );
            })}
            <button
              type="button"
              disabled={!freqs.every((v) => v >= 70 && v <= 85)}
              onClick={handleSubmitFreq}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm disabled:opacity-45 cursor-pointer"
            >
              {t(lang, 'puzzleVerifyBtn')}
            </button>
          </div>
        )}

        {kind === 'symbols' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'compass', label: 'Compass', icon: <Compass className="w-6 h-6" /> },
                { id: 'crown', label: 'Crown', icon: <Crown className="w-6 h-6" /> },
                { id: 'sun', label: 'Sun', icon: <Sun className="w-6 h-6" /> },
              ].map((item) => {
                const picked = seq.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={picked}
                    onClick={() => handlePickSymbol(item.id)}
                    className={`py-4 px-2 rounded-xl border flex flex-col items-center gap-2 text-xs font-bold cursor-pointer ${
                      picked
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-950 border-slate-700 hover:border-amber-400 text-slate-200'
                    }`}
                  >
                    {picked ? <Check className="w-6 h-6" /> : item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="text-center text-xs font-mono-tabular text-slate-400">
              {seq.length} / 3
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface GarageModalProps {
  lang: Language;
  onSummon: (type: VehicleType) => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  lang,
  onSummon,
  onClose,
}) => {
  const vehicles: Array<{ type: VehicleType; color: string; speedTag: string }> = [
    { type: 'sportbike', color: 'bg-rose-600 text-white', speedTag: 'Sport Bike · Agile' },
    { type: 'streetbike', color: 'bg-slate-700 text-amber-300', speedTag: 'Street Motorcycle' },
    { type: 'sedan', color: 'bg-blue-600', speedTag: 'Balanced' },
    { type: 'sports', color: 'bg-red-600', speedTag: 'Top Speed' },
    { type: 'suv', color: 'bg-emerald-600', speedTag: 'All-Terrain' },
    { type: 'taxi', color: 'bg-yellow-400 text-slate-950', speedTag: 'City Cab' },
    { type: 'van', color: 'bg-slate-200 text-slate-900', speedTag: 'Cargo' },
    { type: 'bus', color: 'bg-sky-600 text-white', speedTag: 'City Transit' },
  ];

  return (
    <div className="fixed inset-0 bg-slate-950/88 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-amber-500/40 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-amber-400 flex items-center gap-2">
              <Car className="w-5 h-5" />
              {t(lang, 'garageTitle')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t(lang, 'garageSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {vehicles.map((v) => (
            <div
              key={v.type}
              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800"
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${v.color}`}>
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {t(lang, `veh_${v.type}`)}
                  </div>
                  <div className="text-[11px] text-slate-400">{v.speedTag}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPurchase();
                  onSummon(v.type);
                }}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
              >
                {t(lang, 'summonBtn')}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
