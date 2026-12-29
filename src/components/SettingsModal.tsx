import React, { useState } from 'react';
import { X, Cpu, KeyRound, BookOpen, ShieldCheck } from 'lucide-react';
import { AppSettings, Language } from '../types/audit';
import { AVAILABLE_MODELS } from '../services/geminiEngine';
import { t } from '../i18n/translations';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  lang: Language;
}

export const SettingsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  settings,
  onSave,
  lang,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const tr = t(lang).settingsModal;

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-academic-navy px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-sky-300" />
            <h2 className="text-base font-bold">{tr.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-700">
              {tr.modelLabel}
            </label>
            <select
              value={draft.modelId}
              onChange={(e) => setDraft({ ...draft, modelId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-ink-900 focus:border-academic-cobalt focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {AVAILABLE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-700">
              {tr.customModelLabel}
            </label>
            <input
              type="text"
              value={draft.customModelId}
              onChange={(e) =>
                setDraft({ ...draft, customModelId: e.target.value })
              }
              placeholder={tr.customModelPlaceholder}
              dir="ltr"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-ink-900 focus:border-academic-cobalt focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-700">
              <KeyRound className="h-3.5 w-3.5 text-academic-teal" />
              {tr.apiKeyLabel}
            </label>
            <input
              type="password"
              value={draft.manualApiKey}
              onChange={(e) =>
                setDraft({ ...draft, manualApiKey: e.target.value })
              }
              placeholder="AIza..."
              dir="ltr"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-ink-900 focus:border-academic-cobalt focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <p className="mt-1 text-[11px] text-ink-500">{tr.apiKeyHint}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-700">
                <ShieldCheck className="h-3.5 w-3.5 text-academic-cobalt" />
                {tr.maxRefsLabel}
              </label>
              <input
                type="number"
                min={10}
                max={300}
                value={draft.maxRefsToVerify}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    maxRefsToVerify: Math.max(
                      10,
                      Math.min(300, Number(e.target.value) || 60)
                    ),
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-ink-900 focus:border-academic-cobalt focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-700">
                <BookOpen className="h-3.5 w-3.5 text-academic-amber" />
                {tr.journalHintLabel}
              </label>
              <input
                type="text"
                value={draft.targetJournalHint}
                onChange={(e) =>
                  setDraft({ ...draft, targetJournalHint: e.target.value })
                }
                placeholder={tr.journalHintPlaceholder}
                dir="ltr"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-ink-900 focus:border-academic-cobalt focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-ink-700 hover:bg-slate-50"
            >
              {tr.close}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-academic-navy px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-ink-800"
            >
              {tr.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
