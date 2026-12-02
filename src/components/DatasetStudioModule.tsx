import React, { useMemo, useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import {
  CivicRecord,
  CleaningConfig,
  TrainedPipelineSummary,
} from '../engine/civicAnalyticsEngine';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';
import { ArrowRight, CheckCircle2, Database, Download, Play, Search, ShieldCheck, Upload } from 'lucide-react';

interface DatasetStudioModuleProps {
  constituency: ConstituencyProfile;
  records: CivicRecord[];
  trainedSummary: TrainedPipelineSummary;
  cleaningConfig: CleaningConfig;
  onChangeCleaningConfig: (next: CleaningConfig) => void;
  onGenerateRecords: (count: number) => void;
  onUploadCsv: (csvText: string, fileName: string) => void;
  uploadedFileName: string | null;
}

const REQUIRED_DATA_SPEC = [
  {
    source: '1. Voter Register & Census Baseline',
    fields: 'ward_id, polling_stations, registered_voters, age_shares, gender_shares',
    howCollected: 'Imported once from IEBC ward register and KNBS Census tables.',
    whyNeeded: 'Ensures loud online groups do not outweigh real registered voters in each ward.',
    cadence: 'Baseline (Pre-cycle)',
  },
  {
    source: '2. Project Delivery & Budget Ledger',
    fields: 'project_id, ward_name, sector, legal_owner [NG-CDF | County], budget_kes, completion_pct, date',
    howCollected: 'Exported from County IFMIS workplans and NG-CDF Board disbursement sheets.',
    whyNeeded: 'Connects every shilling spent to net votes gained and proves who legally funded each project.',
    cadence: 'Monthly / Quarterly',
  },
  {
    source: '3. Voter SMS, USSD & WhatsApp Feed',
    fields: 'record_id, timestamp, channel, ward_hint, message_text, account_hash',
    howCollected: 'Collected via ward market USSD polls, campaign SMS hotlines, and public WhatsApp group exports.',
    whyNeeded: 'Reveals top voter priorities and sudden service complaints across 20,000+ voices.',
    cadence: 'Daily Stream',
  },
  {
    source: '4. Local FM Radio Call-In Audio',
    fields: 'clip_id, station, language, ward_topic, duration_sec, audio_stream',
    howCollected: 'Automated recording of morning and evening local radio call-in segments.',
    whyNeeded: 'Catches sarcastic praise and vocal anger in local languages before it spreads.',
    cadence: 'Daily Morning / Evening',
  },
  {
    source: '5. Satellite Passes & Site Photos',
    fields: 'project_id, gps_polygon, before_date, after_date, inspector_photo, contractor_claim_pct',
    howCollected: 'Public Sentinel-2 / aerial scans paired with smartphone photos from ward coordinators.',
    whyNeeded: 'Proves contractors actually built the road or stocked the clinic before you campaign on it.',
    cadence: 'Pre-Launch / Milestone',
  },
];

export const DatasetStudioModule: React.FC<DatasetStudioModuleProps> = ({
  constituency,
  records,
  trainedSummary,
  cleaningConfig,
  onChangeCleaningConfig,
  onGenerateRecords,
  onUploadCsv,
  uploadedFileName,
}) => {
  const [targetSize, setTargetSize] = useState<number>(24000);
  const [wardFilter, setWardFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [botFilter, setBotFilter] = useState<'all' | 'organic' | 'bot'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(0);
  const pageSize = 12;

  const { cleaningReport } = trainedSummary;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (wardFilter !== 'All' && r.wardName !== wardFilter) return false;
      if (channelFilter !== 'All' && r.channel !== channelFilter) return false;
      if (botFilter === 'organic' && r.isBotCluster) return false;
      if (botFilter === 'bot' && !r.isBotCluster) return false;
      if (
        q.length > 0 &&
        !r.excerpt.toLowerCase().includes(q) &&
        !r.sector.toLowerCase().includes(q) &&
        !r.language.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, wardFilter, channelFilter, botFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = filteredRecords.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCsv(reader.result, file.name);
        setPage(0);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadCsvTemplate = () => {
    const headers = 'ward,channel,language,demographic,sector,polarity,is_bot,text\n';
    const sampleRows = records
      .slice(0, 250)
      .map(
        (r) =>
          `"${r.wardName}","${r.channel}","${r.language}","${r.demographic}","${r.sector}",${r.rawPolarity},${r.isBotCluster},"${r.rawExcerpt.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([headers + sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imaratrack-sample-input-${constituency.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      constituency: constituency.name,
      county: constituency.county,
      cleaningSummary: cleaningReport,
      serviceEffectivenessRanking: trainedSummary.sectorStats,
      wardForecasts: trainedSummary.wardStats,
      concreteRecommendations: trainedSummary.concreteRecommendations,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imaratrack-${constituency.id}-${trainedSummary.totalRecords}-cleaned-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stages: PipelineStage[] = [
    {
      id: 'collect',
      step: 'Step 01',
      name: 'Collect 5 Data Feeds',
      model: 'SMS, Radio, Ledger, Register, Photos',
      inputVolume: `${cleaningReport.rawTotalRows.toLocaleString()} raw rows`,
      outputSummary: 'Unified feed',
      explanation:
        'Pulls in ward USSD/WhatsApp messages, morning radio audio, County/NG-CDF project ledgers, IEBC voter shares, and site photos.',
      whyEffective: 'No blind spots — combines what voters say with what projects actually exist on the ground.',
    },
    {
      id: 'scrub',
      step: 'Step 02',
      name: 'Scrub Phones & Fix Wards',
      model: 'Regex + Geo-Tower Imputer',
      inputVolume: `${cleaningReport.piiRedactedCount.toLocaleString()} phones scrubbed`,
      outputSummary: `${cleaningReport.missingWardsFixedCount.toLocaleString()} wards fixed`,
      explanation:
        'Removes personal phone numbers for privacy and repairs blank or misspelled ward names using tower and landmark lookup.',
      whyEffective: 'Turns messy field spreadsheets into clean ward-by-ward tables automatically.',
    },
    {
      id: 'filter',
      step: 'Step 03',
      name: 'Strip Bots & Catch Sarcasm',
      model: 'MinHash LSH + WavLM',
      inputVolume: `${cleaningReport.duplicatesAndBotsRemovedCount.toLocaleString()} bots removed`,
      outputSummary: `${cleaningReport.sarcasmFlipsFixedCount.toLocaleString()} sarcasm flips`,
      explanation:
        'Deletes coordinated copy-paste opponent bots and corrects sarcastic jokes so real voter complaints count accurately.',
      whyEffective: 'Stops fake online noise from distorting your support numbers.',
    },
    {
      id: 'weight',
      step: 'Step 04',
      name: 'Match Voter Register',
      model: 'Deep-MRP + Causal Scoring',
      inputVolume: `${cleaningReport.cleanRetainedRows.toLocaleString()} clean rows`,
      outputSummary: `R² = ${trainedSummary.deepMrpR2.toFixed(3)}`,
      explanation:
        'Balances the cleaned rows against official IEBC ward voter demographics and ranks which services win the most hearts and votes.',
      whyEffective: 'Gives you reliable numbers you can bet your campaign budget on.',
    },
  ];

  const cleaningSwitches: {
    key: keyof CleaningConfig;
    title: string;
    detail: string;
    fixedMetric: string;
  }[] = [
    {
      key: 'redactPii',
      title: '1. Redact Personal Phone Numbers & IDs',
      detail: 'Strips voter phone numbers from SMS/WhatsApp text before modeling.',
      fixedMetric: `${cleaningReport.piiRedactedCount.toLocaleString()} scrubbed`,
    },
    {
      key: 'imputeMissingWards',
      title: '2. Repair Missing & Misspelled Ward Names',
      detail: 'Maps blank or abbreviated ward tags to the correct official ward.',
      fixedMetric: `${cleaningReport.missingWardsFixedCount.toLocaleString()} repaired`,
    },
    {
      key: 'removeBotsAndDuplicates',
      title: '3. Remove Paid Bots & Copy-Paste Duplicates',
      detail: 'Quarantines synchronized opponent bot rings using MinHash LSH.',
      fixedMetric: `${cleaningReport.duplicatesAndBotsRemovedCount.toLocaleString()} removed`,
    },
    {
      key: 'fixSarcasmAndTranslate',
      title: '4. Flip Sarcastic Remarks & Standardize English',
      detail: 'Corrects sarcastic radio remarks that naive tools count as praise.',
      fixedMetric: `${cleaningReport.sarcasmFlipsFixedCount.toLocaleString()} flipped`,
    },
    {
      key: 'reweightToVoterRegister',
      title: '5. Reweight Sample to Registered Voter Register',
      detail: 'Adjusts youth/urban posting bias to match actual IEBC ward turnout.',
      fixedMetric: `${cleaningReport.sampleBiasCorrectedPct.toFixed(1)} pts shift`,
    },
  ];

  return (
    <div className="space-y-8">
      <ConceptPipelineBanner
        moduleIndex="00. Data Requirements, Collection & In-App Cleaning"
        title="Exactly What Data We Need, How We Collect It, and How It Is Cleaned"
        plainEnglishConcept="Good political intelligence requires clean data. This page lists the five exact data sources the system needs, explains how your team collects them from wards, and runs a 5-step in-app cleaning system across 24,000+ raw records."
        whyItMatters="Raw WhatsApp and SMS exports are messy, full of phone numbers, misspelled wards, and paid bots. Cleaning them in-app ensures your service priority rankings and vote forecasts reflect real voters."
        keyMetricLabel="Clean Voter Records Ready"
        keyMetricValue={cleaningReport.cleanRetainedRows.toLocaleString()}
        keyMetricSub={`From ${cleaningReport.rawTotalRows.toLocaleString()} raw rows · ${cleaningReport.cleaningLatencyMs} ms`}
        stages={stages}
      />

      {/* Section 1: Full Required Data Specification & Collection Playbook */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Full Data Specification & Field Collection Playbook
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              The 5 exact inputs required to measure which services win voters and where your vote deficit sits
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-4">Required Dataset</th>
                <th className="py-2.5 px-4">Exact Fields Needed</th>
                <th className="py-2.5 px-4">How Your Team Collects It</th>
                <th className="py-2.5 px-4">What It Proves For You</th>
                <th className="py-2.5 px-4 text-right">Cadence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {REQUIRED_DATA_SPEC.map((spec) => (
                <tr key={spec.source} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100 align-top whitespace-nowrap">
                    {spec.source}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-blue-700 dark:text-blue-400 align-top max-w-xs">
                    {spec.fields}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 align-top max-w-xs leading-relaxed">
                    {spec.howCollected}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 align-top max-w-xs leading-relaxed">
                    {spec.whyNeeded}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-500 dark:text-slate-400 align-top whitespace-nowrap">
                    {spec.cadence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Interactive In-App Data Cleaning System + Load/Import Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive 5-Step Cleaning Controls */}
        <div className="xl:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                In-App Data Cleaning System
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Toggle any cleaning rule below to see its live statistical impact on all dashboards
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Cleaned JSON</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {cleaningSwitches.map((item) => {
              const isOn = cleaningConfig[item.key];
              return (
                <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {isOn ? item.fixedMetric : 'Skipped'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCleaningConfig({
                          ...cleaningConfig,
                          [item.key]: !isOn,
                        })
                      }
                      className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                        isOn
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {isOn ? 'Active' : 'Off'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Plug & Play Scale / CSV Import */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[24000, 35000, 50000].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => {
                    setTargetSize(size);
                    onGenerateRecords(size);
                    setPage(0);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                    records.length === size && !uploadedFileName
                      ? 'bg-blue-800 text-white border-blue-800 dark:bg-blue-600 dark:border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {size.toLocaleString()} rows
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onGenerateRecords(targetSize);
                  setPage(0);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Play className="w-3 h-3" />
                <span>Re-Run Batch</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV Dataset</span>
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
        </div>

        {/* Before vs After Cleaning Proof Pairs */}
        <div className="xl:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Before vs. After Cleaning Proof
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Real examples caught inside the current {records.length.toLocaleString()}-row batch
              </p>
            </div>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {cleaningReport.previewPairs.map((pair) => (
              <div key={pair.id} className="py-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {pair.issueType} · Row #{pair.id}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">{pair.channel}</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                  <p className="text-red-700 dark:text-red-400">
                    Raw: [{pair.rawWard}] {pair.rawDirtyText} ({pair.rawPolarity.toFixed(2)})
                  </p>
                  <p className="text-emerald-700 dark:text-emerald-400 flex items-start gap-1.5">
                    <ArrowRight className="w-3 h-3 shrink-0 mt-0.5" />
                    <span>
                      Clean: [{pair.cleanedWard}] {pair.cleanedText} ({pair.cleanedPolarity.toFixed(2)})
                    </span>
                  </p>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>{pair.actionTaken}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 3: Paginated Record Explorer */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cleaned Voter Record Explorer ({filteredRecords.length.toLocaleString()} matching rows)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect individual records before and after the in-app cleaning pipeline
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search text or sector..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              value={wardFilter}
              onChange={(e) => {
                setWardFilter(e.target.value);
                setPage(0);
              }}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="All">All Wards</option>
              {constituency.wards.map((w) => (
                <option key={w.id} value={w.name}>
                  {w.name}
                </option>
              ))}
            </select>

            <select
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value);
                setPage(0);
              }}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="All">All Channels</option>
              <option value="WhatsApp Group">WhatsApp Group</option>
              <option value="Vernacular Radio">Vernacular Radio</option>
              <option value="Field SMS Poll">Field SMS Poll</option>
              <option value="County Ledger">County Ledger</option>
              <option value="Satellite / Site">Satellite / Site</option>
            </select>

            <select
              value={botFilter}
              onChange={(e) => {
                setBotFilter(e.target.value as 'all' | 'organic' | 'bot');
                setPage(0);
              }}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="all">All Traffic</option>
              <option value="organic">Real Voters Only</option>
              <option value="bot">Removed Bots Only</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-3">Cleaned Ward · Channel</th>
                <th className="py-2.5 px-4">Cleaned Observation</th>
                <th className="py-2.5 px-3">Mandate Audit</th>
                <th className="py-2.5 px-3 text-right">Raw → Clean</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {visibleRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">#{row.id}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{row.wardName}</span>
                    <span className="text-slate-400"> · {row.channel}</span>
                  </td>
                  <td className="py-2.5 px-4 max-w-md truncate text-slate-800 dark:text-slate-200" title={row.excerpt}>
                    {cleaningConfig.redactPii ? row.excerpt : row.rawExcerpt}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {row.mandateClaimed === row.trueMandate ? (
                      <span className="text-slate-600 dark:text-slate-400">{row.trueMandate}</span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400 font-medium">
                        {row.mandateClaimed} → {row.trueMandate}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="text-slate-400">{row.rawPolarity.toFixed(2)}</span>
                    <span className="mx-1 text-slate-400">→</span>
                    <span
                      className={
                        row.correctedPolarity >= 0
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-red-700 dark:text-red-400 font-semibold'
                      }
                    >
                      {row.correctedPolarity.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono">
                    {row.isBotCluster ? (
                      <span className="text-red-700 dark:text-red-400 font-semibold">Quarantined Bot</span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400">Verified Voter</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Page {safePage + 1} of {totalPages.toLocaleString()} · Showing {visibleRows.length} of {filteredRecords.length.toLocaleString()}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
