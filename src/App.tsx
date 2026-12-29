import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  CircleDashed,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Loader2,
  Play,
  PlayCircle,
  Settings,
  AlertCircle,
} from 'lucide-react';
import {
  AppSettings,
  AuditResults,
  DeterministicPreCheck,
  Language,
  ParsedManuscript,
  StageKey,
  StageStatus,
  VerifiedReference,
} from './types/audit';
import { t } from './i18n/translations';
import { parseManuscriptFile } from './services/documentParser';
import { runDeterministicPreCheck } from './services/deterministicAudit';
import { verifyReferencesBatch } from './services/referenceVerifier';
import {
  resolveModelId,
  runAuditStage,
  StageResultMap,
} from './services/geminiEngine';
import {
  exportAllBundleZip,
  exportStageExcel,
  exportStageWord,
} from './services/officeExporter';
import { UploadPanel } from './components/UploadPanel';
import { SettingsModal } from './components/SettingsModal';
import {
  Stage1View,
  Stage2View,
  Stage3View,
  Stage4View,
  Stage5View,
} from './components/StageViews';

const STAGE_KEYS: StageKey[] = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5'];

const DEFAULT_SETTINGS: AppSettings = {
  modelId: 'gemini-2.5-pro',
  customModelId: '',
  manualApiKey: '',
  maxRefsToVerify: 60,
  targetJournalHint: '',
};

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('thermoreview_q1_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [manuscript, setManuscript] = useState<ParsedManuscript | null>(null);
  const [parsing, setParsing] = useState(false);
  const [precheck, setPrecheck] = useState<DeterministicPreCheck | null>(null);

  const [verifiedRefs, setVerifiedRefs] = useState<VerifiedReference[]>([]);
  const [verifyingRefs, setVerifyingRefs] = useState(false);
  const [verifyProgress, setVerifyProgress] = useState({ done: 0, total: 0 });

  const [activeStage, setActiveStage] = useState<StageKey>('stage1');
  const [results, setResults] = useState<AuditResults>({});
  const [stageStatus, setStageStatus] = useState<Record<StageKey, StageStatus>>({
    stage1: 'idle',
    stage2: 'idle',
    stage3: 'idle',
    stage4: 'idle',
    stage5: 'idle',
  });
  const [stageErrors, setStageErrors] = useState<Partial<Record<StageKey, string>>>({});
  const [runningAll, setRunningAll] = useState(false);

  const tr = t(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    try {
      localStorage.setItem('thermoreview_q1_settings', JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  const handleFileSelected = async (file: File) => {
    setParsing(true);
    setResults({});
    setVerifiedRefs([]);
    setStageErrors({});
    setStageStatus({
      stage1: 'idle',
      stage2: 'idle',
      stage3: 'idle',
      stage4: 'idle',
      stage5: 'idle',
    });
    try {
      const parsed = await parseManuscriptFile(file);
      setManuscript(parsed);
      const localAudit = runDeterministicPreCheck(parsed);
      setPrecheck(localAudit);
    } catch (err) {
      alert(
        lang === 'ar'
          ? `فشل قراءة الملف: ${(err as Error).message}`
          : `Failed to parse file: ${(err as Error).message}`
      );
    } finally {
      setParsing(false);
    }
  };

  const handleRunVerifyRefs = async () => {
    if (!manuscript || manuscript.referencesRaw.length === 0) return;
    setVerifyingRefs(true);
    setVerifyProgress({
      done: 0,
      total: Math.min(manuscript.referencesRaw.length, settings.maxRefsToVerify),
    });
    try {
      const res = await verifyReferencesBatch(
        manuscript.referencesRaw,
        settings.maxRefsToVerify,
        (done, total) => setVerifyProgress({ done, total })
      );
      setVerifiedRefs(res);
    } finally {
      setVerifyingRefs(false);
    }
  };

  const executeSingleStage = async (
    stage: StageKey,
    currentResultsSnapshot: AuditResults
  ): Promise<AuditResults> => {
    if (!manuscript) return currentResultsSnapshot;
    setActiveStage(stage);
    setStageStatus((prev) => ({ ...prev, [stage]: 'running' }));
    setStageErrors((prev) => ({ ...prev, [stage]: undefined }));

    try {
      const data = await runAuditStage<StageResultMap[typeof stage]>(
        stage,
        manuscript,
        settings,
        precheck,
        verifiedRefs,
        currentResultsSnapshot
      );
      const updated = { ...currentResultsSnapshot, [stage]: data };
      setResults(updated);
      setStageStatus((prev) => ({ ...prev, [stage]: 'completed' }));
      return updated;
    } catch (err) {
      const msg = (err as Error).message;
      const friendly =
        msg === 'MISSING_API_KEY' ? tr.apiKeyMissing : msg;
      setStageStatus((prev) => ({ ...prev, [stage]: 'error' }));
      setStageErrors((prev) => ({ ...prev, [stage]: friendly }));
      if (msg === 'MISSING_API_KEY') setSettingsOpen(true);
      throw err;
    }
  };

  const handleRunAllSequential = async () => {
    if (!manuscript) return;
    setRunningAll(true);
    let snapshot: AuditResults = { ...results };
    try {
      for (const sk of STAGE_KEYS) {
        snapshot = await executeSingleStage(sk, snapshot);
      }
    } catch {
      // Stop pipeline cleanly on error
    } finally {
      setRunningAll(false);
    }
  };

  const completedCount = STAGE_KEYS.filter((k) => Boolean(results[k])).length;

  return (
    <div className="min-h-screen bg-academic-paper flex flex-col">
      {/* Top Editorial Q1 Masthead */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-academic-navy text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/15">
              <BookMarked className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-bold tracking-tight leading-none">
                {tr.appName}
              </h1>
              <p className="mt-1 text-[11px] text-slate-300">{tr.appSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-mono text-sky-200 border border-white/10">
              <Cpu className="h-3.5 w-3.5" />
              {resolveModelId(settings)}
            </span>

            {completedCount > 0 && manuscript && (
              <button
                onClick={() =>
                  exportAllBundleZip(results, verifiedRefs, manuscript.fileName)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition shadow-sm"
              >
                <Download className="h-3.5 w-3.5" />
                {tr.downloadAllZip} ({completedCount * 2})
              </button>
            )}

            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition"
            >
              <Settings className="h-3.5 w-3.5" />
              {tr.settings}
            </button>

            <button
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition"
            >
              <Globe className="h-3.5 w-3.5" />
              {tr.switchLang}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        <UploadPanel
          lang={lang}
          manuscript={manuscript}
          parsing={parsing}
          precheck={precheck}
          verifiedRefs={verifiedRefs}
          verifyingRefs={verifyingRefs}
          verifyProgress={verifyProgress}
          onFileSelected={handleFileSelected}
          onRunVerifyRefs={handleRunVerifyRefs}
        />

        {/* 5-Stage Pipeline Split View */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sidebar Stepper */}
          <aside className="lg:col-span-3 space-y-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink-500 mb-3">
                {tr.pipelineTitle}
              </h2>

              <button
                onClick={handleRunAllSequential}
                disabled={!manuscript || runningAll}
                className="mb-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-academic-cobalt px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {runningAll ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlayCircle className="h-4 w-4" />
                )}
                {runningAll ? tr.runningPipeline : tr.runAllStages}
              </button>

              <nav className="space-y-1.5">
                {STAGE_KEYS.map((sk) => {
                  const status = stageStatus[sk];
                  const isActive = activeStage === sk;
                  return (
                    <button
                      key={sk}
                      onClick={() => setActiveStage(sk)}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-start text-xs font-semibold transition ${
                        isActive
                          ? 'bg-academic-navy text-white shadow-sm'
                          : 'bg-slate-50 text-ink-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{tr.stages[sk].short}</span>
                      {status === 'running' && (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-400" />
                      )}
                      {status === 'completed' && (
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-emerald-300' : 'text-emerald-600'
                          }`}
                        />
                      )}
                      {status === 'error' && (
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      {status === 'idle' && (
                        <CircleDashed
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-slate-400' : 'text-slate-300'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              <p className="mt-4 rounded-lg bg-blue-50/70 p-2.5 text-[11px] text-academic-navy border border-blue-100">
                {tr.cumulativeNotice}
              </p>
            </div>
          </aside>

          {/* Active Stage Content Area */}
          <section className="lg:col-span-9 space-y-4">
            {/* Stage Action Header */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-academic-navy">
                  {tr.stages[activeStage].title}
                </h2>
                <p className="mt-1 text-xs text-ink-600">
                  {tr.stages[activeStage].desc}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {results[activeStage] && manuscript && (
                  <>
                    <button
                      onClick={() =>
                        exportStageWord(activeStage, results, manuscript.fileName)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-academic-cobalt hover:bg-blue-100 transition"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {tr.exportWord}
                    </button>
                    <button
                      onClick={() =>
                        exportStageExcel(activeStage, results, verifiedRefs)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      {tr.exportExcel}
                    </button>
                  </>
                )}

                <button
                  onClick={() => executeSingleStage(activeStage, results)}
                  disabled={!manuscript || stageStatus[activeStage] === 'running' || runningAll}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-academic-navy px-4 py-2 text-xs font-bold text-white hover:bg-ink-800 disabled:opacity-50 transition"
                >
                  {stageStatus[activeStage] === 'running' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  {results[activeStage] ? tr.reRunStage : tr.runStage}
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {stageErrors[activeStage] && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Error</div>
                  <div className="mt-0.5">{stageErrors[activeStage]}</div>
                </div>
              </div>
            )}

            {/* Stage Body */}
            {!manuscript ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-ink-500">
                {tr.stageRequiredFile}
              </div>
            ) : stageStatus[activeStage] === 'running' ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-academic-cobalt" />
                <p className="mt-3 text-sm font-semibold text-academic-navy">
                  {tr.runningPipeline}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {resolveModelId(settings)} — {tr.stages[activeStage].short}
                </p>
              </div>
            ) : results[activeStage] ? (
              <>
                {activeStage === 'stage1' && results.stage1 && (
                  <Stage1View data={results.stage1} lang={lang} />
                )}
                {activeStage === 'stage2' && results.stage2 && (
                  <Stage2View data={results.stage2} />
                )}
                {activeStage === 'stage3' && results.stage3 && (
                  <Stage3View data={results.stage3} />
                )}
                {activeStage === 'stage4' && results.stage4 && (
                  <Stage4View data={results.stage4} />
                )}
                {activeStage === 'stage5' && results.stage5 && (
                  <Stage5View data={results.stage5} />
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-medium text-ink-700">
                  {tr.stages[activeStage].desc}
                </p>
                <button
                  onClick={() => executeSingleStage(activeStage, results)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-academic-navy px-5 py-2.5 text-xs font-bold text-white hover:bg-ink-800 transition"
                >
                  <Play className="h-3.5 w-3.5" />
                  {tr.runStage}
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
        lang={lang}
      />
    </div>
  );
}
