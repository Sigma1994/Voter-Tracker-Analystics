import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';

export interface PipelineStage {
  id: string;
  step: string;
  name: string;
  model: string;
  inputVolume: string;
  outputSummary: string;
  explanation: string;
  whyEffective?: string;
}

interface ConceptPipelineBannerProps {
  moduleIndex: string;
  title: string;
  plainEnglishConcept: string;
  whyItMatters: string;
  keyMetricLabel: string;
  keyMetricValue: string;
  keyMetricSub: string;
  stages: PipelineStage[];
}

export const ConceptPipelineBanner: React.FC<ConceptPipelineBannerProps> = ({
  moduleIndex,
  title,
  plainEnglishConcept,
  whyItMatters,
  keyMetricLabel,
  keyMetricValue,
  keyMetricSub,
  stages,
}) => {
  const [selectedStageId, setSelectedStageId] = useState<string>(stages[0]?.id ?? '');
  const [showAllSteps, setShowAllSteps] = useState<boolean>(false);

  const activeStage = stages.find((s) => s.id === selectedStageId) ?? stages[0];

  return (
    <section className="rounded-xl bg-slate-900 text-slate-100 border border-slate-800 overflow-hidden shadow-sm">
      {/* Top Executive Concept Header */}
      <div className="p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start border-b border-slate-800">
        <div className="lg:col-span-8 space-y-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-blue-300">
            <span>{moduleIndex}</span>
            <span aria-hidden="true">·</span>
            <span>Step-by-Step Model & Impact</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed max-w-3xl">
            {plainEnglishConcept}
          </p>
          <p className="text-xs text-slate-400 leading-relaxed max-w-3xl pt-0.5">
            <strong className="text-emerald-300 font-medium">How This Wins Votes:</strong> {whyItMatters}
          </p>
        </div>

        <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col justify-between lg:items-end gap-4">
          <div className="lg:text-right">
            <p className="text-xs text-slate-400">{keyMetricLabel}</p>
            <p className="mt-1 text-3xl font-mono tabular-nums font-bold text-white">
              {keyMetricValue}
            </p>
            <p className="mt-0.5 text-xs font-mono tabular-nums text-emerald-400">
              {keyMetricSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllSteps((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-300 hover:text-white transition-colors self-start lg:self-end"
          >
            <span>{showAllSteps ? 'Collapse Full Step Guide' : 'Read All Steps Side-by-Side'}</span>
            {showAllSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Interactive Visual Pipeline Flow */}
      <div className="p-5 sm:p-6 bg-slate-950/60">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-medium text-slate-400">
            Step-by-Step Pipeline — click any step to see how it works and why it helps your campaign
          </p>
          <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
            {stages.length} Sequential Steps
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {stages.map((stage, idx) => {
            const isSelected = stage.id === activeStage?.id;
            return (
              <div key={stage.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`flex-1 text-left p-3.5 rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-blue-950/75 border-blue-500/80 text-white'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className={isSelected ? 'text-blue-300 font-semibold' : 'text-slate-400'}>
                      {stage.step}
                    </span>
                    <span className="text-slate-400 tabular-nums">{stage.inputVolume}</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-white">
                    {stage.name}
                  </p>
                  <p className="mt-0.5 text-[11px] font-mono text-blue-300/90 truncate">
                    {stage.model}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-400 truncate">
                    {stage.outputSummary}
                  </p>
                </button>
                {idx < stages.length - 1 && (
                  <div className="hidden xl:flex items-center text-slate-600 shrink-0" aria-hidden="true">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!showAllSteps && activeStage && (
          <div className="mt-4 pt-4 border-t border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-300 leading-relaxed space-y-1">
              <p>
                <span className="font-semibold text-white">{activeStage.step}. {activeStage.name} ({activeStage.model}): </span>
                {activeStage.explanation}
              </p>
              {activeStage.whyEffective && (
                <p className="text-emerald-300/90">
                  <span className="font-medium">Why it is effective:</span> {activeStage.whyEffective}
                </p>
              )}
            </div>
            <span className="font-mono text-[11px] text-emerald-400 whitespace-nowrap shrink-0">
              Result: {activeStage.outputSummary}
            </span>
          </div>
        )}

        {showAllSteps && (
          <div className="mt-4 pt-4 border-t border-slate-800/90 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {stages.map((st) => (
              <div key={st.id} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1">
                <p className="font-semibold text-white">
                  {st.step}: {st.name} <span className="font-mono text-blue-300 font-normal">({st.model})</span>
                </p>
                <p className="text-slate-300 leading-relaxed">{st.explanation}</p>
                {st.whyEffective && (
                  <p className="text-emerald-300/90">
                    <strong>Effectiveness:</strong> {st.whyEffective}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
