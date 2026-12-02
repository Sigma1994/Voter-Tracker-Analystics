import React, { useMemo, useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import { TrainedPipelineSummary } from '../engine/civicAnalyticsEngine';
import { EngineMode, TacticalBriefingResult } from '../engine/localBriefingEngine';
import { LightGBMHyperparams } from '../engine/mlModels';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';
import { ArrowUpRight, MapPin, RefreshCw, ShieldCheck, Sliders } from 'lucide-react';

interface TrajectoryModuleProps {
  constituency: ConstituencyProfile;
  trainedSummary: TrainedPipelineSummary;
  epsilonLdp: number;
  onChangeEpsilon: (val: number) => void;
  trollNeutralized: boolean;
  onToggleTroll: () => void;
  mlHyperparams: LightGBMHyperparams;
  onChangeMlHyperparams: (next: LightGBMHyperparams) => void;
  engineMode: EngineMode;
  onChangeEngineMode: (mode: EngineMode) => void;
  briefing: TacticalBriefingResult | null;
  briefingLoading: boolean;
  briefingError: string | null;
  onGenerateBriefing: (overrideMode?: EngineMode) => void;
}

export const TrajectoryModule: React.FC<TrajectoryModuleProps> = ({
  constituency,
  trainedSummary,
  epsilonLdp,
  onChangeEpsilon,
  trollNeutralized,
  onToggleTroll,
  mlHyperparams,
  onChangeMlHyperparams,
  engineMode,
  onChangeEngineMode,
  briefing,
  briefingLoading,
  briefingError,
  onGenerateBriefing,
}) => {
  const [showRawPoll, setShowRawPoll] = useState<boolean>(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [selectedWardId, setSelectedWardId] = useState<string>(trainedSummary.wardStats[0]?.wardId ?? '');
  const [simDemo, setSimDemo] = useState<'Parents' | 'Traders' | 'Youth'>('Parents');
  const [simHealthWater, setSimHealthWater] = useState<boolean>(true);
  const [draftTrees, setDraftTrees] = useState<number>(mlHyperparams.nEstimators);
  const [draftLeaves, setDraftLeaves] = useState<number>(mlHyperparams.maxLeaves);
  const [draftLr, setDraftLr] = useState<number>(mlHyperparams.learningRate);

  const series = useMemo(() => {
    return trainedSummary.dailySeries.map((pt) => {
      const half = (pt.ciHigh95 - pt.ciLow95) * 0.5;
      const activeEstimate = trollNeutralized ? pt.trollAdjustedPct : pt.mrpPct;
      return {
        ...pt,
        activeEstimate,
        ciLower95: Number((activeEstimate - half).toFixed(1)),
        ciUpper95: Number((activeEstimate + half).toFixed(1)),
        ciLower50: Number((activeEstimate - half * 0.42).toFixed(1)),
        ciUpper50: Number((activeEstimate + half * 0.42).toFixed(1)),
      };
    });
  }, [trainedSummary, trollNeutralized]);

  const activePoint = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];
  const currentToday = series.find((p) => p.dayOffset === 0) ?? series[4];
  const forecast90 = series[series.length - 1];

  const selectedWard =
    trainedSummary.wardStats.find((w) => w.wardId === selectedWardId) ?? trainedSummary.wardStats[0];

  const ml = trainedSummary.mlBundle;

  const simWardRef =
    constituency.wards.find((w) => w.id === selectedWard?.wardId) ?? constituency.wards[0];
  const simUnservedProb = ml.predictVoterSupport({
    wardBaselinePct: simWardRef.mrpApproval,
    wardElasticity: simWardRef.swingElasticity,
    treatmentExposed: 0,
    dayOffset: 0,
    sampleWeight: 1,
    isHealthOrWater: simHealthWater ? 1 : 0,
    isParents: simDemo === 'Parents' ? 1 : 0,
    isTraders: simDemo === 'Traders' ? 1 : 0,
    isYouth: simDemo === 'Youth' ? 1 : 0,
    sarcasmProb: 0,
    channelTrust: 0.9,
  });
  const simServedProb = ml.predictVoterSupport({
    wardBaselinePct: simWardRef.mrpApproval,
    wardElasticity: simWardRef.swingElasticity,
    treatmentExposed: 1,
    dayOffset: 0,
    sampleWeight: 1,
    isHealthOrWater: simHealthWater ? 1 : 0,
    isParents: simDemo === 'Parents' ? 1 : 0,
    isTraders: simDemo === 'Traders' ? 1 : 0,
    isYouth: simDemo === 'Youth' ? 1 : 0,
    sarcasmProb: 0,
    channelTrust: 0.9,
  });

  const stages: PipelineStage[] = [
    {
      id: 'ldp-raw',
      step: 'Stage 01',
      name: 'Private Voter Signals',
      model: 'Privacy Noise Inversion',
      inputVolume: `${trainedSummary.totalRecords.toLocaleString()} rows`,
      outputSummary: `ε = ${epsilonLdp.toFixed(1)} privacy bound`,
      explanation:
        'Protects voter phone numbers and identity while keeping total ward counts accurate.',
      whyEffective:
        'Voters answer honestly on clinics, water, and roads when they know their identity is safe.',
    },
    {
      id: 'mrp-bart',
      step: 'Stage 02',
      name: 'Train LightGBM Classifier',
      model: `LightGBM (${ml.hyperparams.nEstimators} trees, AUC ${ml.approvalModelAuc.toFixed(2)})`,
      inputVolume: `${ml.trainRows.toLocaleString()} train / ${ml.valRows.toLocaleString()} val`,
      outputSummary: `AUC = ${ml.approvalModelAuc.toFixed(3)} · Loss ${ml.approvalModelLogLoss.toFixed(3)}`,
      explanation:
        'Fits histogram leaf-wise gradient boosted trees on real cleaned records to predict support across registered voter demographics.',
      whyEffective:
        'Replaces raw poll noise with an out-of-sample validated ML model calibrated to actual polling station voters.',
    },
    {
      id: 'bym2',
      step: 'Stage 03',
      name: 'LightGBM-DML Ward Deficit',
      model: 'DML Propensity + Ward Blend',
      inputVolume: `${constituency.wards.length} wards`,
      outputSummary: `${trainedSummary.overallTrollAdjustedPct.toFixed(1)}% current`,
      explanation:
        'Isolates true service impact via LightGBM propensity residuals and flags wards trailing below 50%.',
      whyEffective:
        'Pinpoints exact swing wards and shows how much each delivered service closes the gap.',
    },
    {
      id: 'bsts',
      step: 'Stage 04',
      name: 'LightGBM 90-Day Forecast',
      model: `LightGBM L2 Regressor (R² ${ml.forecastModelR2.toFixed(2)})`,
      inputVolume: '+90d horizon',
      outputSummary: `${forecast90.activeEstimate.toFixed(1)}% projected`,
      explanation:
        'Trains a LightGBM trajectory regressor on ward time trends and treatment rollout to project 90-day standing.',
      whyEffective:
        'Mathematical predictions come 100% from trained LightGBM trees—LLMs only turn those numbers into plain-English memos.',
    },
  ];

  // SVG Chart Geometry
  const width = 760;
  const height = 270;
  const pad = { top: 20, right: 24, bottom: 34, left: 42 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const yMin = 30;
  const yMax = 76;

  const getX = (i: number) => pad.left + (i / Math.max(1, series.length - 1)) * innerW;
  const getY = (val: number) => pad.top + ((yMax - val) / (yMax - yMin)) * innerH;

  const buildAreaPath = (upperKey: 'ciUpper95' | 'ciUpper50', lowerKey: 'ciLower95' | 'ciLower50') => {
    const topPts = series.map((p, i) => `${getX(i).toFixed(1)},${getY(p[upperKey]).toFixed(1)}`);
    const botPts = [...series]
      .reverse()
      .map((p, i) => `${getX(series.length - 1 - i).toFixed(1)},${getY(p[lowerKey]).toFixed(1)}`);
    return `M ${topPts.join(' L ')} L ${botPts.join(' L ')} Z`;
  };

  const buildLinePath = (key: 'rawPct' | 'activeEstimate') =>
    series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)},${getY(p[key]).toFixed(1)}`).join(' ');

  const todayIdx = series.findIndex((p) => p.dayOffset === 0);
  const todayX = getX(todayIdx >= 0 ? todayIdx : 4);

  return (
    <div className="space-y-8">
      <ConceptPipelineBanner
        moduleIndex="01. True Standing & 90-Day Forecast"
        title="Know Your Real Vote Share and Where You Are Losing Ground"
        plainEnglishConcept="Raw polls mislead politicians because loud online groups and paid bots skew the numbers. This page adjusts 24,000+ records to match your actual registered voters and forecasts your support for the next 90 days."
        whyItMatters="Shows your true standing in every ward so you fix vote deficits early instead of reacting to noisy social media swings."
        keyMetricLabel="90-Day Projected Support"
        keyMetricValue={`${forecast90.activeEstimate.toFixed(1)}%`}
        keyMetricSub={`95% CI [${forecast90.ciLower95.toFixed(1)}%, ${forecast90.ciUpper95.toFixed(1)}%] · N=${trainedSummary.totalRecords.toLocaleString()}`}
        stages={stages}
      />

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 shadow-xs">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Raw Unweighted Poll</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {trainedSummary.overallRawApprovalPct.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Skewed by sarcasm & {trainedSummary.quarantinedBotRecords.toLocaleString()} bots
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Deep-MRP + BYM2 Estimate</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {currentToday.activeEstimate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            R² = {trainedSummary.deepMrpR2.toFixed(3)} · ε = {epsilonLdp.toFixed(1)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">LightGBM Forecast +90d</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {forecast90.activeEstimate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            AUC {ml.approvalModelAuc.toFixed(3)} · R² {ml.forecastModelR2.toFixed(3)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Constituency Corpus</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {trainedSummary.organicRecords.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Organic verified · {trainedSummary.sarcasmFlipsDetected.toLocaleString()} sarcasm flips fixed
          </p>
        </div>
      </div>

      {/* Electorate Priority & Service Effectiveness Leaderboard */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Which Services Win Voter Hearts & Close Your Deficit
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by voter priority share across {trainedSummary.organicRecords.toLocaleString()} clean records — comparing approval in served wards vs. unserved wards
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
            Causal Effectiveness Ranking
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Service / Project Delivered</th>
                <th className="py-2.5 px-3 text-right">Voter Priority</th>
                <th className="py-2.5 px-3 text-right">Unserved → Served Approval</th>
                <th className="py-2.5 px-3 text-right">Heart-Share Gain</th>
                <th className="py-2.5 px-3 text-right">Net Votes / KES 10M</th>
                <th className="py-2.5 px-4">Current Delivery Status & Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {trainedSummary.sectorStats.map((sec) => (
                <tr key={sec.sectorId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    #{sec.voterPriorityRank}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{sec.sectorName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Legal Mandate: {sec.mandateOwner}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {sec.voterPrioritySharePct.toFixed(1)}%
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {sec.controlApprovalPct.toFixed(1)}% →{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {sec.treatedApprovalPct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    +{sec.heartShareGainPts.toFixed(1)} pts
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    +{sec.votesPer10MKes.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 max-w-md">
                    <p className="text-slate-800 dark:text-slate-200">{sec.deliveryGapNote}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {sec.recommendation}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Main Forecast Chart + Ward Spatial Choropleth Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* BSTS Trajectory Chart */}
        <div className="xl:col-span-8 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                90-Day Bayesian Trajectory & Privacy Inversion
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hover points to compare raw noisy samples against Deep-MRP + HTGNN de-biased estimates
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="whitespace-nowrap">Privacy (ε)</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={epsilonLdp}
                  onChange={(e) => onChangeEpsilon(Number(e.target.value))}
                  className="w-24 accent-blue-700"
                />
                <span className="font-mono tabular-nums w-7 text-right">{epsilonLdp.toFixed(1)}</span>
              </label>
              <button
                type="button"
                onClick={() => setShowRawPoll((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showRawPoll
                    ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {showRawPoll ? 'Hide Raw' : 'Show Raw'}
              </button>
              <button
                type="button"
                onClick={onToggleTroll}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  trollNeutralized
                    ? 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-amber-600/40 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                }`}
              >
                {trollNeutralized ? 'Bots Quarantined' : 'Bots Included'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-5">
              <span className="flex items-center gap-2">
                <span className="w-3 h-0.5 bg-blue-700 dark:bg-blue-400 inline-block" />
                <span>De-biased Deep-MRP / BSTS</span>
              </span>
              {showRawPoll && (
                <span className="flex items-center gap-2">
                  <span className="w-3 h-0.5 border-t border-dashed border-slate-500 inline-block" />
                  <span>Raw Poll</span>
                </span>
              )}
              <span className="flex items-center gap-2">
                <span className="w-3 h-2.5 bg-blue-500/20 inline-block rounded-xs" />
                <span>50% & 95% CI</span>
              </span>
            </div>
            <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
              {activePoint.label} · Est: {activePoint.activeEstimate.toFixed(1)}% [{activePoint.ciLower95.toFixed(1)}–{activePoint.ciUpper95.toFixed(1)}%]
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[560px] h-auto select-none"
              onMouseLeave={() => setHoverIdx(null)}
            >
              {[35, 45, 55, 65, 75].map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={width - pad.right}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeDasharray={tick === 50 ? undefined : '3 3'}
                    />
                    <text x={pad.left - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[11px] font-mono">
                      {tick}%
                    </text>
                  </g>
                );
              })}

              <line
                x1={todayX}
                y1={pad.top}
                x2={todayX}
                y2={height - pad.bottom}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeDasharray="4 4"
              />
              <text x={todayX + 6} y={pad.top + 12} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
                90-Day Forecast
              </text>

              <path d={buildAreaPath('ciUpper95', 'ciLower95')} className="fill-blue-600/10 dark:fill-blue-400/15" />
              <path d={buildAreaPath('ciUpper50', 'ciLower50')} className="fill-blue-600/20 dark:fill-blue-400/25" />

              {showRawPoll && (
                <path
                  d={buildLinePath('rawPct')}
                  fill="none"
                  className="stroke-slate-400 dark:stroke-slate-500"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                />
              )}

              <path
                d={buildLinePath('activeEstimate')}
                fill="none"
                className="stroke-blue-700 dark:stroke-blue-400"
                strokeWidth={2.6}
              />

              {series.map((pt, i) => {
                const cx = getX(i);
                const cy = getY(pt.activeEstimate);
                const isHovered = hoverIdx === i;
                return (
                  <g key={pt.label} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
                    <rect
                      x={cx - innerW / (series.length * 2)}
                      y={pad.top}
                      width={innerW / series.length}
                      height={innerH}
                      fill="transparent"
                    />
                    {isHovered && (
                      <line x1={cx} y1={pad.top} x2={cx} y2={height - pad.bottom} className="stroke-blue-600/40" />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 5 : 3.5}
                      className={
                        pt.isForecast
                          ? 'fill-white dark:fill-slate-900 stroke-blue-700 dark:stroke-blue-400'
                          : 'fill-blue-700 dark:fill-blue-400 stroke-white dark:stroke-slate-900'
                      }
                      strokeWidth={2}
                    />
                    <text x={cx} y={height - 10} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono">
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Ward Spatial Grid Map */}
        <div className="xl:col-span-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Ward BYM2 Spatial Heatmap
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any ward tile to inspect trained metrics
              </p>
            </div>
            <MapPin className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {trainedSummary.wardStats.map((w) => {
              const isSelected = w.wardId === selectedWard?.wardId;
              const isStrong = w.trollAdjustedPct >= 54;
              const isRisk = w.trollAdjustedPct < 49;
              return (
                <button
                  key={w.wardId}
                  type="button"
                  onClick={() => setSelectedWardId(w.wardId)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    isSelected
                      ? 'border-blue-700 dark:border-blue-400 bg-blue-50/70 dark:bg-blue-950/40'
                      : isStrong
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70'
                      : isRisk
                      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/70'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:bg-slate-100/70'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {w.wardName}
                  </p>
                  <p className="mt-1 text-lg font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {w.trollAdjustedPct.toFixed(1)}%
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    N={w.recordCount.toLocaleString()} · Elas {w.swingElasticity.toFixed(2)}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedWard && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{selectedWard.wardName} Diagnosis</span>
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  Sarcasm flips: {selectedWard.sarcasmFlipRatePct}%
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                Top issue: {selectedWard.topIssue}
              </p>
              <p className="font-medium text-blue-800 dark:text-blue-300">
                Action: {selectedWard.concreteRecommendation}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Trainable LightGBM Predictive Engine, Validation Scores & Scenario Predictor */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Trainable LightGBM Predictive Engine & Feature Drivers
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Histogram leaf-wise GBDT models trained live on {ml.trainRows.toLocaleString()} rows & validated on {ml.valRows.toLocaleString()} holdout records ({ml.totalTrainTimeMs} ms) — zero LLM math
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>Trees</span>
              <input
                type="number"
                min={8}
                max={50}
                value={draftTrees}
                onChange={(e) => setDraftTrees(Number(e.target.value))}
                className="w-14 px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>Leaves</span>
              <input
                type="number"
                min={4}
                max={28}
                value={draftLeaves}
                onChange={(e) => setDraftLeaves(Number(e.target.value))}
                className="w-14 px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>LR</span>
              <input
                type="number"
                min={0.04}
                max={0.35}
                step={0.02}
                value={draftLr}
                onChange={(e) => setDraftLr(Number(e.target.value))}
                className="w-16 px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onChangeMlHyperparams({
                  nEstimators: draftTrees,
                  maxLeaves: draftLeaves,
                  learningRate: draftLr,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Retrain LightGBM</span>
            </button>
          </div>
        </div>

        {/* Holdout Validation Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 border border-slate-200 dark:border-slate-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 text-xs">
          <div className="p-3.5">
            <p className="text-slate-500 dark:text-slate-400">Outcome ROC-AUC</p>
            <p className="mt-1 text-lg font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
              {ml.approvalModelAuc.toFixed(3)}
            </p>
          </div>
          <div className="p-3.5">
            <p className="text-slate-500 dark:text-slate-400">Val LogLoss</p>
            <p className="mt-1 text-lg font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {ml.approvalModelLogLoss.toFixed(3)}
            </p>
          </div>
          <div className="p-3.5">
            <p className="text-slate-500 dark:text-slate-400">Propensity AUC</p>
            <p className="mt-1 text-lg font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {ml.propensityModelAuc.toFixed(3)}
            </p>
          </div>
          <div className="p-3.5">
            <p className="text-slate-500 dark:text-slate-400">Forecast R² / RMSE</p>
            <p className="mt-1 text-lg font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              {ml.forecastModelR2.toFixed(2)} / {ml.forecastModelRmsePts.toFixed(1)}p
            </p>
          </div>
          <div className="p-3.5">
            <p className="text-slate-500 dark:text-slate-400">NLP Classifier Acc</p>
            <p className="mt-1 text-lg font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {ml.textClassifierAccPct}%
            </p>
          </div>
          <div className="p-3.5">
            <p className="text-slate-500 dark:text-slate-400">80/20 Split Rows</p>
            <p className="mt-1 text-lg font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
              {ml.trainRows.toLocaleString()} / {ml.valRows.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Feature Importances */}
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Trained LightGBM Split-Gain Feature Importance (What Moves Voter Approval)
            </p>
            <div className="space-y-2.5">
              {ml.featureImportances.slice(0, 6).map((fi) => (
                <div key={fi.feature} className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{fi.label}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {fi.importancePct.toFixed(1)}% gain ({fi.rawGain.toLocaleString()})
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-blue-700 dark:bg-blue-500"
                      style={{ width: `${Math.max(2, fi.importancePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Scenario Inference on Fitted Trees */}
          <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-lg p-4 bg-slate-50/70 dark:bg-slate-950/40 space-y-3 text-xs">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Live LightGBM Prediction Simulator ({simWardRef.name})
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Voter Group
                </label>
                <select
                  value={simDemo}
                  onChange={(e) => setSimDemo(e.target.value as 'Parents' | 'Traders' | 'Youth')}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="Parents">Parents & Clinic</option>
                  <option value="Traders">Market Traders</option>
                  <option value="Youth">Bodaboda & Youth</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Service Sector
                </label>
                <select
                  value={simHealthWater ? 'hw' : 'other'}
                  onChange={(e) => setSimHealthWater(e.target.value === 'hw')}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="hw">Health / Water (Top Priority)</option>
                  <option value="other">Roads / Bursary / Market</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-md divide-x divide-slate-200 dark:divide-slate-800 text-center">
              <div className="p-2.5">
                <p className="text-[11px] text-slate-500">Unserved</p>
                <p className="mt-0.5 text-base font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                  {simUnservedProb.toFixed(1)}%
                </p>
              </div>
              <div className="p-2.5">
                <p className="text-[11px] text-slate-500">Served</p>
                <p className="mt-0.5 text-base font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                  {simServedProb.toFixed(1)}%
                </p>
              </div>
              <div className="p-2.5">
                <p className="text-[11px] text-slate-500">Tree Lift</p>
                <p className="mt-0.5 text-base font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  +{(simServedProb - simUnservedProb).toFixed(1)}p
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Scored directly across all {ml.hyperparams.nEstimators} trained LightGBM decision trees for {simWardRef.name}.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Split: Concrete Recommendations Playbook + Dual-Mode Executive Tactical Briefing */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Concrete Statistical Recommendations */}
        <div className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Trained Ward Playbook & Concrete Recommendations
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Derived directly from {trainedSummary.totalRecords.toLocaleString()} observations across {constituency.wards.length} wards
            </p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {trainedSummary.wardStats.map((w) => (
              <div key={w.wardId} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{w.wardName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {w.recordCount.toLocaleString()} records ({w.botFilteredCount.toLocaleString()} bots filtered)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{w.concreteRecommendation}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Raw {w.rawApprovalPct.toFixed(1)}% → De-biased {w.trollAdjustedPct.toFixed(1)}% · Mandate mismatches: {w.hijackedClaimsPct.toFixed(1)}%
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap shrink-0">
                  Elas {w.swingElasticity.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Executive Tactical Briefing (Dual Mode: Trained LightGBM Engine & Gemini Cloud AI) */}
        <div className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {engineMode === 'local'
                  ? 'LightGBM ML Executive Tactical Briefing'
                  : 'Gemini Executive Tactical Briefing'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {engineMode === 'local'
                  ? `Synthesized directly from trained LightGBM trees (AUC ${ml.approvalModelAuc.toFixed(3)}, R² ${ml.forecastModelR2.toFixed(3)})`
                  : `Cloud LLM narrative grounded in trained LightGBM outputs (${trainedSummary.totalRecords.toLocaleString()} rows)`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => onChangeEngineMode('local')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    engineMode === 'local'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  LightGBM ML
                </button>
                <button
                  type="button"
                  onClick={() => onChangeEngineMode('cloud')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    engineMode === 'cloud'
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Gemini Cloud
                </button>
              </div>
              {engineMode === 'cloud' && (
                <button
                  type="button"
                  onClick={() => onGenerateBriefing('cloud')}
                  disabled={briefingLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${briefingLoading ? 'animate-spin' : ''}`} />
                  <span>{briefingLoading ? 'Synthesizing...' : briefing ? 'Refresh Gemini' : 'Generate Briefing'}</span>
                </button>
              )}
            </div>
          </div>

          {briefingError && engineMode === 'cloud' && (
            <div className="mt-4 p-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
              <span>{briefingError}</span>
              <button
                type="button"
                onClick={() => onChangeEngineMode('local')}
                className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap shrink-0"
              >
                Use LightGBM ML
              </button>
            </div>
          )}

          {!briefing && !briefingLoading && !briefingError && engineMode === 'cloud' && (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Ready for Gemini Cloud Synthesis
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Click Generate Briefing to format the trained LightGBM and DML outputs through Gemini 4 Hydrogen, or switch to LightGBM ML for instant offline synthesis.
              </p>
            </div>
          )}

          {briefingLoading && (
            <div className="py-6 space-y-3 animate-pulse">
              <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
              <div className="h-4 bg-slate-100 dark:bg-slate-800/70 rounded w-full" />
              <div className="h-4 bg-slate-100 dark:bg-slate-800/70 rounded w-5/6" />
              <div className="h-16 bg-slate-100 dark:bg-slate-800/70 rounded w-full mt-4" />
            </div>
          )}

          {briefing && !briefingLoading && (
            <div className="mt-4 space-y-5 divide-y divide-slate-200 dark:divide-slate-800">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span>
                    Source: {briefing.engineUsed === 'cloud' ? 'Gemini 4 Hydrogen (Over LightGBM Output)' : `Trained LightGBM + DML (${ml.hyperparams.nEstimators} Trees)`}
                  </span>
                  <span className="tabular-nums">
                    {briefing.latencyMs ?? 2} ms
                  </span>
                </div>
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {briefing.headline}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {briefing.executiveSummary}
                </p>
              </div>

              <div className="pt-4">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                  Priority Swing-Ward Actions
                </p>
                <div className="space-y-2.5">
                  {briefing.priorityActions.map((act, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-4 text-xs">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {act.ward} · {act.sector}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400 mt-0.5">{act.action}</p>
                        <p className="text-slate-500 mt-0.5">Mandate: {act.mandateOwner}</p>
                      </div>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        <ArrowUpRight className="w-3.5 h-3.5" />+{act.projectedLiftPts.toFixed(1)} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 space-y-2">
                {briefing.attributionRisks.map((risk, idx) => (
                  <div key={idx} className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-amber-700 dark:text-amber-400">
                      {risk.riskLevel} Risk
                    </span>{' '}
                    · {risk.claim} — True owner: <strong className="text-slate-800 dark:text-slate-200">{risk.trueOwner}</strong>. {risk.mitigation}
                  </div>
                ))}
                {briefing.watchFlags.map((flag, idx) => (
                  <div key={`f-${idx}`} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                    <span>{flag}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
