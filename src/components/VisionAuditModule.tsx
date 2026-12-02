import React, { useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import { auditVisionLocal, EngineMode, LocalVisionAuditResult } from '../engine/localBriefingEngine';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';
import { Camera, Upload } from 'lucide-react';

interface VisionAuditModuleProps {
  constituency: ConstituencyProfile;
  engineMode: EngineMode;
  onChangeEngineMode: (mode: EngineMode) => void;
}

const SATELLITE_BEFORE_SRC = '/src/assets/images/satellite_before_road_1796216338172.jpg';
const SATELLITE_AFTER_SRC = '/src/assets/images/satellite_after_road_1796216337230.jpg';
const CLINIC_STOCKOUT_SRC = '/src/assets/images/field_clinic_stockout_1796216337040.jpg';

export const VisionAuditModule: React.FC<VisionAuditModuleProps> = ({
  constituency,
  engineMode,
  onChangeEngineMode,
}) => {
  const [wipePercent, setWipePercent] = useState<number>(52);
  const [showSegMask, setShowSegMask] = useState<boolean>(true);
  const [beforeImgErr, setBeforeImgErr] = useState<boolean>(false);
  const [afterImgErr, setAfterImgErr] = useState<boolean>(false);
  const [fieldImgErr, setFieldImgErr] = useState<boolean>(false);

  const [selectedPreset, setSelectedPreset] = useState<'field_clinic_stockout' | 'satellite_after_road' | 'custom'>(
    'field_clinic_stockout'
  );
  const [customPreviewUrl, setCustomPreviewUrl] = useState<string | null>(null);
  const [customBase64, setCustomBase64] = useState<string | null>(null);
  const [customMime, setCustomMime] = useState<string>('image/jpeg');
  const [claimInput, setClaimInput] = useState<string>(
    'Dispensary pharmacy restocked to 95% essential antibiotic capacity for Q4.'
  );
  const [wardInput, setWardInput] = useState<string>(constituency.wards[1]?.name ?? constituency.wards[0]?.name ?? 'Ngong');

  const [auditResult, setAuditResult] = useState<LocalVisionAuditResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const primaryAudit = constituency.satelliteAudits[0];

  const stages: PipelineStage[] = [
    {
      id: 'ortho',
      step: 'Stage 01',
      name: 'Before / After Satellite',
      model: 'Aerial Alignment',
      inputVolume: 'T0 vs. T1 photos',
      outputSummary: 'Exact site match',
      explanation:
        'Lines up before-and-after satellite photos of the exact road or market site you paid for.',
      whyEffective:
        'Gives undeniable visual proof of infrastructure delivered when opponents claim nothing was built.',
    },
    {
      id: 'segformer',
      step: 'Stage 02',
      name: 'Measure Built Asphalt & Roofs',
      model: 'Siamese SegFormer',
      inputVolume: `${primaryAudit?.pavedAreaSqm.toLocaleString() ?? '14,820'} m² tarmac`,
      outputSummary: `${primaryAudit?.segformerVerifiedPct ?? 92}% verified`,
      explanation:
        'Measures square meters of laid tarmac, drainage, and market roofing so contractors cannot pad completion reports.',
      whyEffective:
        'Catches stalled contractors early so you force completion before voters blame you for muddy roads.',
    },
    {
      id: 'vlm',
      step: 'Stage 03',
      name: 'Inspect Clinic Stock Photos',
      model: 'Gemini Vision Audit',
      inputVolume: 'Site & shelf photos',
      outputSummary: 'Stockout check',
      explanation:
        'Checks ground photos of clinic shelves and boreholes to confirm supplies actually reached voters.',
      whyEffective:
        'Verifies real service availability—because empty drug shelves wipe out clinic goodwill overnight.',
    },
    {
      id: 'audit-verdict',
      step: 'Stage 04',
      name: 'Flag Gaps Before You Tour',
      model: 'Claim Verification',
      inputVolume: 'Claim vs. Reality',
      outputSummary: 'Audit report ready',
      explanation:
        'Alerts you immediately if a clinic is empty or a road is unfinished before you schedule a public launch.',
      whyEffective:
        'Protects your credibility on the campaign trail and lets you restock clinics before voters speak.',
    },
  ];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPreviewUrl(reader.result);
        setCustomBase64(reader.result);
        setSelectedPreset('custom');
      }
    };
    reader.readAsDataURL(file);
  };

  const runVisionAudit = async () => {
    setError(null);

    if (engineMode === 'local') {
      const localAudit = auditVisionLocal(selectedPreset, claimInput, wardInput, constituency);
      setAuditResult(localAudit);
      return;
    }

    setLoading(true);
    const t0 = performance.now();
    try {
      const payload =
        selectedPreset === 'custom' && customBase64
          ? { imageBase64: customBase64, mimeType: customMime, projectClaim: claimInput, ward: wardInput }
          : { presetAsset: selectedPreset === 'custom' ? 'field_clinic_stockout' : selectedPreset, projectClaim: claimInput, ward: wardInput };

      const res = await fetch('/api/vision-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Vision audit failed.');
      }
      setAuditResult({
        ...data,
        engineUsed: 'cloud',
        latencyMs: Math.round(performance.now() - t0),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete Gemini Vision audit.');
    } finally {
      setLoading(false);
    }
  };

  const activePreviewSrc =
    selectedPreset === 'custom' && customPreviewUrl
      ? customPreviewUrl
      : selectedPreset === 'satellite_after_road'
      ? SATELLITE_AFTER_SRC
      : CLINIC_STOCKOUT_SRC;

  return (
    <div className="space-y-8">
      <ConceptPipelineBanner
        moduleIndex="06. Satellite & Photo Project Verification"
        title="Verify Roads and Clinic Stocks Before Voters Hold You Responsible"
        plainEnglishConcept="Contractors can report 100% completion on paper while roads stay unpaved or clinic shelves sit empty. Satellite scans verify physical construction and Gemini Vision checks site photos for empty drug shelves."
        whyItMatters="Protects your public reputation—catching unfinished works and medicine shortages early so you fix them before voters punish you at the ballot."
        keyMetricLabel="Satellite Verified Delivery"
        keyMetricValue={`${primaryAudit?.segformerVerifiedPct ?? 92}%`}
        keyMetricSub={`${primaryAudit?.pavedAreaSqm.toLocaleString() ?? '14,820'} m² tarmac · ${primaryAudit?.roofFootprintSqm.toLocaleString() ?? '1,140'} m² solar roof`}
        stages={stages}
      />

      {/* Section 1: Siamese SegFormer Satellite Before / After Verification */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Siamese SegFormer Before / After Orthophoto Comparator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Drag the comparison wipe slider to inspect paved road & market shed construction masks
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSegMask((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showSegMask
                ? 'border-blue-600/40 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {showSegMask ? 'Hide SegFormer Mask' : 'Show SegFormer Mask'}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-3">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 select-none">
              {!afterImgErr ? (
                <img
                  src={SATELLITE_AFTER_SRC}
                  alt="Post-construction satellite view of paved road and solar market shed"
                  referrerPolicy="no-referrer"
                  onError={() => setAfterImgErr(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-200 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  Post-construction orthophoto preview unavailable
                </div>
              )}

              {showSegMask && (
                <svg
                  viewBox="0 0 400 300"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <polygon
                    points="0,285 150,210 275,140 400,15 400,45 290,155 168,228 24,300 0,300"
                    className="fill-emerald-500/30 stroke-emerald-400"
                    strokeWidth={1.5}
                  />
                  <polygon
                    points="88,125 142,108 164,158 110,175"
                    className="fill-blue-500/35 stroke-blue-300"
                    strokeWidth={1.5}
                  />
                </svg>
              )}

              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - wipePercent}% 0 0)` }}
              >
                {!beforeImgErr ? (
                  <img
                    src={SATELLITE_BEFORE_SRC}
                    alt="Pre-construction satellite view of unpaved murram corridor"
                    referrerPolicy="no-referrer"
                    onError={() => setBeforeImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-amber-950/30 text-xs text-slate-200">
                    Pre-construction orthophoto preview unavailable
                  </div>
                )}
              </div>

              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-md pointer-events-none"
                style={{ left: `${wipePercent}%` }}
              />

              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/75 text-white text-[11px] font-mono">
                Baseline T0 (Murram)
              </div>
              <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-black/75 text-white text-[11px] font-mono">
                Verified T1 (Tarmac + Market)
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="whitespace-nowrap">Comparison Wipe</span>
              <input
                type="range"
                min={5}
                max={95}
                value={wipePercent}
                onChange={(e) => setWipePercent(Number(e.target.value))}
                className="flex-1 accent-blue-700"
              />
              <span className="font-mono tabular-nums w-10 text-right">{wipePercent}%</span>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4">
            {primaryAudit && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800">
                <div className="p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {primaryAudit.ward} · {primaryAudit.mandateOwner}
                  </p>
                  <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {primaryAudit.projectTitle}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {primaryAudit.summary}
                  </p>
                </div>
                <div className="p-4 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Contractor Claimed</p>
                    <p className="mt-0.5 text-lg font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {primaryAudit.contractorClaimPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">SegFormer Verified</p>
                    <p className="mt-0.5 text-lg font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {primaryAudit.segformerVerifiedPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Paved Surface Delta</p>
                    <p className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {primaryAudit.pavedAreaSqm.toLocaleString()} m²
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Solar Roof Footprint</p>
                    <p className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {primaryAudit.roofFootprintSqm.toLocaleString()} m²
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-2 text-xs">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Ward Inspection Queue</p>
              {constituency.satelliteAudits.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-1.5 border-t border-slate-100 dark:border-slate-800/70">
                  <span className="text-slate-700 dark:text-slate-300 truncate">{item.projectTitle}</span>
                  <span
                    className={`font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                      item.status === 'Verified Complete'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {item.segformerVerifiedPct}% · {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Dual-Mode Field Photo & Stockout Auditor */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {engineMode === 'local'
                ? 'Local Field Photo & SegFormer Stockout Auditor'
                : 'Gemini Vision Field Photo & Stockout Auditor'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inspect rural dispensary shelves or upload a ward site photo for structured verification
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
                Local Engine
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
                Gemini Vision
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPreset('field_clinic_stockout');
                setClaimInput('Dispensary pharmacy restocked to 95% essential antibiotic capacity for Q4.');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                selectedPreset === 'field_clinic_stockout'
                  ? 'border-blue-600/40 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Clinic Stockout Photo
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPreset('satellite_after_road');
                setClaimInput('100% completion of 2.1km tarmac corridor and solarized county market shed.');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                selectedPreset === 'satellite_after_road'
                  ? 'border-blue-600/40 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Market & Road Orthophoto
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Field Photo</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
              {!fieldImgErr ? (
                <img
                  src={activePreviewSrc}
                  alt="Field inspection verification image"
                  referrerPolicy="no-referrer"
                  onError={() => setFieldImgErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                  Field inspection photo preview unavailable
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Ward
                </label>
                <input
                  type="text"
                  value={wardInput}
                  onChange={(e) => setWardInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Official Delivery / Stock Claim to Verify
                </label>
                <textarea
                  rows={2}
                  value={claimInput}
                  onChange={(e) => setClaimInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={runVisionAudit}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>
                  {loading
                    ? 'Auditing Image via Gemini Vision...'
                    : engineMode === 'local'
                    ? 'Run Local Vision Audit'
                    : 'Run Gemini Vision Audit'}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            {error && (
              <div className="p-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => {
                    onChangeEngineMode('local');
                    setError(null);
                    setAuditResult(auditVisionLocal(selectedPreset, claimInput, wardInput, constituency));
                  }}
                  className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap shrink-0"
                >
                  Use Local Engine
                </button>
              </div>
            )}

            {!auditResult && !loading && !error && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Visual Evidence Verification Ready
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Click {engineMode === 'local' ? 'Run Local Vision Audit' : 'Run Gemini Vision Audit'} to inspect shelf stockout ratios, physical completion milestones, and discrepancies against the claimed status.
                </p>
              </div>
            )}

            {loading && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md p-6 space-y-3 animate-pulse">
                <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                <div className="h-4 bg-slate-100 dark:bg-slate-800/70 rounded w-full" />
                <div className="h-24 bg-slate-100 dark:bg-slate-800/70 rounded w-full" />
              </div>
            )}

            {auditResult && !loading && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                <div className="px-4 py-2 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span>
                    Mode: {auditResult.engineUsed === 'cloud' ? 'Gemini 4 Hydrogen Vision' : 'Local SegFormer & Vision Ruleset'}
                  </span>
                  <span className="tabular-nums">{auditResult.latencyMs ?? 1} ms</span>
                </div>
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{auditResult.assetType}</p>
                    <p
                      className={`mt-0.5 text-base font-semibold ${
                        auditResult.verificationStatus.toLowerCase().includes('verified')
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {auditResult.verificationStatus}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500 dark:text-slate-400">Observed Completion / Stock</p>
                    <p className="mt-0.5 text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {auditResult.completionEstimatePct}%
                    </p>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Observed Visual Evidence</p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {auditResult.observedEvidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>

                {auditResult.stockoutOrDefectFlags.length > 0 && (
                  <div className="p-4 space-y-2">
                    <p className="font-semibold text-red-700 dark:text-red-400">Stockout & Discrepancy Flags</p>
                    <ul className="space-y-1 text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {auditResult.stockoutOrDefectFlags.map((flag, i) => (
                        <li key={i}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="p-4">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Executive Recommendation</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {auditResult.executiveRecommendation}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
