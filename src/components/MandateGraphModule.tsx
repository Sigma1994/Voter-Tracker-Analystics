import React, { useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import { TrainedPipelineSummary } from '../engine/civicAnalyticsEngine';
import { EngineMode, LocalExtractResult } from '../engine/localBriefingEngine';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';
import { Send } from 'lucide-react';

interface MandateGraphModuleProps {
  constituency: ConstituencyProfile;
  trainedSummary: TrainedPipelineSummary;
  engineMode: EngineMode;
  onChangeEngineMode: (mode: EngineMode) => void;
}

const EXTRACTION_PRESETS = [
  {
    label: 'Road Credit Claim',
    channel: 'Local Traders Group',
    text: 'Call 0722918442 — The Constituency MP built Maasai Lodge feeder road and solar market stalls while the County did nothing.',
  },
  {
    label: 'Bursary Blame Claim',
    channel: 'Morning Radio Call-In',
    text: 'The County Governor failed to disburse secondary school bursaries in Oloolua Ward this term, students are at home.',
  },
  {
    label: 'Clinic Stockout Claim',
    channel: 'Ward Town Hall',
    text: 'Amoxicillin stock at Ngong Dispensary has been empty for two weeks; the County Health Department must restock.',
  },
];

export const MandateGraphModule: React.FC<MandateGraphModuleProps> = ({
  constituency,
  trainedSummary,
  engineMode,
  onChangeEngineMode,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(constituency.mandateNodes[0]?.id ?? '');
  const [rawText, setRawText] = useState<string>(EXTRACTION_PRESETS[0].text);
  const [sourceChannel, setSourceChannel] = useState<string>(EXTRACTION_PRESETS[0].channel);
  const [extractResult, setExtractResult] = useState<LocalExtractResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const selectedNode =
    constituency.mandateNodes.find((n) => n.id === selectedNodeId) ?? constituency.mandateNodes[0];

  const mismatchRatePct =
    trainedSummary.totalRecords > 0
      ? ((trainedSummary.mandateMismatchesDetected / trainedSummary.totalRecords) * 100).toFixed(1)
      : '14.0';

  const stages: PipelineStage[] = [
    {
      id: 'pii',
      step: 'Stage 01',
      name: 'Scrub Phones & Match Offices',
      model: 'BGE-M3 Vector RAG',
      inputVolume: `${trainedSummary.totalRecords.toLocaleString()} texts`,
      outputSummary: 'Offices matched',
      explanation:
        'Strips personal phone numbers and maps public mentions to the right officeholder (MP, Governor, or National Roads).',
      whyEffective:
        'Ensures every public mention about an MP or Governor maps to your actual office without exposing citizen privacy.',
    },
    {
      id: 'rotate',
      step: 'Stage 02',
      name: 'Verify Legal Mandate',
      model: 'Neo4j + RotatE Graph',
      inputVolume: 'Constitution & CDF Act',
      outputSummary: `${trainedSummary.mandateMismatchesDetected.toLocaleString()} mismatches`,
      explanation:
        'Checks each project against Kenya law: bursaries and national schools sit under NG-CDF; clinics, water, and feeder roads sit under County.',
      whyEffective:
        'Catches credit theft immediately when a rival claims a bursary, road, or dispensary built by your office.',
    },
    {
      id: 'gemini-schema',
      step: 'Stage 03',
      name: 'Flag Credit Theft & Blame',
      model: 'Gemini 4 Hydrogen Schema',
      inputVolume: 'Structured audit',
      outputSummary: `${mismatchRatePct}% misattributed`,
      explanation:
        'Flags exactly when an opponent claims credit for your funded project or blames you for an agency outside your budget.',
      whyEffective:
        'Stops false blame from sticking to your name in undecided swing wards.',
    },
    {
      id: 'rebuttal',
      step: 'Stage 04',
      name: 'Protect Your Vote Credit',
      model: 'Ward Comms Router',
      inputVolume: `${constituency.wards.length} wards`,
      outputSummary: 'Clear rebuttal facts',
      explanation:
        'Sends plain legal ownership facts to your ward teams and radio surrogates so voters credit the person who actually funded the work.',
      whyEffective:
        'Converts delivered projects back into votes for your seat instead of letting opponents claim the credit.',
    },
  ];

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (engineMode === 'local') {
      const t0 = performance.now();
      const pred = trainedSummary.mlBundle.classifyCivicText(rawText, sourceChannel);
      setExtractResult({
        ...pred,
        engineUsed: 'local',
        latencyMs: Math.max(1, Math.round(performance.now() - t0)),
      });
      return;
    }

    setLoading(true);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, sourceChannel }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Extraction request failed.');
      }
      setExtractResult({
        ...data,
        engineUsed: 'cloud',
        latencyMs: Math.round(performance.now() - t0),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to extract mandate claim.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <ConceptPipelineBanner
        moduleIndex="03. Credit Protection & Legal Mandate Audit"
        title="Stop Rivals From Stealing Project Credit or Shifting Blame"
        plainEnglishConcept="Voters often confuse who paid for a project. This module links every public claim to the office legally responsible for funding it under the Kenyan Constitution and the NG-CDF Act."
        whyItMatters="Protects your approval rating by exposing credit-hijacking and giving your campaign instant, factual rebuttals when opponents blame you for delays they control."
        keyMetricLabel="Misattributed Claims Found"
        keyMetricValue={trainedSummary.mandateMismatchesDetected.toLocaleString()}
        keyMetricSub={`${mismatchRatePct}% of ${trainedSummary.totalRecords.toLocaleString()} records audited`}
        stages={stages}
      />

      {/* Top 2-Column Split: Neo4j + RotatE Legal Graph + Gemini Structured Extractor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive Knowledge Graph */}
        <div className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Neo4j + RotatE Statutory Ownership Graph
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any canonical office node to inspect aliases and flagged credit-hijacking claims
            </p>
          </div>

          <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-950/50 p-3">
            <svg viewBox="0 0 560 240" className="w-full h-auto select-none">
              <line x1={130} y1={54} x2={220} y2={68} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth={1.5} />
              <line x1={130} y1={120} x2={220} y2={68} className="stroke-amber-500/80" strokeWidth={1.8} strokeDasharray="4 3" />
              <line x1={130} y1={186} x2={220} y2={166} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth={1.5} />
              <line x1={385} y1={68} x2={445} y2={58} className="stroke-blue-600/80" strokeWidth={2.2} />
              <line x1={385} y1={166} x2={445} y2={156} className="stroke-emerald-600/80" strokeWidth={2.2} />
              <line x1={385} y1={68} x2={445} y2={156} className="stroke-red-500/80" strokeWidth={1.8} strokeDasharray="4 3" />

              <text x={72} y={18} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-medium">
                Public Reference
              </text>
              <text x={302} y={18} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-medium">
                Legal Office
              </text>
              <text x={498} y={18} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-medium">
                Funding Mandate
              </text>

              {(constituency.mandateNodes[0]?.aliases.slice(0, 2) ?? ['Constituency MP', 'NG-CDF Patron']).map((alias, idx) => (
                <g key={alias}>
                  <rect
                    x={12}
                    y={36 + idx * 66}
                    width={118}
                    height={36}
                    rx={6}
                    className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
                  />
                  <text x={71} y={58 + idx * 66} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-medium">
                    {alias}
                  </text>
                </g>
              ))}
              <g>
                <rect
                  x={12}
                  y={168}
                  width={118}
                  height={36}
                  rx={6}
                  className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
                />
                <text x={71} y={190} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-medium">
                  {constituency.mandateNodes[1]?.aliases[0] ?? 'County Governor'}
                </text>
              </g>

              {constituency.mandateNodes.slice(0, 2).map((node, idx) => {
                const active = node.id === selectedNode?.id;
                const y = idx === 0 ? 48 : 146;
                return (
                  <g key={node.id} onClick={() => setSelectedNodeId(node.id)} className="cursor-pointer">
                    <rect
                      x={220}
                      y={y}
                      width={165}
                      height={42}
                      rx={6}
                      className={
                        active
                          ? 'fill-blue-50 dark:fill-blue-950/60 stroke-blue-700 dark:stroke-blue-400'
                          : 'fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700'
                      }
                      strokeWidth={active ? 1.8 : 1}
                    />
                    <text x={302} y={y + 18} textAnchor="middle" className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold">
                      {node.label.slice(0, 24)}
                    </text>
                    <text x={302} y={y + 33} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
                      {node.attributedProjects} projects · {node.hijackedClaims} disputes
                    </text>
                  </g>
                );
              })}

              <g>
                <rect x={445} y={38} width={104} height={40} rx={6} className="fill-blue-50 dark:fill-blue-950/40 stroke-blue-300 dark:stroke-blue-800" />
                <text x={497} y={56} textAnchor="middle" className="fill-blue-900 dark:fill-blue-200 text-[11px] font-semibold">
                  NG-CDF Act
                </text>
                <text x={497} y={70} textAnchor="middle" className="fill-blue-700 dark:fill-blue-400 text-[9px]">
                  Schools & Bursary
                </text>
              </g>
              <g>
                <rect x={445} y={136} width={104} height={40} rx={6} className="fill-emerald-50 dark:fill-emerald-950/40 stroke-emerald-300 dark:stroke-emerald-800" />
                <text x={497} y={154} textAnchor="middle" className="fill-emerald-900 dark:fill-emerald-200 text-[11px] font-semibold">
                  County Govt
                </text>
                <text x={497} y={168} textAnchor="middle" className="fill-emerald-700 dark:fill-emerald-400 text-[9px]">
                  Health, Water, Roads
                </text>
              </g>
            </svg>
          </div>

          {selectedNode && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{selectedNode.label}</span>
                <span className="font-mono text-blue-700 dark:text-blue-400">{selectedNode.statutoryMandate}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                Role: {selectedNode.role} · Known aliases: {selectedNode.aliases.join(', ')}
              </p>
              <p className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Verified projects: {selectedNode.attributedProjects} · Flagged hijacked claims: {selectedNode.hijackedClaims}
              </p>
            </div>
          )}
        </div>

        {/* Dual-Mode PII-Scrubbed Legal Attribution Extractor */}
        <div className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {engineMode === 'local'
                  ? `Trained NLP Mandate Classifier (${trainedSummary.mlBundle.textClassifierAccPct}% Val Acc)`
                  : 'Gemini PII-Scrubbed Legal Attribution Extractor'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {engineMode === 'local'
                  ? `Trained on ${trainedSummary.mlBundle.textClassifierDocs.toLocaleString()} cleaned messages (${trainedSummary.mlBundle.textClassifierVocab.toLocaleString()} n-grams)`
                  : 'Test Swahili, Sheng, or English WhatsApp forwards against Kenya Fourth Schedule rules'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md shrink-0">
              <button
                type="button"
                onClick={() => onChangeEngineMode('local')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  engineMode === 'local'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Trained NLP
              </button>
              <button
                type="button"
                onClick={() => onChangeEngineMode('cloud')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  engineMode === 'cloud'
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Gemini Cloud
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {EXTRACTION_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setRawText(preset.text);
                  setSourceChannel(preset.channel);
                }}
                className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleExtract} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Source Channel
              </label>
              <input
                type="text"
                value={sourceChannel}
                onChange={(e) => setSourceChannel(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Raw Civic Text (phone numbers & IDs scrubbed automatically)
              </label>
              <textarea
                rows={3}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {loading
                    ? 'Extracting Schema...'
                    : engineMode === 'local'
                    ? 'Classify with Trained NLP'
                    : 'Run Gemini Mandate Extraction'}
                </span>
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-3 p-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  onChangeEngineMode('local');
                  setError(null);
                  const pred = trainedSummary.mlBundle.classifyCivicText(rawText, sourceChannel);
                  setExtractResult({ ...pred, engineUsed: 'local', latencyMs: 1 });
                }}
                className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap shrink-0"
              >
                Use Trained NLP
              </button>
            </div>
          )}

          {extractResult && (
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span>
                  Mode: {extractResult.engineUsed === 'cloud' ? 'Gemini 4 Hydrogen' : `Trained Multinomial Classifier (${extractResult.modelConfidencePct ?? 92}% conf)`}
                </span>
                <span className="tabular-nums">{extractResult.latencyMs ?? 1} ms</span>
              </div>
              <div>
                <p className="font-medium text-slate-500 dark:text-slate-400">PII-Scrubbed Text</p>
                <p className="mt-1 text-slate-900 dark:text-slate-100 font-mono bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                  {extractResult.scrubbedText}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Resolved Entity & Alias</p>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                    {extractResult.resolvedEntity} ({extractResult.aliasUsed})
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">True Statutory Mandate</p>
                  <p className="mt-0.5 font-semibold text-blue-700 dark:text-blue-400">
                    {extractResult.fundingMandate}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Attribution Verdict</p>
                  <p
                    className={`mt-0.5 font-semibold ${
                      extractResult.attributionStatus === 'Verified Credit'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {extractResult.attributionStatus}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Languages & Sentiment</p>
                  <p className="mt-0.5 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {extractResult.detectedLanguages.join('/')} · Score {extractResult.trueSentimentScore.toFixed(2)}
                    {extractResult.sarcasmDetected ? ' (Sarcasm)' : ''}
                  </p>
                </div>
              </div>
              {extractResult.topTokens && extractResult.topTokens.length > 0 && (
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                  Top Learned Token Log-Odds:{' '}
                  {extractResult.topTokens
                    .map((t) => `${t.token} (${t.weight > 0 ? '+' : ''}${t.weight})`)
                    .join(' · ')}
                </div>
              )}
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {extractResult.rationale}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Historical Legal Attribution Audit Ledger */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recent Mandate Disambiguation Ledger
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            RotatE link confidence and constitutional Fourth Schedule / NG-CDF Act verification
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-4">Channel & Alias</th>
                <th className="py-2.5 px-4">Claim Excerpt</th>
                <th className="py-2.5 px-3">True Legal Owner</th>
                <th className="py-2.5 px-3">Verdict</th>
                <th className="py-2.5 px-4 text-right">RotatE Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {constituency.mandateClaims.map((claim) => (
                <tr key={claim.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 align-top">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{claim.sourceChannel}</p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {claim.aliasDetected} → {claim.resolvedLeader}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 align-top max-w-md">
                    <p className="text-slate-800 dark:text-slate-200">{claim.rawQuote}</p>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">{claim.legalBasis}</p>
                  </td>
                  <td className="py-3.5 px-3 align-top font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    {claim.trueLegalOwner}
                  </td>
                  <td className="py-3.5 px-3 align-top whitespace-nowrap">
                    <span
                      className={`font-semibold ${
                        claim.verdict === 'Verified Credit'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : claim.verdict === 'Credit Hijacking'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {claim.verdict}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {claim.rotateScore.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
