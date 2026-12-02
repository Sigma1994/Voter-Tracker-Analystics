import React, { useMemo, useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import { TrainedPipelineSummary } from '../engine/civicAnalyticsEngine';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';

interface IntegrityModuleProps {
  constituency: ConstituencyProfile;
  trainedSummary: TrainedPipelineSummary;
  trollNeutralized: boolean;
  onToggleTroll: () => void;
}

export const IntegrityModule: React.FC<IntegrityModuleProps> = ({
  constituency,
  trainedSummary,
  trollNeutralized,
  onToggleTroll,
}) => {
  const [selectedClusterId, setSelectedClusterId] = useState<string>(constituency.trollClusters[0]?.id ?? '');

  const netRecoveryPts = Number(
    (trainedSummary.overallTrollAdjustedPct - trainedSummary.overallMrpApprovalPct).toFixed(1)
  );

  const selectedCluster =
    constituency.trollClusters.find((c) => c.id === selectedClusterId) ?? constituency.trollClusters[0];

  const maxHourly = useMemo(
    () => Math.max(1, ...trainedSummary.hourlyBotBurst.map((h) => h.organicCount + h.botCount)),
    [trainedSummary]
  );

  const stages: PipelineStage[] = [
    {
      id: 'lsh',
      step: 'Stage 01',
      name: 'Spot Copy-Paste Scripts',
      model: 'MinHash LSH',
      inputVolume: `${trainedSummary.totalRecords.toLocaleString()} posts`,
      outputSummary: `${trainedSummary.quarantinedBotRecords.toLocaleString()} flagged`,
      explanation:
        'Flags identical attack messages pasted across dozens of WhatsApp groups within minutes.',
      whyEffective:
        'Exposes coordinated smear scripts instantly before they fool your campaign strategists.',
    },
    {
      id: 'labse',
      step: 'Stage 02',
      name: 'Match Translated Clones',
      model: 'LaBSE Multilingual Match',
      inputVolume: 'Cross-language',
      outputSummary: '0.89+ script match',
      explanation:
        'Catches the same paid talking point even when translated between English, Swahili, and local languages.',
      whyEffective:
        'Prevents paid bot operators from hiding behind quick Swahili or vernacular translations.',
    },
    {
      id: 'rgat',
      step: 'Stage 03',
      name: 'Map Bot Rings',
      model: 'HTGNN (RGAT)',
      inputVolume: `${constituency.trollClusters.length} bot rings`,
      outputSummary: '0.94 bot confidence',
      explanation:
        'Detects coordinated accounts posting in unnatural 00:00–04:00 AM surges.',
      whyEffective:
        'Proves mathematically which negative spikes are hired bots versus genuine daytime voters.',
    },
    {
      id: 'quarantine',
      step: 'Stage 04',
      name: 'Clean Your Polling',
      model: 'Quarantine Gate',
      inputVolume: `${trainedSummary.organicRecords.toLocaleString()} real voters`,
      outputSummary: `${netRecoveryPts >= 0 ? '+' : ''}${netRecoveryPts.toFixed(1)} pts restored`,
      explanation:
        'Removes fake bot noise from your polling averages so you see real voter support.',
      whyEffective:
        'Restores your true baseline and keeps campaign resources focused on undecided households.',
    },
  ];

  // Organic + synchronized cluster coordinates for deterministic network SVG
  const organicNodes = [
    { x: 90, y: 70 },
    { x: 140, y: 120 },
    { x: 80, y: 170 },
    { x: 185, y: 80 },
    { x: 200, y: 165 },
    { x: 135, y: 205 },
    { x: 245, y: 125 },
  ];

  const botRings = [
    { cx: 400, cy: 76, label: constituency.trollClusters[0]?.clusterName.split(' ')[1] ?? 'Alpha-04' },
    { cx: 470, cy: 168, label: constituency.trollClusters[1]?.clusterName.split(' ')[1] ?? 'Beta-11' },
    { cx: 350, cy: 185, label: constituency.trollClusters[2]?.clusterName.split(' ')[1] ?? 'Gamma-02' },
  ];

  return (
    <div className="space-y-8">
      <ConceptPipelineBanner
        moduleIndex="05. Bot & Paid Attack Filter"
        title="Separate Real Voter Anger From Paid Opponent Bot Rings"
        plainEnglishConcept="Rivals hire coordinated WhatsApp and social media groups to flood local feeds overnight with identical attack scripts. This tool spots those fake clusters and removes them from your support numbers."
        whyItMatters="Prevents your campaign from panicking or wasting money answering fake online attacks while showing your true standing among real voters."
        keyMetricLabel="Fake Bot Posts Removed"
        keyMetricValue={trainedSummary.quarantinedBotRecords.toLocaleString()}
        keyMetricSub={`${trainedSummary.organicRecords.toLocaleString()} real voters kept · +${Math.abs(netRecoveryPts).toFixed(1)} pts recovered`}
        stages={stages}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 shadow-xs">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quarantined Bot Messages</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-red-700 dark:text-red-400">
            {trainedSummary.quarantinedBotRecords.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Out of {trainedSummary.totalRecords.toLocaleString()} ingested rows
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Organic Verified Corpus</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {trainedSummary.organicRecords.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Passed HTGNN + MinHash LSH gate
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">De-Biased Approval</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {trollNeutralized ? `${trainedSummary.overallTrollAdjustedPct.toFixed(1)}%` : `${trainedSummary.overallMrpApprovalPct.toFixed(1)}%`}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Distortion delta: {netRecoveryPts >= 0 ? '+' : ''}{netRecoveryPts.toFixed(1)} pts
          </p>
        </div>
        <div className="p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pipeline Integrity Filter</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {trollNeutralized ? 'Neutralization Active' : 'Raw Unfiltered Graph'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTroll}
            className={`mt-2 w-full py-2 px-3 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              trollNeutralized
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                : 'bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white border-transparent'
            }`}
          >
            {trollNeutralized ? 'Restore Raw Bot Signal' : 'Neutralize Troll Clusters'}
          </button>
        </div>
      </div>

      {/* 24-Hour Temporal Bot Burst Chart */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              24-Hour Posting Cadence: Organic Citizens vs. Synchronized Bot Surges
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribution of all {trainedSummary.totalRecords.toLocaleString()} records by East Africa Time (EAT) hour
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 dark:bg-blue-500 inline-block" />
              <span>Organic Traffic</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600 dark:bg-red-500 inline-block" />
              <span>Bot Ring Burst (00:00–04:00 EAT)</span>
            </span>
          </div>
        </div>

        <div className="mt-5 flex items-end gap-1.5 h-36 pt-4">
          {trainedSummary.hourlyBotBurst.map((h) => {
            const orgPct = (h.organicCount / maxHourly) * 100;
            const botPct = (h.botCount / maxHourly) * 100;
            return (
              <div key={h.hour} className="flex-1 flex flex-col items-center h-full justify-end group">
                <div className="w-full flex flex-col justify-end h-full gap-0.5">
                  {h.botCount > 0 && (
                    <div
                      className={`w-full bg-red-600 dark:bg-red-500 rounded-t-xs transition-opacity ${
                        trollNeutralized ? 'opacity-25' : 'opacity-95'
                      }`}
                      style={{ height: `${Math.max(3, botPct)}%` }}
                      title={`${String(h.hour).padStart(2, '0')}:00 EAT — ${h.botCount.toLocaleString()} bot posts`}
                    />
                  )}
                  {h.organicCount > 0 && (
                    <div
                      className="w-full bg-blue-700 dark:bg-blue-500 rounded-t-xs"
                      style={{ height: `${Math.max(3, orgPct)}%` }}
                      title={`${String(h.hour).padStart(2, '0')}:00 EAT — ${h.organicCount.toLocaleString()} organic posts`}
                    />
                  )}
                </div>
                <span className="mt-1.5 text-[10px] font-mono tabular-nums text-slate-400">
                  {h.hour % 3 === 0 ? `${String(h.hour).padStart(2, '0')}` : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: HTGNN Topology Graph + Cluster Script Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              HTGNN Coordinated Information Topology
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Organic citizen discussions vs. dense MinHash-LSH WhatsApp script amplification rings
            </p>
          </div>

          <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-950/50 p-3">
            <svg viewBox="0 0 560 250" className="w-full h-auto select-none">
              <text x={150} y={22} textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium">
                Organic Civic Mesh (Retained)
              </text>
              <text x={420} y={22} textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium">
                {trollNeutralized ? 'Coordinated Rings (Quarantined)' : 'Coordinated Rings (Active Distortion)'}
              </text>

              {organicNodes.map((n, i) => {
                const next = organicNodes[(i + 1) % organicNodes.length];
                return (
                  <line
                    key={`oe-${i}`}
                    x1={n.x}
                    y1={n.y}
                    x2={next.x}
                    y2={next.y}
                    className="stroke-slate-300 dark:stroke-slate-700"
                    strokeWidth={1.2}
                  />
                );
              })}
              <line x1={90} y1={70} x2={245} y2={125} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth={1.2} />
              <line x1={140} y1={120} x2={185} y2={80} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth={1.2} />

              {organicNodes.map((n, i) => (
                <circle
                  key={`on-${i}`}
                  cx={n.x}
                  cy={n.y}
                  r={7}
                  className="fill-blue-700 dark:fill-blue-400 stroke-white dark:stroke-slate-900"
                  strokeWidth={2}
                />
              ))}

              {botRings.slice(0, Math.max(1, constituency.trollClusters.length)).map((ring, rIdx) => {
                const satellites = Array.from({ length: 6 }, (_, sIdx) => {
                  const angle = (sIdx / 6) * Math.PI * 2;
                  return {
                    x: ring.cx + Math.cos(angle) * 34,
                    y: ring.cy + Math.sin(angle) * 34,
                  };
                });
                const cluster = constituency.trollClusters[rIdx];
                const isSelected = cluster?.id === selectedCluster?.id;
                const opacityClass = trollNeutralized ? 'opacity-25' : 'opacity-100';

                return (
                  <g
                    key={ring.label}
                    onClick={() => cluster && setSelectedClusterId(cluster.id)}
                    className={`cursor-pointer transition-opacity ${opacityClass}`}
                  >
                    {satellites.map((sat, sIdx) => (
                      <line
                        key={sIdx}
                        x1={ring.cx}
                        y1={ring.cy}
                        x2={sat.x}
                        y2={sat.y}
                        className="stroke-red-500/70"
                        strokeWidth={1.3}
                      />
                    ))}
                    {satellites.map((sat, sIdx) => (
                      <circle key={`sat-${sIdx}`} cx={sat.x} cy={sat.y} r={4.5} className="fill-red-600 dark:fill-red-400" />
                    ))}
                    <circle
                      cx={ring.cx}
                      cy={ring.cy}
                      r={13}
                      className={
                        isSelected
                          ? 'fill-red-700 dark:fill-red-500 stroke-slate-900 dark:stroke-white'
                          : 'fill-red-600 dark:fill-red-500 stroke-white dark:stroke-slate-900'
                      }
                      strokeWidth={2}
                    />
                    <text x={ring.cx} y={ring.cy + 52} textAnchor="middle" className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono">
                      {ring.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Cluster Details & WhatsApp Copy-Paste Evidence */}
        <div className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 shadow-xs">
          <div className="p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Synchronized Script Clusters
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any ring to inspect MinHash-LSH fingerprint, LaBSE cross-lingual match, and sentiment skew
            </p>
          </div>

          {constituency.trollClusters.map((cluster) => {
            const isSelected = cluster.id === selectedCluster?.id;
            return (
              <div
                key={cluster.id}
                onClick={() => setSelectedClusterId(cluster.id)}
                className={`p-5 cursor-pointer transition-colors ${
                  isSelected ? 'bg-slate-50 dark:bg-slate-800/40' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {cluster.clusterName}
                  </p>
                  <span className="text-xs font-mono tabular-nums text-red-700 dark:text-red-400 font-semibold">
                    RGAT Anomaly: {cluster.rgatAnomalyScore.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {cluster.dominantNarrative}
                </p>
                <div className="mt-2.5 p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-xs text-slate-700 dark:text-slate-300">
                  {cluster.sampleScript}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>{cluster.lshSignature}</span>
                  <span>{cluster.nodeCount} nodes</span>
                  <span>{cluster.synchronizedPosts} posts</span>
                  <span>LaBSE sim: {cluster.labseCrossLingualMatch.toFixed(2)}</span>
                  <span>Skew: {cluster.sentimentSkewPts > 0 ? '+' : ''}{cluster.sentimentSkewPts.toFixed(1)} pts</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
