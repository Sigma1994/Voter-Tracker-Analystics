import React, { useEffect, useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import { TrainedPipelineSummary } from '../engine/civicAnalyticsEngine';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';

interface SpeechNlpModuleProps {
  constituency: ConstituencyProfile;
  trainedSummary: TrainedPipelineSummary;
}

export const SpeechNlpModule: React.FC<SpeechNlpModuleProps> = ({
  constituency,
  trainedSummary,
}) => {
  const [selectedUtteranceId, setSelectedUtteranceId] = useState<string>(constituency.speechSamples[0]?.id ?? '');
  const [segmentFilter, setSegmentFilter] = useState<string>('All');

  useEffect(() => {
    setSelectedUtteranceId(constituency.speechSamples[0]?.id ?? '');
    setSegmentFilter('All');
  }, [constituency]);

  const activeSample =
    constituency.speechSamples.find((u) => u.id === selectedUtteranceId) ?? constituency.speechSamples[0];

  const segments = ['All', ...Array.from(new Set(constituency.demographicSpans.map((d) => d.segment)))];
  const filteredSpans =
    segmentFilter === 'All'
      ? constituency.demographicSpans
      : constituency.demographicSpans.filter((d) => d.segment === segmentFilter);

  const stages: PipelineStage[] = [
    {
      id: 'paza',
      step: 'Stage 01',
      name: 'Translate Radio Call-Ins',
      model: 'Paza Whisper-v3-Turbo',
      inputVolume: 'Radio & Voice Notes',
      outputSummary: '6 Kenyan languages',
      explanation:
        'Transcribes and translates local radio call-ins and voice notes into clean English without losing street slang.',
      whyEffective:
        'Lets your campaign hear rural vernacular radio callers clearly without relying on second-hand summaries.',
    },
    {
      id: 'wavlm',
      step: 'Stage 02',
      name: 'Catch Sarcastic Anger',
      model: 'WavLM Prosody F0',
      inputVolume: `${trainedSummary.sarcasmFlipsDetected.toLocaleString()} flips`,
      outputSummary: 'False praise fixed',
      explanation:
        'Listens for mocking vocal tone on phrases like "highway" or "world-class" so hidden anger is never counted as support.',
      whyEffective:
        'Stops sarcastic jokes from inflating your approval score when voters are actually frustrated.',
    },
    {
      id: 'span-aste',
      step: 'Stage 03',
      name: 'Split Voter Groups',
      model: 'AfroXLMR-Large + Span-ASTE',
      inputVolume: `${trainedSummary.organicRecords.toLocaleString()} real voters`,
      outputSummary: '4 voter segments',
      explanation:
        'Separates what Market Traders praise (lights) from what Parents blame (clinic drug shortages) so neither deficit is hidden.',
      whyEffective:
        'Shows you exactly which group loves your work and which group needs a fast service fix to win back their votes.',
    },
    {
      id: 'conformal',
      step: 'Stage 04',
      name: '95% Confidence Bounds',
      model: 'Conformal Prediction',
      inputVolume: 'Calibrated α=0.05',
      outputSummary: 'Verified verdict',
      explanation:
        'Flags uncertain voter segments clearly so you know where opinions are split versus settled.',
      whyEffective:
        'Tells your team where minds are still undecided and open to persuasion before election week.',
    },
  ];

  // WavLM pitch contour SVG geometry
  const pW = 540;
  const pH = 160;
  const pad = { top: 18, right: 16, bottom: 28, left: 42 };
  const innerW = pW - pad.left - pad.right;
  const innerH = pH - pad.top - pad.bottom;

  const contour = activeSample?.pitchContour ?? [140, 145, 142, 138, 144];
  const minHz = 100;
  const maxHz = 200;
  const getX = (i: number) => pad.left + (i / Math.max(1, contour.length - 1)) * innerW;
  const getY = (hz: number) => pad.top + ((maxHz - hz) / (maxHz - minHz)) * innerH;

  return (
    <div className="space-y-8">
      <ConceptPipelineBanner
        moduleIndex="04. Radio Voice & Voter Group Split"
        title="Catch Sarcastic Voter Anger & See What Each Group Really Wants"
        plainEnglishConcept="Text tools often mistake sarcastic jokes for praise and lump all voters into one average. This page listens to vocal tone on radio call-ins to catch sarcasm and splits opinions between traders, parents, and youth."
        whyItMatters="Uncovers silent vote deficits in specific voter groups—showing which group you are winning and which group needs an immediate service fix."
        keyMetricLabel="Sarcasm Flips Caught"
        keyMetricValue={trainedSummary.sarcasmFlipsDetected.toLocaleString()}
        keyMetricSub={`Out of ${trainedSummary.totalRecords.toLocaleString()} voter records`}
        stages={stages}
      />

      {/* Top Split: Paza Whisper-v3-Turbo Transcript + WavLM Prosody Sarcasm Detector */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Acoustic Prosody & Sheng Sarcasm Inspector
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select a vernacular radio call-in or voice note to inspect WavLM F0 pitch triggers
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
            {constituency.speechSamples.map((sample) => {
              const isSelected = sample.id === activeSample?.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => setSelectedUtteranceId(sample.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {sample.ward} · {sample.channel}
                    </span>
                    <span className="font-mono tabular-nums">
                      {sample.languages.join(' / ')}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                    {sample.transcript}
                  </p>
                  <div className="mt-2 flex items-center gap-4 text-xs font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      Literal: {sample.literalPolarity > 0 ? '+' : ''}{sample.literalPolarity.toFixed(2)}
                    </span>
                    <span
                      className={
                        sample.wavlmSarcasmProb >= 0.7
                          ? 'text-amber-700 dark:text-amber-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      Sarcasm: {(sample.wavlmSarcasmProb * 100).toFixed(0)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeSample && (
            <div className="lg:col-span-7 space-y-4">
              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-slate-50/60 dark:bg-slate-950/40">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeSample.demographicSegment} · {activeSample.languages.join(' + ')}
                </p>
                <p className="mt-1.5 text-base font-medium text-slate-900 dark:text-slate-100">
                  {activeSample.transcript}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 italic">
                  Gloss: {activeSample.englishGloss}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    WavLM F0 Vocal Pitch Contour (Hz)
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {activeSample.sarcasmTriggers.join(' · ')}
                  </span>
                </div>
                <svg viewBox={`0 0 ${pW} ${pH}`} className="w-full h-auto border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-950">
                  {[120, 150, 180].map((hz) => (
                    <g key={hz}>
                      <line
                        x1={pad.left}
                        y1={getY(hz)}
                        x2={pW - pad.right}
                        y2={getY(hz)}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeDasharray="3 3"
                      />
                      <text x={pad.left - 8} y={getY(hz) + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                        {hz}Hz
                      </text>
                    </g>
                  ))}
                  <path
                    d={contour.map((hz, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)},${getY(hz).toFixed(1)}`).join(' ')}
                    fill="none"
                    className={
                      activeSample.wavlmSarcasmProb >= 0.7
                        ? 'stroke-amber-600 dark:stroke-amber-400'
                        : 'stroke-blue-700 dark:stroke-blue-400'
                    }
                    strokeWidth={2.2}
                  />
                  {contour.map((hz, i) => (
                    <g key={i}>
                      <circle
                        cx={getX(i)}
                        cy={getY(hz)}
                        r={3.5}
                        className={
                          activeSample.wavlmSarcasmProb >= 0.7 && hz >= 170
                            ? 'fill-red-600 stroke-white dark:stroke-slate-950'
                            : 'fill-slate-700 dark:fill-slate-300 stroke-white dark:stroke-slate-950'
                        }
                        strokeWidth={1.5}
                      />
                      <text x={getX(i)} y={pH - 8} textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">
                        t{i + 1}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="grid grid-cols-3 border border-slate-200 dark:border-slate-800 rounded-md divide-x divide-slate-200 dark:divide-slate-800 text-xs">
                <div className="p-3">
                  <p className="text-slate-500 dark:text-slate-400">Text-Only Polarity</p>
                  <p className="mt-1 text-base font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    {activeSample.literalPolarity > 0 ? '+' : ''}{activeSample.literalPolarity.toFixed(2)}
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-slate-500 dark:text-slate-400">WavLM Sarcasm Score</p>
                  <p className="mt-1 text-base font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                    {(activeSample.wavlmSarcasmProb * 100).toFixed(0)}%
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-slate-500 dark:text-slate-400">Corrected Polarity</p>
                  <p
                    className={`mt-1 text-base font-mono tabular-nums font-semibold ${
                      activeSample.correctedPolarity < 0
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {activeSample.correctedPolarity > 0 ? '+' : ''}{activeSample.correctedPolarity.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Trained 24k Demographic Sarcasm Gap Chart */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Trained Demographic Sentiment Gap (Naive Text vs. Sarcasm-Corrected)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Computed across {trainedSummary.totalRecords.toLocaleString()} multi-lingual observations
          </p>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5">
          {trainedSummary.demographicBreakdown.map((demo) => (
            <div key={demo.segment} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{demo.segment}</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  N = {demo.n.toLocaleString()}
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div>
                  <div className="flex justify-between mb-1 text-slate-500 dark:text-slate-400">
                    <span>Naive Text Positive %</span>
                    <span className="font-mono tabular-nums">{demo.rawPositivePct.toFixed(1)}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                    <div className="h-full bg-slate-400" style={{ width: `${demo.rawPositivePct}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-200 font-medium">
                    <span>Sarcasm-Corrected Positive %</span>
                    <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">{demo.sarcasmCorrectedPct.toFixed(1)}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                    <div className="h-full bg-blue-700 dark:bg-blue-500" style={{ width: `${demo.sarcasmCorrectedPct}%` }} />
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Top topic: {demo.topSector} · Mandate: {demo.blameOwner}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom: Discriminative Deep NLP Split-Demographic Span-ASTE Matrix */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Split-Demographic Span-ASTE & Conformal Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              AfroXLMR-Large, SSEGCN, and Span-ASTE extracting divergent blame vs. credit across demographic groups
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            {segments.map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter(seg)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  segmentFilter === seg
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {seg}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-4">Demographic Segment</th>
                <th className="py-2.5 px-4">Target Aspect</th>
                <th className="py-2.5 px-4">Extracted Opinion Span</th>
                <th className="py-2.5 px-3">Sentiment</th>
                <th className="py-2.5 px-4">Causal Attribution</th>
                <th className="py-2.5 px-3">Conformal Set</th>
                <th className="py-2.5 px-4 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredSpans.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.segment}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{row.aspect}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">{row.opinionTerm}</td>
                  <td className="py-3.5 px-3 font-semibold whitespace-nowrap">
                    <span
                      className={
                        row.sentiment === 'Positive'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : row.sentiment === 'Negative'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {row.sentiment}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{row.blameTarget}</td>
                  <td className="py-3.5 px-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {row.conformalCoverage}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {row.sampleSharePct}%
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
