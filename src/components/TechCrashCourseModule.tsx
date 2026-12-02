import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  HelpCircle,
  Layers,
  Presentation,
  SlidersHorizontal,
} from 'lucide-react';
import { ConstituencyProfile } from '../data/civicData';
import { TrainedPipelineSummary } from '../engine/civicAnalyticsEngine';
import {
  CRASH_COURSE_CHAPTERS,
  CrashCourseChapter,
  InteractiveLabKey,
} from '../data/crashCourseContent';

type NavModuleKey =
  | 'live'
  | 'collection'
  | 'dataset'
  | 'trajectory'
  | 'causal'
  | 'mandate'
  | 'speech'
  | 'integrity'
  | 'vision'
  | 'matrix';

interface TechCrashCourseModuleProps {
  constituency: ConstituencyProfile;
  trainedSummary: TrainedPipelineSummary;
  epsilonLdp: number;
  onNavigateModule: (key: NavModuleKey) => void;
}

const ARCHITECTURE_LAYERS: {
  id: string;
  chapterIdx: number;
  step: string;
  name: string;
  tech: string;
  detail: string;
}[] = [
  {
    id: 'layer-collect',
    chapterIdx: 1,
    step: 'Layer 01',
    name: 'Collection & Hygiene',
    tech: 'Kobo · WhatsApp TXT · ε-LDP',
    detail: 'Parses raw feeds, joins delivery ledger, scrubs phone leaks, perturbs sensitive votes.',
  },
  {
    id: 'layer-lgbm',
    chapterIdx: 2,
    step: 'Layer 02',
    name: 'LightGBM Predictive Core',
    tech: '16-Bin Histogram Trees',
    detail: 'Trains Outcome, Propensity & L2 Trajectory trees in browser on 80/20 holdout splits.',
  },
  {
    id: 'layer-dml',
    chapterIdx: 3,
    step: 'Layer 03',
    name: 'DML Causal Allocator',
    tech: 'Orthogonal Residuals + ROI',
    detail: 'Strips wealth/baseline bias to rank Votes Won per KES 10M across wards.',
  },
  {
    id: 'layer-nlp',
    chapterIdx: 5,
    step: 'Layer 04',
    name: 'NLP, LSH Bots & Vision',
    tech: 'N-Gram NB · LSH · Vision',
    detail: 'Flips sarcasm, audits Fourth Schedule mandates, isolates bots, checks physical sites.',
  },
  {
    id: 'layer-cloud',
    chapterIdx: 7,
    step: 'Layer 05',
    name: 'Live DB & Briefings',
    tech: 'Firestore Sync + Gemini 4',
    detail: 'Persists daily snapshots & live observations under 8-pillar Zero-Trust rules.',
  },
];

