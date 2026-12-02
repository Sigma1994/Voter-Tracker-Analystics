import React, { useEffect, useMemo, useState } from 'react';
import { ConstituencyProfile } from '../data/civicData';
import {
  TOTAL_CONSTITUENCIES,
  TOTAL_COUNTIES,
  TOTAL_WARDS,
} from '../data/kenyaAdminDirectory';
import { KenyaDirectoryBrowser } from './KenyaDirectoryBrowser';
import {
  buildKoboXlsFormCsv,
  buildSampleMultiFeedBundle,
  CivicRecord,
  CleaningConfig,
  COLLECTION_CHANNEL_SOPS,
  CustomConstituencyConfig,
  DEFAULT_DEMOGRAPHICS,
  DEFAULT_SECTORS,
  mergeMultiFeedSources,
  MOBILE_FORM_FIELDS,
  NEW_CONSTITUENCY_CSV_COLUMNS,
  StagedFeedFormat,
  StagedFeedInput,
  TrainedPipelineSummary,
} from '../engine/civicAnalyticsEngine';
import { ConceptPipelineBanner, PipelineStage } from './ConceptPipelineBanner';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  FileSpreadsheet,
  Layers,
  MapPin,
  MessageSquareText,
  Play,
  PlusCircle,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';

interface DatasetStudioModuleProps {
  constituency: ConstituencyProfile;
  records: CivicRecord[];
  trainedSummary: TrainedPipelineSummary;
  cleaningConfig: CleaningConfig;
  onChangeCleaningConfig: (next: CleaningConfig) => void;
  onGenerateRecords: (count: number) => void;
  onCreateCustomConstituency: (config: CustomConstituencyConfig, starterRows?: number) => void;
  onUploadCsv: (
    csvText: string,
    fileName: string,
    newMeta?: { name?: string; county?: string; registeredVoters?: number; discretionaryBudgetM?: number }
  ) => void;
  onMergeMultiFeeds: (
    feeds: StagedFeedInput[],
    deliveryLookup?: Record<string, string[]>,
    newMeta?: { name?: string; county?: string; registeredVoters?: number; discretionaryBudgetM?: number }
  ) => void;
  onSelectConstituency?: (constituencyId: string) => void;
  uploadedFileName: string | null;
  onboardingNotice: string | null;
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
  onCreateCustomConstituency,
  onUploadCsv,
  onMergeMultiFeeds,
  onSelectConstituency,
  uploadedFileName,
  onboardingNotice,
}) => {
  const [targetSize, setTargetSize] = useState<number>(24000);
  const [wardFilter, setWardFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [botFilter, setBotFilter] = useState<'all' | 'organic' | 'bot'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(0);

  // New Constituency Onboarding form state
  const [newName, setNewName] = useState<string>('Kapseret');
  const [newCounty, setNewCounty] = useState<string>('Uasin Gishu County');
  const [newVoters, setNewVoters] = useState<number>(98500);
  const [newBudgetM, setNewBudgetM] = useState<number>(160);
  const [newWardsInput, setNewWardsInput] = useState<string>('Simat, Kipkenyo, Ngeria, Megun, Langas');
  const [newSectorsInput, setNewSectorsInput] = useState<string>(
    'Dispensary Drug Stocking & Maternal Wing, Milk Cooling Plants & Agri-Coops, Last-Mile Tarmac & Storm Culverts, Solarized Boreholes & Kiosk Piping, Secondary & TVET Digital Bursaries'
  );
  const [showSchemaTable, setShowSchemaTable] = useState<boolean>(false);
  const [showNationalDirectory, setShowNationalDirectory] = useState<boolean>(false);

  // Field Collection Playbook tab state
  const [collectionTab, setCollectionTab] = useState<'sops' | 'kobo' | 'matrix'>('sops');

  // Multi-Feed Merger staged queue state
  const [stagedFeeds, setStagedFeeds] = useState<StagedFeedInput[]>([]);
  const [mergeAsNewConstituency, setMergeAsNewConstituency] = useState<boolean>(false);
  const [deliveryLookup, setDeliveryLookup] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    constituency.wards.forEach((w, idx) => {
      init[w.name] = constituency.causalSectors
        .filter((_, sIdx) => (idx + sIdx) % 2 === 0)
        .map((s) => s.sector);
    });
    return init;
  });
  const [showDeliveryMatrix, setShowDeliveryMatrix] = useState<boolean>(false);
  const pageSize = 12;

  useEffect(() => {
    const next: Record<string, string[]> = {};
    constituency.wards.forEach((w, idx) => {
      next[w.name] = constituency.causalSectors
        .filter((_, sIdx) => (idx + sIdx) % 2 === 0)
        .map((s) => s.sector);
    });
    setDeliveryLookup(next);
  }, [constituency]);

  const { cleaningReport } = trainedSummary;

  const stagedPreview = useMemo(() => {
    if (stagedFeeds.length === 0) return null;
    return mergeMultiFeedSources(
      stagedFeeds,
      mergeAsNewConstituency ? null : constituency,
      deliveryLookup,
      mergeAsNewConstituency
        ? {
            name: newName,
            county: newCounty,
            registeredVoters: newVoters,
            discretionaryBudgetM: newBudgetM,
          }
        : undefined
    );
  }, [stagedFeeds, mergeAsNewConstituency, constituency, deliveryLookup, newName, newCounty, newVoters, newBudgetM]);

  const uniqueChannels = useMemo(
    () => Array.from(new Set(records.map((r) => r.channel))).sort(),
    [records]
  );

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, asNewConstituency: boolean = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCsv(
          reader.result,
          file.name,
          asNewConstituency
            ? {
                name: newName,
                county: newCounty,
                registeredVoters: newVoters,
                discretionaryBudgetM: newBudgetM,
              }
            : undefined
        );
        setWardFilter('All');
        setChannelFilter('All');
        setPage(0);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateConstituencySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const wardNames = newWardsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sectorNames = newSectorsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onCreateCustomConstituency(
      {
        name: newName,
        county: newCounty,
        registeredVoters: newVoters,
        discretionaryBudgetM: newBudgetM,
        wardNames,
        sectorNames: sectorNames.length > 0 ? sectorNames : [...DEFAULT_SECTORS],
      },
      targetSize
    );
    setWardFilter('All');
    setChannelFilter('All');
    setPage(0);
  };

  const handleDownloadBlankTemplate = () => {
    const headers =
      'ward,text,sector,treatment_exposed,polarity,demographic,channel,language,true_mandate,mandate_claimed,is_bot,day_offset\n';
    const sampleWards = newWardsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const w1 = sampleWards[0] || 'Simat';
    const w2 = sampleWards[1] || 'Kipkenyo';
    const sampleSectors = newSectorsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const s1 = sampleSectors[0] || 'Dispensary Drug Stocking & Maternal Wing';
    const s2 = sampleSectors[1] || 'Milk Cooling Plants & Agri-Coops';

    const rows = [
      `"${w1}","Clinic stocked with essential antibiotics and maternal wing open.", "${s1}",1,0.78,"Parents & Clinic Visitors","Field SMS Poll","Swahili","County Executive","County Executive",false,-5`,
      `"${w2}","New ${s2} chiller still missing power connection for three weeks.", "${s2}",0,-0.64,"Dairy Farmers","WhatsApp Group","Kalenjin / Swahili","County Executive","County Executive",false,-3`,
      `"${w1}","NG-CDF bursary SMS verification cleared Form 3 fees on time.","Secondary & TVET Digital Bursaries",1,0.82,"Parents & Students","Vernacular Radio","English","NG-CDF","County Executive",false,-1`,
    ].join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imaratrack-new-constituency-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsvTemplate = () => {
    const headers = 'ward,channel,language,demographic,sector,treatment_exposed,polarity,is_bot,day_offset,text\n';
    const sampleRows = records
      .slice(0, 250)
      .map(
        (r) =>
          `"${r.wardName}","${r.channel}","${r.language}","${r.demographic}","${r.sector}",${r.treatmentExposed ? 1 : 0},${r.rawPolarity},${r.isBotCluster},${r.dayOffset},"${r.rawExcerpt.replace(/"/g, '""')}"`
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

  const handleDownloadKoboXlsForm = () => {
    const csv = buildKoboXlsFormCsv(constituency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imaratrack-kobo-xlsform-${constituency.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStageFeedFiles = (
    e: React.ChangeEvent<HTMLInputElement>,
    defaultFormat: StagedFeedFormat
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file, fIdx) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const lowerName = file.name.toLowerCase();
        const inferredFormat: StagedFeedFormat = lowerName.endsWith('.txt')
          ? 'whatsapp_txt'
          : defaultFormat;
        const newEntry: StagedFeedInput = {
          id: `${Date.now()}-${fIdx}-${file.name}`,
          fileName: file.name,
          feedFormat: inferredFormat,
          rawText: reader.result,
          defaultWard: constituency.wards[0]?.name ?? 'Central Ward',
          defaultDemographic: 'Peri-Urban Households',
        };
        setStagedFeeds((prev) => [...prev, newEntry]);
      };
      reader.readAsText(file);
    });
    e.target.value = '';
  };

  const handleLoadSampleMultiFeeds = () => {
    const bundle = buildSampleMultiFeedBundle(constituency);
    setStagedFeeds([
      {
        id: 'sample-kobo',
        fileName: `${constituency.id}_kobo_field_survey.csv`,
        feedFormat: 'kobo_forms',
        rawText: bundle.koboCsv,
        defaultWard: constituency.wards[0]?.name ?? 'Central Ward',
        defaultDemographic: 'Parents & Clinic Visitors',
      },
      {
        id: 'sample-whatsapp',
        fileName: `${constituency.id}_market_whatsapp_export.txt`,
        feedFormat: 'whatsapp_txt',
        rawText: bundle.whatsappTxt,
        defaultWard: constituency.wards[1]?.name ?? constituency.wards[0]?.name ?? 'Central Ward',
        defaultDemographic: 'Market Traders',
      },
      {
        id: 'sample-ussd',
        fileName: `${constituency.id}_ussd_sms_inbox.csv`,
        feedFormat: 'ussd_sms',
        rawText: bundle.ussdCsv,
        defaultWard: constituency.wards[0]?.name ?? 'Central Ward',
        defaultDemographic: 'Peri-Urban Households',
      },
    ]);
  };

  const handleToggleDeliverySector = (wardName: string, sectorName: string) => {
    setDeliveryLookup((prev) => {
      const cur = prev[wardName] ?? [];
      const exists = cur.includes(sectorName);
      return {
        ...prev,
        [wardName]: exists ? cur.filter((s) => s !== sectorName) : [...cur, sectorName],
      };
    });
  };

  const handleRunMultiFeedMerge = () => {
    if (stagedFeeds.length === 0) return;
    onMergeMultiFeeds(
      stagedFeeds,
      deliveryLookup,
      mergeAsNewConstituency
        ? {
            name: newName,
            county: newCounty,
            registeredVoters: newVoters,
            discretionaryBudgetM: newBudgetM,
          }
        : undefined
    );
    setWardFilter('All');
    setChannelFilter('All');
    setPage(0);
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

      {/* Onboarding Notification Banner */}
      {onboardingNotice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-5 py-3.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{onboardingNotice}</span>
        </div>
      )}

      {/* Section 1: New Constituency Setup & Dynamic CSV Schema */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Deploy to a New Constituency (Custom Wards, Projects & Schema)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All {TOTAL_COUNTIES} Kenyan Counties, {TOTAL_CONSTITUENCIES} Constituencies, and {TOTAL_WARDS.toLocaleString()} Official Wards are pre-loaded in the top selector—or browse below, customize sectors, or upload a CSV.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNationalDirectory((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors whitespace-nowrap shrink-0"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {showNationalDirectory
                  ? 'Hide 47-County Explorer'
                  : `Browse ${TOTAL_COUNTIES} Counties · ${TOTAL_CONSTITUENCIES} Const · ${TOTAL_WARDS.toLocaleString()} Wards`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBlankTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Blank CSV Schema</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSchemaTable((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {showSchemaTable ? 'Hide Column Spec' : 'Show Column Spec'}
            </button>
          </div>
        </div>

        {showNationalDirectory && (
          <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
            <KenyaDirectoryBrowser
              activeConstituencyId={constituency.id}
              onSelectConstituency={(id) => {
                onSelectConstituency?.(id);
                setShowNationalDirectory(false);
                setWardFilter('All');
                setChannelFilter('All');
                setPage(0);
              }}
            />
          </div>
        )}

        <form onSubmit={handleCreateConstituencySubmit} className="p-6 space-y-4 border-b border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Constituency Name</span>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Kapseret"
                className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">County</span>
              <input
                type="text"
                required
                value={newCounty}
                onChange={(e) => setNewCounty(e.target.value)}
                placeholder="e.g., Uasin Gishu County"
                className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Registered Voters</span>
              <input
                type="number"
                min={5000}
                max={500000}
                value={newVoters}
                onChange={(e) => setNewVoters(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Discretionary Budget (KES M)</span>
              <input
                type="number"
                min={20}
                max={1000}
                value={newBudgetM}
                onChange={(e) => setNewBudgetM(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Wards in This Constituency (comma-separated, any names allowed)
              </span>
              <input
                type="text"
                required
                value={newWardsInput}
                onChange={(e) => setNewWardsInput(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Custom Services / Project Sectors (comma-separated)
              </span>
              <input
                type="text"
                value={newSectorsInput}
                onChange={(e) => setNewSectorsInput(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only 2 CSV columns (<span className="font-mono text-slate-700 dark:text-slate-300">ward</span> and{' '}
              <span className="font-mono text-slate-700 dark:text-slate-300">text</span>) are strictly required—new wards & projects are auto-discovered.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Create & Train {targetSize.toLocaleString()} Starter Rows</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload CSV as This Constituency</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => handleFileChange(e, true)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </form>

        {showSchemaTable && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-2.5 px-4">CSV Column</th>
                  <th className="py-2.5 px-3">Requirement</th>
                  <th className="py-2.5 px-4">Pre-Coded or Open?</th>
                  <th className="py-2.5 px-4">Example Value</th>
                  <th className="py-2.5 px-4">How LightGBM & DML Use It</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {NEW_CONSTITUENCY_CSV_COLUMNS.map((col) => (
                  <tr key={col.column} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 align-top">
                      <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                        {col.column}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-0.5">Aliases: {col.aliases}</p>
                    </td>
                    <td className="py-2.5 px-3 align-top whitespace-nowrap font-medium">
                      <span className={col.required ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}>
                        {col.required ? 'Required' : 'Optional'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 align-top text-slate-700 dark:text-slate-300">
                      {col.preCoded}
                    </td>
                    <td className="py-2.5 px-4 align-top font-mono text-[11px] text-slate-600 dark:text-slate-400 max-w-xs">
                      {col.example}
                    </td>
                    <td className="py-2.5 px-4 align-top text-slate-600 dark:text-slate-400 max-w-sm">
                      {col.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Comprehensive Field Data Collection Guide, Kobo/Google Forms Blueprint & SOPs */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Complete Field Data Collection Operations Manual & Mobile Form Blueprint
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Zero-gap team manual: how ward canvassers, WhatsApp monitors, USSD polls, radio analysts, and ledgers feed into the app
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadKoboXlsForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Kobo XLSForm Blueprint</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Active Batch CSV</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs for Operations Manual */}
        <div className="px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCollectionTab('sops')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              collectionTab === 'sops'
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900'
            }`}
          >
            1. Step-by-Step 5-Channel Field SOPs
          </button>
          <button
            type="button"
            onClick={() => setCollectionTab('kobo')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              collectionTab === 'kobo'
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900'
            }`}
          >
            2. KoboCollect & Google Forms 8-Question Mapping
          </button>
          <button
            type="button"
            onClick={() => setCollectionTab('matrix')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              collectionTab === 'matrix'
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900'
            }`}
          >
            3. Source Requirements & Cadence Summary
          </button>
        </div>

        {collectionTab === 'sops' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {COLLECTION_CHANNEL_SOPS.map((sop) => (
              <div key={sop.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sop.feedTitle}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Owner: <span className="font-medium text-slate-700 dark:text-slate-300">{sop.collectorRole}</span> · Tools: {sop.toolsNeeded}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {sop.targetMonthlyShare}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {sop.exportFormatAccepted}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {sop.stepByStepCapture.map((stepText, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs"
                    >
                      <p className="font-mono font-semibold text-blue-700 dark:text-blue-400 mb-1">
                        Step 0{idx + 1}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{stepText}</p>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Field Quality & Anti-Bias Control:{' '}
                  </span>
                  {sop.qualityAndAntiBiasRule}
                </p>
              </div>
            ))}
          </div>
        )}

        {collectionTab === 'kobo' && (
          <div>
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-blue-50/50 dark:bg-blue-950/20 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Build this exact 8-question questionnaire in <span className="font-semibold">KoboToolbox / KoboCollect</span> (offline Android app) or <span className="font-semibold">Google Forms</span>. When you export responses to CSV, ImaraTrack automatically maps verbose Google Forms/Kobo headers, converts 1–5 Likert ratings to polarity, and links ward/service columns.
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Mobile Form Question Label</th>
                    <th className="py-2.5 px-3">Question Type</th>
                    <th className="py-2.5 px-3">Auto-Mapped CSV Column</th>
                    <th className="py-2.5 px-4">Choices / Validation Rule</th>
                    <th className="py-2.5 px-4">Why Mandatory for LightGBM & DML</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {MOBILE_FORM_FIELDS.map((q) => (
                    <tr key={q.qNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-700 dark:text-blue-400 align-top">
                        {q.qNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 align-top max-w-xs">
                        {q.questionLabel}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 align-top whitespace-nowrap">
                        {q.fieldType}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-emerald-700 dark:text-emerald-400 align-top whitespace-nowrap">
                        {q.csvColumn}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top max-w-xs">
                        {q.choicesOrValidation}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 align-top max-w-xs">
                        {q.whyMandatory}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {collectionTab === 'matrix' && (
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
        )}
      </div>

      {/* Section 3: In-App Multi-Feed Merger & Project Delivery Ledger Join */}
      <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Multi-Feed Export Merger (Kobo / Google Forms + Raw WhatsApp .txt + USSD + Radio)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Coordinators can upload raw exports separately right here—ImaraTrack normalizes, joins your ward delivery status, deduplicates bot scripts, and trains LightGBM on the merged dataset.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleMultiFeeds}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Load 3 Sample Raw Feeds
            </button>
            <button
              type="button"
              onClick={() => setShowDeliveryMatrix((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {showDeliveryMatrix ? 'Hide Ward Delivery Ledger' : 'Configure Ward Delivery Ledger'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* 4 Upload Feed Drop Slots */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <label className="p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-600 dark:hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/50 cursor-pointer transition-colors flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  + Field Survey CSV
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Google Forms or KoboCollect CSV exports
                </p>
              </div>
              <input
                type="file"
                multiple
                accept=".csv,text/csv"
                onChange={(e) => handleStageFeedFiles(e, 'kobo_forms')}
                className="hidden"
              />
            </label>

            <label className="p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-600 dark:hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/50 cursor-pointer transition-colors flex items-start gap-3">
              <MessageSquareText className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  + WhatsApp Export (.txt)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Unmodified "Export Chat Without Media"
                </p>
              </div>
              <input
                type="file"
                multiple
                accept=".txt,text/plain"
                onChange={(e) => handleStageFeedFiles(e, 'whatsapp_txt')}
                className="hidden"
              />
            </label>

            <label className="p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-600 dark:hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/50 cursor-pointer transition-colors flex items-start gap-3">
              <Database className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  + USSD / SMS Inbox CSV
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Shortcode inbox with replies & ratings
                </p>
              </div>
              <input
                type="file"
                multiple
                accept=".csv,text/csv"
                onChange={(e) => handleStageFeedFiles(e, 'ussd_sms')}
                className="hidden"
              />
            </label>

            <label className="p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-600 dark:hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/50 cursor-pointer transition-colors flex items-start gap-3">
              <Upload className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  + FM Radio Log CSV
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Transcribed local call-in logs
                </p>
              </div>
              <input
                type="file"
                multiple
                accept=".csv,text/csv"
                onChange={(e) => handleStageFeedFiles(e, 'radio_log')}
                className="hidden"
              />
            </label>
          </div>

          {/* Optional Ward Service Delivery Matrix (Treatment Lookup Join) */}
          {showDeliveryMatrix && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Ward Service Delivery Ledger (Automatic treatment_exposed Join)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Check which services are actually built and working in each ward today. Any raw WhatsApp or USSD message without a delivery column automatically inherits this ground truth.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-4">Ward</th>
                      {constituency.causalSectors.map((sec) => (
                        <th key={sec.id} className="py-2 px-3 text-center">
                          {sec.sector.split('&')[0].trim()}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {constituency.wards.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {w.name}
                        </td>
                        {constituency.causalSectors.map((sec) => {
                          const checked = (deliveryLookup[w.name] ?? []).includes(sec.sector);
                          return (
                            <td key={sec.id} className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleDeliverySector(w.name, sec.sector)}
                                className="accent-blue-700 cursor-pointer"
                                aria-label={`${w.name} - ${sec.sector}`}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Staged Feed Files Table */}
          {stagedFeeds.length > 0 ? (
            <div className="space-y-4">
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-4">Staged Export File</th>
                      <th className="py-2.5 px-3">Source Format</th>
                      <th className="py-2.5 px-3">Fallback Ward</th>
                      <th className="py-2.5 px-3">Fallback Group</th>
                      <th className="py-2.5 px-3 text-right">Parsed Rows</th>
                      <th className="py-2.5 px-3 text-right">Phones / Bots</th>
                      <th className="py-2.5 px-4 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {stagedFeeds.map((sf, idx) => {
                      const summary = stagedPreview?.perFeedSummaries[idx];
                      return (
                        <tr key={sf.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 px-4 font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100">
                            {sf.fileName}
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={sf.feedFormat}
                              onChange={(e) =>
                                setStagedFeeds((prev) =>
                                  prev.map((item) =>
                                    item.id === sf.id
                                      ? { ...item, feedFormat: e.target.value as StagedFeedFormat }
                                      : item
                                  )
                                )
                              }
                              className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                            >
                              <option value="kobo_forms">Kobo / Google Forms CSV</option>
                              <option value="whatsapp_txt">WhatsApp Export (.txt)</option>
                              <option value="ussd_sms">USSD / SMS CSV</option>
                              <option value="radio_log">FM Radio Log CSV</option>
                              <option value="general_csv">General Civic CSV</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={sf.defaultWard}
                              onChange={(e) =>
                                setStagedFeeds((prev) =>
                                  prev.map((item) =>
                                    item.id === sf.id ? { ...item, defaultWard: e.target.value } : item
                                  )
                                )
                              }
                              className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                            >
                              {constituency.wards.map((w) => (
                                <option key={w.id} value={w.name}>
                                  {w.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={sf.defaultDemographic ?? 'Peri-Urban Households'}
                              onChange={(e) =>
                                setStagedFeeds((prev) =>
                                  prev.map((item) =>
                                    item.id === sf.id
                                      ? { ...item, defaultDemographic: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                            >
                              {DEFAULT_DEMOGRAPHICS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                            {summary?.rowCount.toLocaleString() ?? 0}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {summary?.piiRows ?? 0} PII / {summary?.botRows ?? 0} bot
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setStagedFeeds((prev) => prev.filter((item) => item.id !== sf.id))
                              }
                              className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                              aria-label={`Remove ${sf.fileName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mergeAsNewConstituency}
                    onChange={(e) => setMergeAsNewConstituency(e.target.checked)}
                    className="accent-blue-700"
                  />
                  <span>Create as new constituency using metadata in Section 1 ({newName})</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStagedFeeds([])}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    onClick={handleRunMultiFeedMerge}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      Merge & Clean {stagedPreview?.records.length.toLocaleString() ?? 0} Rows → Train LightGBM
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
              <span>
                No external files staged yet. Add your Google Forms/Kobo CSV, WhatsApp `.txt`, or USSD CSV files above—or click <span className="font-semibold text-slate-800 dark:text-slate-200">Load 3 Sample Raw Feeds</span> to inspect live multi-feed merging.
              </span>
            </div>
          )}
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
              <input type="file" accept=".csv,text/csv" onChange={(e) => handleFileChange(e, false)} className="hidden" />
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
              {uniqueChannels.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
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
