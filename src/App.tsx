import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Database,
  Eye,
  GitBranch,
  Layers,
  Menu,
  Mic,
  Moon,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { CONSTITUENCIES } from './data/civicData';
import {
  CivicRecord,
  CleaningConfig,
  DEFAULT_CLEANING_CONFIG,
  generateCivicDataset,
  parseCsvToCivicRecords,
  trainStatisticalPipeline,
} from './engine/civicAnalyticsEngine';
import {
  EngineMode,
  generateLocalTacticalBriefing,
  TacticalBriefingResult,
} from './engine/localBriefingEngine';
import {
  DEFAULT_ML_HYPERPARAMS,
  LightGBMHyperparams,
} from './engine/mlModels';
import { DatasetStudioModule } from './components/DatasetStudioModule';
import { TrajectoryModule } from './components/TrajectoryModule';
import { CausalAllocatorModule } from './components/CausalAllocatorModule';
import { MandateGraphModule } from './components/MandateGraphModule';
import { SpeechNlpModule } from './components/SpeechNlpModule';
import { IntegrityModule } from './components/IntegrityModule';
import { VisionAuditModule } from './components/VisionAuditModule';

type ModuleKey =
  | 'dataset'
  | 'trajectory'
  | 'causal'
  | 'mandate'
  | 'speech'
  | 'integrity'
  | 'vision'
  | 'matrix';

const NAV_ITEMS: { key: ModuleKey; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dataset', label: '00. Data & Cleaning', shortLabel: 'Data & Cleaning', icon: Database },
  { key: 'trajectory', label: '01. Winning Hearts & Forecast', shortLabel: 'Hearts & Forecast', icon: Activity },
  { key: 'causal', label: '02. Service ROI & Budget', shortLabel: 'Service ROI', icon: SlidersHorizontal },
  { key: 'mandate', label: '03. Credit & Mandate Audit', shortLabel: 'Credit Audit', icon: GitBranch },
  { key: 'speech', label: '04. Voter Voice & Priorities', shortLabel: 'Voter Voice', icon: Mic },
  { key: 'integrity', label: '05. Bot & Attack Filter', shortLabel: 'Bot Filter', icon: ShieldAlert },
  { key: 'vision', label: '06. Project Proof (Vision)', shortLabel: 'Project Proof', icon: Eye },
  { key: 'matrix', label: '07. Tech Guide (Step-by-Step)', shortLabel: 'Tech Guide', icon: Layers },
];