export const TechCrashCourseModule: React.FC<TechCrashCourseModuleProps> = ({
  constituency,
  trainedSummary,
  epsilonLdp,
  onNavigateModule,
}) => {
  const [viewMode, setViewMode] = useState<'presentation' | 'monograph'>('presentation');
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Interactive Lab 2: ε-LDP privacy simulator state
  const [simEpsilon, setSimEpsilon] = useState<number>(epsilonLdp || 1.2);
  const [simSampleN, setSimSampleN] = useState<number>(24000);

  // Interactive Lab 4: DML Confounding Bias vs True Lift simulator state
  const [simTrueLift, setSimTrueLift] = useState<number>(6.2);
  const [simConfoundBias, setSimConfoundBias] = useState<number>(8.4);

  // Interactive Lab 5: MRP Demographic Skew simulator state
  const [simYouthChatShare, setSimYouthChatShare] = useState<number>(58);

  // Interactive Lab 6: Live Multinomial NLP + Sarcasm Tester state
  const [nlpSampleText, setNlpSampleText] = useState<string>(
    'Asante sana Governor for the invisible antibiotics at our ward dispensary clinic shelves!'
  );

  const totalWordCount = useMemo(() => {
    let words = 0;
    for (const ch of CRASH_COURSE_CHAPTERS) {
      const joined = [
        ch.title,
        ch.subtitle,
        ch.executiveHook,
        ...ch.sections.flatMap((s) => [
          s.heading,
          ...s.paragraphs,
          s.formulaOrSpec?.plainEnglish ?? '',
          s.keyTakeaway ?? '',
        ]),
        ...ch.checklist,
        ch.quiz.question,
        ...ch.quiz.options,
        ch.quiz.explanation,
      ].join(' ');
      words += joined.trim().split(/\s+/).length;
    }
    return words;
  }, []);

  const masteredCount = useMemo(
    () =>
      CRASH_COURSE_CHAPTERS.filter((ch) => quizAnswers[ch.id] === ch.quiz.correctIndex).length,
    [quizAnswers]
  );

  // Real live Multinomial Naive Bayes inference using trained bundle
  const liveNlpOutput = useMemo(
    () => trainedSummary.mlBundle.classifyCivicText(nlpSampleText, 'WhatsApp Group'),
    [trainedSummary, nlpSampleText]
  );

  const handleDownloadCrashCourseMd = () => {
    const lines: string[] = [
      `# ImaraTrack CivicPulse v3.0 — System & Technology Crash Course (${totalWordCount.toLocaleString()} Words)`,
      `Active Constituency Context: ${constituency.name} (${constituency.county})`,
      '',
    ];
    for (const ch of CRASH_COURSE_CHAPTERS) {
      lines.push(`## ${ch.number}: ${ch.title}`);
      lines.push(`*${ch.subtitle}*`);
      lines.push('');
      lines.push(`> **Executive Summary:** ${ch.executiveHook}`);
      lines.push('');
      for (const sec of ch.sections) {
        lines.push(`### ${sec.heading}`);
        lines.push('');
        for (const p of sec.paragraphs) {
          lines.push(p);
          lines.push('');
        }
        if (sec.formulaOrSpec) {
          lines.push(`**${sec.formulaOrSpec.label}:** \`${sec.formulaOrSpec.expression}\``);
          lines.push(sec.formulaOrSpec.plainEnglish);
          lines.push('');
        }
        if (sec.keyTakeaway) {
          lines.push(`**Key Takeaway:** ${sec.keyTakeaway}`);
          lines.push('');
        }
      }
      lines.push('**Field Checklist:**');
      for (const item of ch.checklist) lines.push(`- ${item}`);
      lines.push('');
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imaratrack-system-crash-course-${constituency.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderInteractiveLab = (labKey: InteractiveLabKey) => {
    if (labKey === 'stack') {
      const stages = [
        {
          label: 'Raw Uncleaned Messages',
          pct: trainedSummary.overallRawApprovalPct,
          note: `${trainedSummary.totalRecords.toLocaleString()} total inputs`,
          barColor: 'bg-slate-400',
        },
        {
          label: 'Bot-Filtered & Sarcasm Corrected',
          pct: trainedSummary.overallTrollAdjustedPct,
          note: `${trainedSummary.quarantinedBotRecords.toLocaleString()} bots removed · ${trainedSummary.sarcasmFlipsDetected} flips`,
          barColor: 'bg-amber-500',
        },
        {
          label: 'Deep-MRP Voter Register Weighted',
          pct: trainedSummary.overallMrpApprovalPct,
          note: `LightGBM AUC ${trainedSummary.mlBundle.approvalModelAuc}`,
          barColor: 'bg-blue-600',
        },
        {
          label: '90-Day LightGBM Trajectory Forecast',
          pct: trainedSummary.forecast90dPct,
          note: `95% band: ${trainedSummary.forecast95Low}%–${trainedSummary.forecast95High}%`,
          barColor: 'bg-emerald-600',
        },
      ];

      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 01 · Signal Distortion Waterfall
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                How {constituency.name} Approval Shifts Across Pipeline Stages
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('trajectory')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Inspect Live Forecast</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-3">
            {stages.map((st) => (
              <div key={st.label} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{st.label}</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                    {st.pct}%
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.max(4, st.pct))}%` }}
                    className={`h-full transition-all duration-300 ${st.barColor}`}
                  />
                </div>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {st.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (labKey === 'privacy_ldp') {
      const keepProb = Math.exp(simEpsilon) / (Math.exp(simEpsilon) + 1);
      const flipPct = (1 - keepProb) * 100;
      const sePts = (1 / (2 * (2 * keepProb - 1) * Math.sqrt(simSampleN))) * 100;

      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 02 · ε-LDP Privacy vs. Precision Sandbox
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Test Randomized Response Flip Probability & Cohort Standard Error
              </h4>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Privacy Budget (ε)
                </span>
                <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                  ε = {simEpsilon.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={3.0}
                step={0.1}
                value={simEpsilon}
                onChange={(e) => setSimEpsilon(Number(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Max Privacy (0.4)</span>
                <span>Balanced (1.2)</span>
                <span>High Precision (3.0)</span>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Survey Sample Volume (N)
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200 dark:bg-slate-800 rounded">
                {[500, 5000, 24000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSimSampleN(n)}
                    className={`py-1 font-mono text-[11px] rounded ${
                      simSampleN === n
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {n.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
            <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-sans text-slate-500">Truthful Retention</p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                {(keepProb * 100).toFixed(1)}%
              </p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-sans text-slate-500">Plausible Flip Rate</p>
              <p className="mt-1 text-base font-bold text-amber-600 dark:text-amber-400">
                {flipPct.toFixed(1)}%
              </p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-sans text-slate-500">95% Ward Error Margin</p>
              <p className="mt-1 text-base font-bold text-emerald-700 dark:text-emerald-400">
                ±{(sePts * 1.96).toFixed(2)} pts
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (labKey === 'lightgbm_gain') {
      const ml = trainedSummary.mlBundle;
      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 03 · Live LightGBM Holdout Validation & Split Gain
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Actual Fitted Feature Importances ({ml.trainRows.toLocaleString()} train · {ml.valRows.toLocaleString()} validation)
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('trajectory')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Tune Hyperparameters</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono tabular-nums">
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] font-sans text-slate-500">Outcome ROC-AUC</p>
              <p className="text-sm font-bold text-blue-700 dark:text-blue-400">{ml.approvalModelAuc}</p>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] font-sans text-slate-500">Binary LogLoss</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{ml.approvalModelLogLoss}</p>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] font-sans text-slate-500">Trajectory R²</p>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{ml.forecastModelR2}</p>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] font-sans text-slate-500">Train Latency</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{ml.totalTrainTimeMs} ms</p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {ml.featureImportances.slice(0, 6).map((fi) => (
              <div key={fi.feature} className="space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-700 dark:text-slate-300">{fi.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {fi.importancePct}% gain
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.max(3, fi.importancePct * 2))}%` }}
                    className="h-full bg-blue-700 dark:bg-blue-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (labKey === 'dml_causal') {
      const naiveObserved = simTrueLift + simConfoundBias;
      const topSectors = trainedSummary.sectorStats.slice(0, 3);

      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 04 · Confounding Bias vs. Orthogonal DML Estimator
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Watch Selection Bias Distort Naive Correlations vs. Clean DML Causal Lift
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('causal')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Open Budget Optimizer</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span>True Causal Service Lift (θ)</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  +{simTrueLift.toFixed(1)} pts
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={12.0}
                step={0.5}
                value={simTrueLift}
                onChange={(e) => setSimTrueLift(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span>Wealth / Friendly-Ward Confounding</span>
                <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                  {simConfoundBias >= 0 ? `+${simConfoundBias.toFixed(1)}` : simConfoundBias.toFixed(1)} pts
                </span>
              </div>
              <input
                type="range"
                min={-6.0}
                max={12.0}
                step={0.5}
                value={simConfoundBias}
                onChange={(e) => setSimConfoundBias(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500">Naive Correlation (Uncorrected)</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                {naiveObserved >= 0 ? `+${naiveObserved.toFixed(1)}` : naiveObserved.toFixed(1)} pts
              </p>
              <p className="text-[11px] text-slate-400">Mixes project effect with ward favoritism</p>
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500">DML Orthogonal Causal Estimate</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                +{simTrueLift.toFixed(1)} pts
              </p>
              <p className="text-[11px] text-slate-400">Strips baseline propensity e(X) & m0(X)</p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 mb-2">
              Live {constituency.name} DML Sector ROI Leaderboard
            </p>
            <div className="space-y-1.5 text-xs">
              {topSectors.map((s) => (
                <div key={s.sectorId} className="flex items-center justify-between gap-2">
                  <span className="text-slate-800 dark:text-slate-200 truncate">{s.sectorName}</span>
                  <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                    +{s.cateLiftPts} pts · {s.votesPer10MKes.toLocaleString()} votes/10M
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (labKey === 'mrp_segments') {
      // Simulate skewed WhatsApp channel vs IEBC Voter Register weighted MRP
      const remShare = 100 - simYouthChatShare;
      const parentChatShare = Math.round(remShare * 0.45);
      const traderChatShare = remShare - parentChatShare;

      // Actual LightGBM evaluated support per demographic for Ward 0
      const w0 = constituency.wards[0];
      const basePct = w0?.mrpApproval ?? 52;
      const probParents =
        trainedSummary.mlBundle.predictVoterSupport({
          wardBaselinePct: basePct,
          wardElasticity: w0?.swingElasticity ?? 0.8,
          treatmentExposed: 0,
          dayOffset: 0,
          sampleWeight: 1,
          isHealthOrWater: 1,
          isParents: 1,
          isTraders: 0,
          isYouth: 0,
          sarcasmProb: 0,
          channelTrust: 0.9,
        }) * 100;
      const probTraders =
        trainedSummary.mlBundle.predictVoterSupport({
          wardBaselinePct: basePct,
          wardElasticity: w0?.swingElasticity ?? 0.8,
          treatmentExposed: 1,
          dayOffset: 0,
          sampleWeight: 1,
          isHealthOrWater: 0,
          isParents: 0,
          isTraders: 1,
          isYouth: 0,
          sarcasmProb: 0,
          channelTrust: 0.9,
        }) * 100;
      const probYouth =
        trainedSummary.mlBundle.predictVoterSupport({
          wardBaselinePct: basePct,
          wardElasticity: w0?.swingElasticity ?? 0.8,
          treatmentExposed: 1,
          dayOffset: 0,
          sampleWeight: 1,
          isHealthOrWater: 0,
          isParents: 0,
          isTraders: 0,
          isYouth: 1,
          sarcasmProb: 0.25,
          channelTrust: 0.78,
        }) * 100;

      const skewedRawAvg =
        (simYouthChatShare * probYouth +
          parentChatShare * probParents +
          traderChatShare * probTraders) /
        100;
      const trueMrpWeighted = 0.22 * probYouth + 0.42 * probParents + 0.36 * probTraders;

      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 05 · Channel Skew vs. IEBC Voter Register MRP
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Test How Loud WhatsApp Subgroups Bias Raw Averages While MRP Holds Steady
              </h4>
            </div>
          </div>

          <div className="text-xs">
            <div className="flex justify-between mb-1">
              <span>Simulated Youth Chat Volume Share (True Register Weight = 22%)</span>
              <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                {simYouthChatShare}% of messages
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={85}
              step={5}
              value={simYouthChatShare}
              onChange={(e) => setSimYouthChatShare(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500">Naive Unweighted Channel Mean</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
                {skewedRawAvg.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-400">Drifts whenever chat demographics skew</p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500">LightGBM Deep-MRP Projection</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                {trueMrpWeighted.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-400">Locked to IEBC ward demographic shares</p>
            </div>
          </div>
        </div>
      );
    }

    if (labKey === 'nlp_tester') {
      const presets = [
        'Asante sana Governor for the invisible antibiotics at our ward dispensary clinic shelves!',
        'NG-CDF bursary cleared Form 3 fees on time at the secondary school.',
        'KeRRA bridge collapsed in heavy floods while county hospital also lacked drugs.',
      ];

      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 06 · Live Multinomial Naive Bayes + Sarcasm Engine
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Type or Select a Citizen Message to Inspect Live N-Gram Weights & Mandate Resolution
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('mandate')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Full Audit Workbench</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((txt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setNlpSampleText(txt)}
                className="px-2.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-500 text-left"
              >
                Sample #{idx + 1}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={nlpSampleText}
            onChange={(e) => setNlpSampleText(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] text-slate-500">Predicted Legal Mandate</p>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {liveNlpOutput.fundingMandate}
              </p>
              <p className="text-[10px] font-mono text-blue-700 dark:text-blue-400">
                Confidence: {liveNlpOutput.modelConfidencePct}%
              </p>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] text-slate-500">Sarcasm & True Sentiment</p>
              <p
                className={`mt-0.5 font-mono font-bold ${
                  liveNlpOutput.trueSentimentScore >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {liveNlpOutput.trueSentimentScore >= 0
                  ? `+${liveNlpOutput.trueSentimentScore}`
                  : liveNlpOutput.trueSentimentScore}
              </p>
              <p className="text-[10px] text-slate-500">
                {liveNlpOutput.sarcasmDetected ? 'Sarcastic praise inverted' : 'Literal sentiment'}
              </p>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] text-slate-500">Top Weighted Tokens</p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                {liveNlpOutput.topTokens.length > 0
                  ? liveNlpOutput.topTokens.map((t) => t.token).join(', ')
                  : 'General civic prior'}
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (labKey === 'bot_lsh') {
      const skew = Number(
        (trainedSummary.overallTrollAdjustedPct - trainedSummary.overallRawApprovalPct).toFixed(1)
      );
      return (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Interactive Lab 07 · Bot Quarantine & Vision Audit Summary
              </p>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Script Isolation Impact Across {constituency.name}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('integrity')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Inspect Bot Clusters</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
            <div className="p-3 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-sans text-slate-500">Quarantined Bot Scripts</p>
              <p className="mt-1 text-base font-bold text-rose-600 dark:text-rose-400">
                {trainedSummary.quarantinedBotRecords.toLocaleString()}
              </p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-sans text-slate-500">Clean Organic Records</p>
              <p className="mt-1 text-base font-bold text-emerald-700 dark:text-emerald-400">
                {trainedSummary.organicRecords.toLocaleString()}
              </p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-sans text-slate-500">Recovered Distortion Gap</p>
              <p className="mt-1 text-base font-bold text-blue-700 dark:text-blue-400">
                {skew >= 0 ? `+${skew}` : skew} pts
              </p>
            </div>
          </div>
        </div>
      );
    }

    // dual_synthesis
    return (
      <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
              Interactive Lab 08 · Full-Stack Live Production Runtime
            </p>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              End-to-End Flow: Firestore Live DB → LightGBM Engine → Dual Executive Briefings
            </h4>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule('live')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open Live DB Dashboard</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-white">
              Local Deterministic Synthesis
            </p>
            <p className="text-slate-600 dark:text-slate-400">
              Zero-latency orders derived directly from LightGBM trees, DML vote ROI, and ward deficits. Works completely offline.
            </p>
          </div>
          <div className="p-3 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-white">
              Gemini 4 Hydrogen Cloud + Firestore Sync
            </p>
            <p className="text-slate-600 dark:text-slate-400">
              Structured JSON cabinet briefing over PII-scrubbed telemetry paired with real-time onSnapshot persistence.
            </p>
          </div>
        </div>
      </div>
    );
  };

  const renderChapterCard = (chapter: CrashCourseChapter) => {
    const selectedQuizOpt = quizAnswers[chapter.id];
    const isAnswered = typeof selectedQuizOpt === 'number';
    const isCorrect = selectedQuizOpt === chapter.quiz.correctIndex;

    return (
      <article
        key={chapter.id}
        id={chapter.id}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 shadow-xs space-y-7"
      >
        {/* Chapter Header */}
        <header className="pb-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>
              {chapter.number} · {chapter.readingMinutes} min read · {chapter.technologies.join(' / ')}
            </span>
            <button
              type="button"
              onClick={() => onNavigateModule(chapter.targetModuleKey)}
              className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-sans font-medium hover:underline whitespace-nowrap shrink-0"
            >
              <span>Launch {chapter.targetModuleLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900 dark:text-white">
            {chapter.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            {chapter.subtitle}
          </p>

          <div className="pt-2 text-sm sm:text-base font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
            {chapter.executiveHook}
          </div>
        </header>

        {/* Interactive Visual Lab for this Chapter */}
        {renderInteractiveLab(chapter.interactiveLab)}

        {/* Editorial Body Sections (Optimal 65–75ch reading measure) */}
        <div className="space-y-8">
          {chapter.sections.map((sec) => (
            <section key={sec.heading} className="space-y-4 max-w-3xl">
              <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-100">
                {sec.heading}
              </h3>

              <div className="space-y-4 text-[15px] leading-[1.75] text-slate-700 dark:text-slate-300">
                {sec.paragraphs.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
              </div>

              {sec.formulaOrSpec && (
                <div className="my-4 p-4 rounded-lg bg-slate-900 text-slate-100 border border-slate-800 space-y-1.5">
                  <p className="text-[11px] font-mono text-blue-300">
                    {sec.formulaOrSpec.label}
                  </p>
                  <p className="font-mono text-xs sm:text-sm text-white overflow-x-auto">
                    {sec.formulaOrSpec.expression}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed pt-1">
                    {sec.formulaOrSpec.plainEnglish}
                  </p>
                </div>
              )}

              {sec.keyTakeaway && (
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                  <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Core Principle:{' '}
                  </strong>
                  {sec.keyTakeaway}
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Field Checklist & Interactive Chapter Quiz */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Campaign Execution Checklist
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              {chapter.checklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <HelpCircle className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <span>Chapter Comprehension Check</span>
            </div>
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
              {chapter.quiz.question}
            </p>
            <div className="space-y-1.5">
              {chapter.quiz.options.map((opt, oIdx) => {
                const chosen = selectedQuizOpt === oIdx;
                const correctChoice = oIdx === chapter.quiz.correctIndex;
                return (
                  <button
                    key={oIdx}
                    type="button"
                    onClick={() =>
                      setQuizAnswers((prev) => ({
                        ...prev,
                        [chapter.id]: oIdx,
                      }))
                    }
                    className={`w-full text-left px-3 py-2 rounded text-xs border transition-colors ${
                      !isAnswered
                        ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-300'
                        : correctChoice
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-medium'
                        : chosen
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {isAnswered && (
              <p
                className={`text-xs leading-relaxed ${
                  isCorrect
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {isCorrect ? 'Correct: ' : 'Note: '}
                {chapter.quiz.explanation}
              </p>
            )}
          </div>
        </div>
      </article>
    );
  };

  const currentChapter = CRASH_COURSE_CHAPTERS[activeChapterIdx] ?? CRASH_COURSE_CHAPTERS[0];

  return (
    <div className="space-y-6">
      {/* 1. Institutional Crash Course Hero & Mode Switcher */}
      <section className="rounded-xl bg-slate-900 text-slate-100 border border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-mono text-blue-300">
              08. Complete System & Technology Crash Course · {totalWordCount.toLocaleString()} Words · 8 Interactive Chapters
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white">
              Inside ImaraTrack CivicPulse: End-to-End Architecture & Statistical Mastery
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              A complete, logically structured presentation explaining every statistical model, machine learning algorithm, collection pipeline, causal estimator, privacy safeguard, and cloud sync layer powering {constituency.name} telemetry.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-md border border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('presentation')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'presentation'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>Slide Presentation</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('monograph')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'monograph'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Full {totalWordCount.toLocaleString()}-Word Reader</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadCrashCourseMd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Course (.md)</span>
            </button>
          </div>
        </div>

        {/* Interactive Visual 5-Layer Architecture Flow Map */}
        <div className="pt-5 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Interactive Architecture Blueprint — click any layer to jump to its chapter</span>
            </span>
            <span className="font-mono tabular-nums text-emerald-400">
              Quiz Mastery: {masteredCount} / {CRASH_COURSE_CHAPTERS.length} chapters
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            {ARCHITECTURE_LAYERS.map((layer, idx) => {
              const isSelected = viewMode === 'presentation' && activeChapterIdx === layer.chapterIdx;
              return (
                <div key={layer.id} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChapterIdx(layer.chapterIdx);
                      if (viewMode === 'monograph') {
                        const chId = CRASH_COURSE_CHAPTERS[layer.chapterIdx]?.id;
                        if (chId) {
                          document.getElementById(chId)?.scrollIntoView({ behavior: 'smooth' });
                        }
                      }
                    }}
                    className={`flex-1 text-left p-3.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-blue-950/75 border-blue-500 text-white'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <p className="text-[10px] font-mono text-blue-300">{layer.step}</p>
                    <p className="mt-1 text-xs font-semibold text-white">{layer.name}</p>
                    <p className="mt-0.5 text-[11px] font-mono text-emerald-400">{layer.tech}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">{layer.detail}</p>
                  </button>
                  {idx < ARCHITECTURE_LAYERS.length - 1 && (
                    <div className="hidden xl:flex items-center text-slate-600 shrink-0" aria-hidden="true">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Course Content Body */}
      {viewMode === 'presentation' ? (
        <div className="space-y-5">
          {/* Chapter Slide Selector Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Slide {activeChapterIdx + 1} of {CRASH_COURSE_CHAPTERS.length} · Progress{' '}
                <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold">
                  {Math.round(((activeChapterIdx + 1) / CRASH_COURSE_CHAPTERS.length) * 100)}%
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeChapterIdx === 0}
                  onClick={() => setActiveChapterIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={activeChapterIdx >= CRASH_COURSE_CHAPTERS.length - 1}
                  onClick={() =>
                    setActiveChapterIdx((i) => Math.min(CRASH_COURSE_CHAPTERS.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded bg-blue-800 hover:bg-blue-900 text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <span>Next Chapter</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
              {CRASH_COURSE_CHAPTERS.map((ch, idx) => {
                const isCurrent = idx === activeChapterIdx;
                const solved = quizAnswers[ch.id] === ch.quiz.correctIndex;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChapterIdx(idx)}
                    className={`p-2 rounded text-left border transition-colors text-[11px] ${
                      isCurrent
                        ? 'bg-slate-900 dark:bg-blue-600 border-slate-900 dark:border-blue-500 text-white'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span>0{idx + 1}</span>
                      {solved && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                    </div>
                    <p className="mt-0.5 font-medium truncate">{ch.title}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {renderChapterCard(currentChapter)}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={activeChapterIdx === 0}
              onClick={() => setActiveChapterIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous Chapter</span>
            </button>
            <button
              type="button"
              disabled={activeChapterIdx >= CRASH_COURSE_CHAPTERS.length - 1}
              onClick={() =>
                setActiveChapterIdx((i) => Math.min(CRASH_COURSE_CHAPTERS.length - 1, i + 1))
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 text-white disabled:opacity-40"
            >
              <span>Continue to Next Chapter</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Full Continuous 4,000-Word Monograph Layout with Left TOC Rail */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-3 lg:sticky lg:top-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800">
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>Curriculum Index ({totalWordCount.toLocaleString()} words)</span>
            </div>
            <nav className="space-y-1">
              {CRASH_COURSE_CHAPTERS.map((ch, idx) => {
                const solved = quizAnswers[ch.id] === ch.quiz.correctIndex;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChapterIdx(idx);
                      document.getElementById(ch.id)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="w-full text-left px-2.5 py-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-start justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] text-blue-700 dark:text-blue-400">
                        {ch.number}
                      </p>
                      <p className="font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                        {ch.title}
                      </p>
                    </div>
                    {solved && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="lg:col-span-9 space-y-8">
            {CRASH_COURSE_CHAPTERS.map((ch) => renderChapterCard(ch))}
          </div>
        </div>
      )}
    </div>
  );
};