const TECH_STEP_GUIDE: {
  paradigm: string;
  models: string;
  moduleKey: ModuleKey;
  dataRequired: string;
  steps: [string, string, string];
  whyEffective: string;
}[] = [
  {
    paradigm: 'Trainable LightGBM Predictive ML',
    models: 'Histogram Leaf-Wise LightGBM (Outcome, Propensity, L2 Regressor)',
    moduleKey: 'trajectory',
    dataRequired: 'IEBC Ward Register + 20,000+ cleaned voter records (80/20 Train/Validation split)',
    steps: [
      'Quantile-bins features and grows leaf-wise gradient boosted trees with L2 regularization.',
      'Trains Outcome and Propensity LightGBM classifiers to validate ROC-AUC, LogLoss, and feature gain.',
      'Feeds LightGBM L2 Regressor outputs into the 90-day ward vote forecast.',
    ],
    whyEffective: 'Replaces guesswork and raw poll bias with real trainable ML models validated on holdout data.',
  },
  {
    paradigm: 'Causal AI / Econometrics (DML)',
    models: 'Double/Debiased Machine Learning (LightGBM Residuals + GRF)',
    moduleKey: 'causal',
    dataRequired: 'County/NG-CDF project delivery dates, KES budgets & LightGBM holdout residuals',
    steps: [
      'Trains a baseline outcome model m0(X) and a treatment propensity model e(X) using LightGBM.',
      'Computes orthogonalized DML residuals (Y - m0(X)) vs (T - e(X)) to strip wealth and ward bias.',
      'Ranks services by net votes won per KES 10M and optimizes your discretionary budget split.',
    ],
    whyEffective: 'Proves true causal vote lift per shilling spent so you prioritize projects that actually win hearts.',
  },
  {
    paradigm: 'Trainable NLP & Mandate Graph',
    models: 'Trainable Multinomial TF-IDF Classifier · Neo4j + RotatE',
    moduleKey: 'mandate',
    dataRequired: 'Cleaned citizen messages, Kenya Constitution Fourth Schedule & NG-CDF Act labels',
    steps: [
      'Scrubs phone numbers and learns n-gram log-odds weights across 3,000+ labeled civic texts.',
      'Classifies each message into NG-CDF, County Executive, or National Roads mandate.',
      'Flags credit-hijacking and misdirected blame with learned token evidence.',
    ],
    whyEffective: 'Protects your hard-earned approval when opponents claim credit for your projects or blame you for theirs.',
  },
  {
    paradigm: 'Multimodal Speech AI',
    models: 'Paza Whisper-v3-Turbo · WavLM Prosody',
    moduleKey: 'speech',
    dataRequired: 'Local FM radio call-in clips & voice notes (Swahili, Sheng, Dholuo, Kikuyu, Maa)',
    steps: [
      'Transcribes code-switched local radio speech and voice notes into clean English.',
      'Measures vocal pitch jumps to flag sarcastic praise disguised as compliments.',
      'Flips false positive scores into accurate dissatisfaction alerts by ward.',
    ],
    whyEffective: 'Catches mocking anger over empty clinics or muddy roads early, before it snowballs on election day.',
  },
  {
    paradigm: 'Discriminative Deep NLP',
    models: 'AfroXLMR-Large · SSEGCN · Span-ASTE · Conformal',
    moduleKey: 'speech',
    dataRequired: 'Cleaned citizen texts tagged with voter group (Traders, Parents, Youth)',
    steps: [
      'Pairs each voter complaint or praise directly to the exact service (e.g., drug shelves, stall roofs).',
      'Separates positive feedback from market traders from negative anger from clinic parents.',
      'Applies 95% confidence bounds so uncertain ward splits are clearly marked.',
    ],
    whyEffective: 'Stops one single average from hiding the specific voter group you are quietly losing.',
  },
  {
    paradigm: 'Graph Neural Networks',
    models: 'HTGNN (RGAT) · LaBSE · MinHash LSH',
    moduleKey: 'integrity',
    dataRequired: 'Timestamped WhatsApp/social messages with account hashes & text',
    steps: [
      'Fingerprints messages to spot identical copy-paste scripts pasted within minutes.',
      'Matches translated clone scripts across English, Swahili, and local languages.',
      'Quarantines synchronized overnight bot rings out of your campaign metrics.',
    ],
    whyEffective: 'Keeps your strategy focused on real voters rather than chasing paid rival troll campaigns.',
  },
  {
    paradigm: 'Computer Vision & VLM',
    models: 'Siamese SegFormer · Gemini Vision / Qwen2.5-VL',
    moduleKey: 'vision',
    dataRequired: 'Before/after satellite tiles, GPS project boundaries & coordinator site photos',
    steps: [
      'Aligns before-and-after satellite scans over road corridors and market sheds.',
      'Measures built tarmac square meters and solar roofing against contractor claims.',
      'Audits field photos of dispensary drug shelves to verify real medicine supply.',
    ],
    whyEffective: 'Ensures you never campaign on an empty clinic or unfinished road that damages voter trust.',
  },
  {
    paradigm: 'Dual-Mode Executive Synthesis',
    models: 'Trained LightGBM Synthesis · Gemini 4 Hydrogen LLM',
    moduleKey: 'trajectory',
    dataRequired: 'Trained LightGBM outputs, DML sector lifts, ward deficits & mandate flags',
    steps: [
      'Note: LLMs never compute mathematical predictions — LightGBM and DML do all scoring and forecasting.',
      'In Trained LightGBM mode, synthesizes actionable orders directly from fitted tree gains and residuals.',
      'In Gemini Cloud mode, formats those exact LightGBM outputs into an executive cabinet memo.',
    ],
    whyEffective: 'Combines rigorous, auditable LightGBM predictions with clear executive campaign orders.',
  },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('trajectory');
  const [constituencyId, setConstituencyId] = useState<string>(CONSTITUENCIES[0].id);
  const [datasetCount, setDatasetCount] = useState<number>(24000);
  const [seedOffset, setSeedOffset] = useState<number>(1);
  const [customRecords, setCustomRecords] = useState<CivicRecord[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [epsilonLdp, setEpsilonLdp] = useState<number>(1.2);
  const [trollNeutralized, setTrollNeutralized] = useState<boolean>(true);
  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>(DEFAULT_CLEANING_CONFIG);
  const [mlHyperparams, setMlHyperparams] = useState<LightGBMHyperparams>(DEFAULT_ML_HYPERPARAMS);
  const [engineMode, setEngineMode] = useState<EngineMode>('local');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [avatarErr, setAvatarErr] = useState<boolean>(false);

  const [cloudBriefing, setCloudBriefing] = useState<TacticalBriefingResult | null>(null);
  const [briefingLoading, setBriefingLoading] = useState<boolean>(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const constituency = CONSTITUENCIES.find((c) => c.id === constituencyId) ?? CONSTITUENCIES[0];

  // Live 24,000+ record ingestion & LightGBM/DML ML training pipeline
  const records = useMemo(() => {
    if (customRecords) return customRecords;
    return generateCivicDataset(constituency, datasetCount, seedOffset);
  }, [constituency, datasetCount, seedOffset, customRecords]);

  const trainedSummary = useMemo(
    () =>
      trainStatisticalPipeline(
        records,
        constituency,
        epsilonLdp,
        trollNeutralized,
        cleaningConfig,
        mlHyperparams
      ),
    [records, constituency, epsilonLdp, trollNeutralized, cleaningConfig, mlHyperparams]
  );

  // Instant Local Statistical Briefing computed directly from the active 24,000+ trained summary
  const localBriefing = useMemo(
    () => generateLocalTacticalBriefing(constituency, trainedSummary, epsilonLdp, trollNeutralized),
    [constituency, trainedSummary, epsilonLdp, trollNeutralized]
  );

  const activeBriefing = engineMode === 'local' ? localBriefing : cloudBriefing;

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    setCloudBriefing(null);
    setBriefingError(null);
    setCustomRecords(null);
    setUploadedFileName(null);
  }, [constituencyId]);

  const handleGenerateRecords = (count: number) => {
    setCustomRecords(null);
    setUploadedFileName(null);
    setDatasetCount(count);
    setSeedOffset((s) => s + 1);
  };

  const handleUploadCsv = (csvText: string, fileName: string) => {
    const parsed = parseCsvToCivicRecords(csvText, constituency);
    if (parsed.length > 0) {
      setCustomRecords(parsed);
      setUploadedFileName(fileName);
    }
  };

  const handleGenerateBriefing = async (overrideMode?: EngineMode) => {
    const modeToUse = overrideMode ?? engineMode;
    if (overrideMode && overrideMode !== engineMode) {
      setEngineMode(overrideMode);
    }
    setActiveModule('trajectory');
    setBriefingError(null);

    if (modeToUse === 'local') {
      // Local mode recomputes instantaneously via deterministic statistical synthesis
      return;
    }

    setBriefingLoading(true);
    const t0 = performance.now();
    try {
      const snapshot = {
        constituency: constituency.name,
        county: constituency.county,
        trainedRecordsCount: trainedSummary.totalRecords,
        organicRecordsCount: trainedSummary.organicRecords,
        quarantinedBotRecords: trainedSummary.quarantinedBotRecords,
        sarcasmFlipsDetected: trainedSummary.sarcasmFlipsDetected,
        mandateMismatchesDetected: trainedSummary.mandateMismatchesDetected,
        rawApprovalPct: trainedSummary.overallRawApprovalPct,
        mrpApprovalPct: trainedSummary.overallMrpApprovalPct,
        trollAdjustedApprovalPct: trainedSummary.overallTrollAdjustedPct,
        forecast90dPct: trainedSummary.forecast90dPct,
        deepMrpR2: trainedSummary.deepMrpR2,
        wards: trainedSummary.wardStats,
        topCausalSectors: trainedSummary.sectorStats.map((s) => ({
          sector: s.sectorName,
          mandateOwner: s.mandateOwner,
          voterPriorityRank: s.voterPriorityRank,
          voterPrioritySharePct: s.voterPrioritySharePct,
          heartShareGainPts: s.heartShareGainPts,
          cateLiftPts: s.cateLiftPts,
          votesPer10MKes: s.votesPer10MKes,
          pValue: s.pValue,
        })),
        concreteRecommendations: trainedSummary.concreteRecommendations,
      };

      const res = await fetch('/api/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          constituency: `${constituency.name} (${constituency.county})`,
          epsilonLdp,
          trollNeutralized,
          metricsSnapshot: snapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate tactical briefing.');
      }
      setCloudBriefing({
        ...data,
        engineUsed: 'cloud',
        latencyMs: Math.round(performance.now() - t0),
      });
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Unable to reach Gemini briefing service.');
    } finally {
      setBriefingLoading(false);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.key === activeModule) ?? NAV_ITEMS[1];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-20">
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            ImaraTrack CivicPulse
          </span>
        </div>

        <button
          type="button"
          onClick={() => setActiveModule('dataset')}
          className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Active Trained Corpus
          </p>
          <p className="mt-0.5 text-xs font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
            {trainedSummary.totalRecords.toLocaleString()} rows · {trainedSummary.processingTimeMs} ms
          </p>
        </button>

        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-1.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Synthesis Mode
          </p>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setEngineMode('local')}
              className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                engineMode === 'local'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              LightGBM ML
            </button>
            <button
              type="button"
              onClick={() => setEngineMode('cloud')}
              className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                engineMode === 'cloud'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Gemini Cloud
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeModule;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
          {!avatarErr ? (
            <img
              src="/src/assets/images/analyst_avatar_1796216338779.jpg"
              alt="Lead Civic Analyst"
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-9 h-9 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-md bg-blue-800 text-white flex items-center justify-center text-xs font-semibold shrink-0">
              WN
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              Wanjiku Njoroge
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Chief Civic Econometrician
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                ImaraTrack CivicPulse
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.key === activeModule;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md text-left ${
                      isActive
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, constituency selector + theme + 1 primary CTA on right */}
        <header className="sticky top-0 z-10 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav className="flex items-center gap-2 text-xs sm:text-sm min-w-0" aria-label="Breadcrumb">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {constituency.county}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                {constituency.name}
              </span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNav.shortLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Select Constituency"
              value={constituencyId}
              onChange={(e) => setConstituencyId(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {CONSTITUENCIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleGenerateBriefing()}
              disabled={briefingLoading}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {briefingLoading
                ? 'Synthesizing...'
                : engineMode === 'local'
                ? 'LightGBM Briefing'
                : 'Gemini Briefing'}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
          {activeModule === 'dataset' && (
            <DatasetStudioModule
              constituency={constituency}
              records={records}
              trainedSummary={trainedSummary}
              cleaningConfig={cleaningConfig}
              onChangeCleaningConfig={setCleaningConfig}
              onGenerateRecords={handleGenerateRecords}
              onUploadCsv={handleUploadCsv}
              uploadedFileName={uploadedFileName}
            />
          )}

          {activeModule === 'trajectory' && (
            <TrajectoryModule
              constituency={constituency}
              trainedSummary={trainedSummary}
              epsilonLdp={epsilonLdp}
              onChangeEpsilon={setEpsilonLdp}
              trollNeutralized={trollNeutralized}
              onToggleTroll={() => setTrollNeutralized((t) => !t)}
              mlHyperparams={mlHyperparams}
              onChangeMlHyperparams={setMlHyperparams}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
              briefing={activeBriefing}
              briefingLoading={briefingLoading}
              briefingError={briefingError}
              onGenerateBriefing={handleGenerateBriefing}
            />
          )}

          {activeModule === 'causal' && (
            <CausalAllocatorModule constituency={constituency} trainedSummary={trainedSummary} />
          )}

          {activeModule === 'mandate' && (
            <MandateGraphModule
              constituency={constituency}
              trainedSummary={trainedSummary}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
            />
          )}

          {activeModule === 'speech' && (
            <SpeechNlpModule constituency={constituency} trainedSummary={trainedSummary} />
          )}

          {activeModule === 'integrity' && (
            <IntegrityModule
              constituency={constituency}
              trainedSummary={trainedSummary}
              trollNeutralized={trollNeutralized}
              onToggleTroll={() => setTrollNeutralized((t) => !t)}
            />
          )}

          {activeModule === 'vision' && (
            <VisionAuditModule
              constituency={constituency}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
            />
          )}

          {activeModule === 'matrix' && (
            <div className="space-y-6">
              <div className="rounded-xl bg-slate-900 text-slate-100 border border-slate-800 p-6 sm:p-7 shadow-sm">
                <p className="text-xs font-mono text-blue-300">
                  07. Step-by-Step Technology & Effectiveness Guide
                </p>
                <h1 className="mt-1.5 text-xl sm:text-2xl font-display font-bold tracking-tight text-white">
                  How Each Model Works Step-by-Step and How It Wins Votes
                </h1>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-3xl">
                  Every model in ImaraTrack CivicPulse solves one real campaign problem—from cleaning noisy 20,000+ record feeds to proving which services earn voter loyalty per shilling spent. Click any tool below to test it live.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {TECH_STEP_GUIDE.map((item) => (
                  <div
                    key={item.paradigm}
                    className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            {item.paradigm}
                          </h2>
                          <p className="mt-0.5 text-xs font-mono text-blue-700 dark:text-blue-400">
                            {item.models}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveModule(item.moduleKey)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
                        >
                          Open Live Tool
                        </button>
                      </div>

                      <div className="text-xs">
                        <p className="font-semibold text-slate-700 dark:text-slate-300">
                          Exact Input Data Used
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {item.dataRequired}
                        </p>
                      </div>

                      <div className="space-y-2 text-xs">
                        <p className="font-semibold text-slate-700 dark:text-slate-300">
                          How It Works Step-by-Step
                        </p>
                        <ol className="space-y-1.5 text-slate-600 dark:text-slate-300">
                          {item.steps.map((stepText, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                                0{idx + 1}.
                              </span>
                              <span>{stepText}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Why It Is Effective:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">{item.whyEffective}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
