import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileSpreadsheet,
  MapPin,
  Radio,
  ShieldCheck,
  Smartphone,
  Users,
  Wrench,
} from 'lucide-react';
import { ConstituencyProfile } from '../data/civicData';
import {
  TOTAL_CONSTITUENCIES,
  TOTAL_COUNTIES,
  TOTAL_WARDS,
} from '../data/kenyaAdminDirectory';
import { KenyaDirectoryBrowser } from './KenyaDirectoryBrowser';
import {
  buildKoboXlsFormCsv,
  COLLECTION_CHANNEL_SOPS,
  DEFAULT_DEMOGRAPHICS,
  MOBILE_FORM_FIELDS,
} from '../engine/civicAnalyticsEngine';

interface DataCollectionMasterplanModuleProps {
  constituency: ConstituencyProfile;
  onSelectConstituency?: (constituencyId: string) => void;
  onGoToUploadCleaning: () => void;
}

const DATA_DICTIONARY_SPEC = [
  {
    domain: '1. Geographic & Electoral Spine',
    variable: 'ward_name · polling_unit_code',
    dataType: 'String / Alphanumeric ID',
    collectionSource: 'IEBC Gazette / Kobo Q1 + Geo-tag',
    formatRule: 'Must match constituency ward list (max 100 chars); polling code e.g. 047-012-03',
    modelingRole: 'Stratifies MRP weights & ward fixed baselines; prevents town-center bias.',
  },
  {
    domain: '2. Citizen Demographic Cohort',
    variable: 'demographic_segment',
    dataType: 'Categorical Enum (4 primary cells)',
    collectionSource: 'Kobo Q3 / USSD Step 2 / KNBS Baseline',
    formatRule: 'Parents & Clinic Visitors | Market Traders | Bodaboda & Youth | Peri-Urban Households',
    modelingRole: 'Prevents opposing segments from cancelling each other inside simple ward averages.',
  },
  {
    domain: '3. Service & Topic Classification',
    variable: 'sector · verbatim_text',
    dataType: 'Category + UTF-8 String (<= 500 chars)',
    collectionSource: 'Kobo Q5 + Q8a / WhatsApp TXT / SMS / Radio',
    formatRule: 'Any service name; phone numbers (+254/07xx) auto-scrubbed to [REDACTED_PHONE]',
    modelingRole: 'Trains Multinomial Naive Bayes & maps complaints directly to budget lines.',
  },
  {
    domain: '4. Delivery Treatment & Satisfaction',
    variable: 'treatment_exposed · polarity_score',
    dataType: 'Boolean (0/1) · Float [-1.0, +1.0]',
    collectionSource: 'Kobo Q6–Q7 / Delivery Ledger Join',
    formatRule: 'Likert 1–5 auto-scaled (-0.9 to +0.9); Ledger overrides missing treatment tags',
    modelingRole: 'Core outcome (Y) and treatment (T) variables for LightGBM & DML Causal ROI.',
  },
  {
    domain: '5. Statutory Attribution & Time',
    variable: 'mandate_claimed · true_mandate · timestamp',
    dataType: 'Mandate Enum · ISO-8601 Date',
    collectionSource: 'Kobo Q8b / Fourth Schedule Rules / File Timestamp',
    formatRule: 'NG-CDF | County Executive | National / KeRRA; YYYY-MM-DD HH:MM',
    modelingRole: 'Detects credit hijacking & feeds +30/+60/+90 day LightGBM trajectory curves.',
  },
  {
    domain: '6. Physical Asset Verification Media',
    variable: 'site_photo_exif · satellite_polygon',
    dataType: 'JPEG Image · GeoJSON Boundary',
    collectionSource: 'Coordinator Smartphone / Sentinel-2 Pass',
    formatRule: 'Timestamp + GPS proximity check before marking treatment_exposed = 1',
    modelingRole: 'Confirms clinics have real medicine & roads have real tarmac prior to rallies.',
  },
];

const WARD_ZONE_ROTATION = [
  {
    dayWindow: 'Monday & Tuesday',
    zoneFocus: 'Health Clinics, Boreholes & Ward Feeder Junctions (Zones A & B)',
    shifts: '07:00–10:30 AM (Mothers & Clinic queues) · 15:30–18:00 PM (Bodaboda & Commuters)',
    quotaTarget: '30% of weekly ward quota (prioritizing Parents & Water Access)',
  },
  {
    dayWindow: 'Wednesday & Thursday',
    zoneFocus: 'Open-Air Markets, Agro-Vets & Rural Sub-Locations (Zones C & D)',
    shifts: '09:30–14:30 PM (Market day traders & farmers) · Every 5th stall skip interval',
    quotaTarget: '35% of weekly ward quota (prioritizing Market Traders & Rural Access)',
  },
  {
    dayWindow: 'Friday & Saturday',
    zoneFocus: 'Town Stages, TVET/School Gates, Estate Gates & Livestock Auctions',
    shifts: '08:00–12:00 PM (Bursary parents & elders) · 14:00–17:30 PM (Youth & Retailers)',
    quotaTarget: '25% of weekly ward quota + Public WhatsApp Chat Export & Kobo CSV sync',
  },
  {
    dayWindow: 'Sunday & Overnight QA',
    zoneFocus: 'Supervisor GPS Audit, Church/Mosque Baraza Listening & USSD Deduplication',
    shifts: 'Sunday afternoon homestead walks (every 3rd house) + 18:00 weekly data merge',
    quotaTarget: '10% quota + 10% phone back-checks to eliminate enumerator fabrication',
  },
];

const COLLECTION_METHODS_DETAIL = [
  {
    method: 'Method A: Offline CAPI Mobile Surveys (KoboCollect / ODK / Google Forms)',
    coverageShare: '45% of total volume (High statistical control)',
    tools: 'Android 8+ smartphones ($65–$90), free KoboCollect app, powerbank, laminated Ward/Sector showcard',
    executionProtocol: [
      'Recruit 3 to 5 local ward enumerators who speak the ward’s local dialect, Swahili, and English fluently.',
      'Load the pre-built Kobo XLSForm (downloadable below) onto KoboCollect so forms work completely offline in remote sub-locations without cellular data.',
      'Open every 60-second interview with the neutral script: "Hello, we are conducting an independent local public services check on clinics, water, roads, and schools—we do not ask your name or National ID."',
      'Require GPS point capture (blurred at ward center before modeling) and enforce a minimum 35-second interview duration timer so speed-clicked fake forms are rejected.',
    ],
    antiBiasControl:
      'Strict skip-rule sampling (interview every 5th person/stall) prevents enumerators from chatting only with idle friends at motorbike stages.',
  },
  {
    method: 'Method B: Two-Way USSD Shortcode & Toll-Free SMS Polls',
    coverageShare: '30% of total volume (High rural & feature-phone reach)',
    tools: "Africa's Talking or SMSLeopards Kenyan Shortcode/USSD Gateway, laminated market & clinic notice posters",
    executionProtocol: [
      'Configure a zero-cost or reverse-billed 3-step USSD menu (*384*XX#) promoted during bursary notifications, market announcements, and radio call-ins.',
      'Step 1 asks Ward Number (1–N); Step 2 asks Priority Service (1=Clinics, 2=Water, 3=Roads, 4=Bursaries, 5=Markets); Step 3 asks Service Working? (1=Yes, 2=No) + open SMS reply.',
      'Export weekly inbox logs straight to CSV without manually deleting phone numbers—ImaraTrack scrubs MSISDN numbers deterministically.',
      'Hash normalized sender IDs locally across rolling 14-day windows to reject repeat spamming from single handsets.',
    ],
    antiBiasControl:
      'Because younger literate phone owners reply more often via SMS, Deep-MRP re-weights responses against IEBC registered voter totals by ward.',
  },
  {
    method: 'Method C: Public WhatsApp & Community Forum Exports',
    coverageShare: '18% of total volume (Early crisis & rumor radar)',
    tools: 'WhatsApp Mobile App on 1 dedicated monitoring handset (No automated scraping scripts required)',
    executionProtocol: [
      'Maintain a strict registry of open/public constituency welfare, market trader, and development WhatsApp groups (never private one-on-one chats).',
      'Every Friday at 17:00, the listening coordinator opens Group Info -> Export Chat -> selects "Without Media" to output a clean .txt file.',
      'Drag the raw .txt file directly into ImaraTrack’s Multi-Feed Merger along with the group’s default ward assignment.',
      'The built-in parser strips system notifications, masks +254 / 07xx numbers automatically, and clusters identical overnight copy-paste attacks.',
    ],
    antiBiasControl:
      'Mandatory MinHash LSH bot clustering isolates organized troll rings so 30 forwards of one smear script count once as a disinformation flag, never as 30 real voters.',
  },
  {
    method: 'Method D: Vernacular & Swahili FM Radio Call-In Desk',
    coverageShare: '7% of total volume (Sarcasm & rural sentiment safeguard)',
    tools: 'PC / Android FM radio stream recorder, Audacity, standardized Radio Call Log CSV',
    executionProtocol: [
      'Assign one Broadcast Desk Analyst to log 06:00–09:00 AM and 17:00–20:00 PM public accountability call-in shows on dominant county FM stations.',
      'Record one row per citizen caller capturing Station Name, Language Spoken, Ward Mentioned, Service Topic, Vocal Sarcasm Flag (Yes/No), and translated English summary.',
      'Mark ironic or mocking praise ("Congratulations on the swimming pool in our potholes!") so vocal sarcasm inverts into true negative polarity.',
      'Upload the weekly Radio CSV alongside Kobo and WhatsApp exports in Module 02.',
    ],
    antiBiasControl:
      'Reaches non-text rural elders and smallholder farmers who phone vernacular radio but never fill out smartphone forms or join town WhatsApp groups.',
  },
  {
    method: 'Method E: Paper-Backup Tally & Market Baraza Sheets (Failure Fallback)',
    coverageShare: 'Offline contingency for heavy rains, power outages, or elder barazas',
    tools: 'Waterproof clipboard, A4 pre-printed 8-column Ward Tally Grid, pen',
    executionProtocol: [
      'Whenever smartphone batteries die or torrential rains disable touchscreens, canvassers switch seamlessly to printed 8-column tally cards matching Q1–Q8 exactly.',
      'Complete at most 15 interviews per paper sheet and snap a verification photo of the sheet before returning to town.',
      'The Data Clerk transcribes paper cards into Google Forms or CSV the same evening so daily trajectories never suffer blind gaps.',
    ],
    antiBiasControl:
      'Sequential serial numbers printed on paper forms guarantee zero duplicate transcription.',
  },
  {
    method: 'Method F: Administrative Ground-Truth Ledger & Physical Proof Verification',
    coverageShare: '100% Ward Join Spine (Mandatory causal denominator)',
    tools: 'IEBC Ward Voter Summary, NG-CDF Disbursement Schedule, County IFMIS Ledger, Site Photos',
    executionProtocol: [
      'Before any causal ROI calculation runs, compile a single Ward x Service matrix indicating where projects are genuinely complete and operational (1) versus stalled, unstarted, or out of stock (0).',
      'Never rely solely on contractor payment certificates: require coordinator phone photos in Module 07 confirming clinic shelves hold medicine or water kiosks actually pump water.',
      'Enter final delivery truth inside the Ward Service Delivery Ledger so every voter comment inherits verified treatment status automatically.',
    ],
    antiBiasControl:
      'Eliminates "paper-project" bias where administrations credit incomplete buildings that voters actually resent.',
  },
];

const TOOLKIT_STACK = [
  {
    category: 'Mobile Capture',
    toolName: 'KoboCollect / ODK / Google Forms',
    costTier: 'Free (Open Source)',
    purpose: 'Offline Android data capture in zero-network rural wards; one-click CSV exports.',
  },
  {
    category: 'USSD & SMS Polls',
    toolName: "Africa's Talking / SMSLeopards",
    costTier: 'Pay-As-You-Go Low Cost',
    purpose: 'Feature-phone USSD menus (*384*#) & two-way SMS hotlines across markets & clinics.',
  },
  {
    category: 'Spatial Planning',
    toolName: 'QGIS + IEBC Ward Shapefiles',
    costTier: 'Free (Open Source)',
    purpose: 'Assign non-overlapping polling-station zones so canvassers never crowd one tarmac junction.',
  },
  {
    category: 'Audio & Radio',
    toolName: 'Audacity / Radio Stream Recorder',
    costTier: 'Free (Open Source)',
    purpose: 'Captures morning & evening FM call-in shows for sarcasm-aware transcription logging.',
  },
  {
    category: 'Live Cloud Database',
    toolName: 'Firebase Firestore (Spark Free Tier)',
    costTier: 'Free Tier (Real-Time Sync)',
    purpose: 'Stores scrubbed daily observations, custom constituencies, and daily LightGBM checkpoints.',
  },
  {
    category: 'Cleaning & ML Engine',
    toolName: 'ImaraTrack Merger + LightGBM + DML',
    costTier: 'Built-In (Browser Native)',
    purpose: 'Joins multi-channel exports, masks PII, quarantines bots, and trains causal ROI models.',
  },
];

export const DataCollectionMasterplanModule: React.FC<DataCollectionMasterplanModuleProps> = ({
  constituency,
  onSelectConstituency,
  onGoToUploadCleaning,
}) => {
  // Interactive Sample Size & Ward Coverage Simulator Parameters
  const [confidenceLevel, setConfidenceLevel] = useState<90 | 95 | 99>(95);
  const [marginOfErrorPct, setMarginOfErrorPct] = useState<number>(2.5);
  const [designEffect, setDesignEffect] = useState<number>(1.35);
  const [minWardFloor, setMinWardFloor] = useState<number>(600);
  const [interviewsPerEnumeratorPerDay, setInterviewsPerEnumeratorPerDay] = useState<number>(28);
  const [activeTab, setActiveTab] = useState<
    'sampling' | 'coverage' | 'methods' | 'dictionary' | 'qa' | 'directory'
  >('sampling');

  const zScore = confidenceLevel === 99 ? 2.576 : confidenceLevel === 95 ? 1.96 : 1.645;
  const eProp = marginOfErrorPct / 100;

  // Compute Cochran Sample Size + Ward-by-Ward Allocation Plan
  const samplingPlan = useMemo(() => {
    const N = constituency.registeredVoters;
    const p = 0.5; // maximum variance conservative binomial prior
    const n0 = (zScore * zScore * p * (1 - p)) / (eProp * eProp);
    const nFpc = n0 / (1 + (n0 - 1) / Math.max(1, N));
    const constituencyCochran = Math.ceil(nFpc * designEffect);
    // Distribute registered voters across wards using inverse-elasticity realistic weighting or equal baseline
    const rawWeights = constituency.wards.map((w, idx) => 0.85 + ((idx % 3) * 0.12 + w.swingElasticity * 0.15));
    const sumW = rawWeights.reduce((s, v) => s + v, 0);

    const wardRows = constituency.wards.map((w, idx) => {
      const share = rawWeights[idx] / sumW;
      const estRegisteredVoters = Math.round(N * share);
      // Proportionate statistical share adjusted to guarantee stable LightGBM/subgroup ward floor
      const propCochran = Math.ceil(constituencyCochran * share);
      const monthlyTarget = Math.max(minWardFloor, propCochran);
      const pollingUnits = Math.max(6, Math.round(estRegisteredVoters / 2400));
      const dailyTarget = Math.ceil(monthlyTarget / 24); // 24 active field days/month
      const enumeratorsNeeded = Math.max(2, Math.ceil(dailyTarget / interviewsPerEnumeratorPerDay));

      return {
        wardId: w.id,
        wardName: w.name,
        estRegisteredVoters,
        pollingUnits,
        monthlyTarget,
        weeklyTarget: Math.ceil(monthlyTarget / 4),
        dailyTarget,
        perUnitMonthlyQuota: Math.ceil(monthlyTarget / pollingUnits),
        enumeratorsNeeded,
        parentsQuota: Math.round(monthlyTarget * 0.34),
        tradersQuota: Math.round(monthlyTarget * 0.28),
        youthQuota: Math.round(monthlyTarget * 0.22),
        periUrbanQuota: Math.round(monthlyTarget * 0.16),
      };
    });

    const totalMonthlyTarget = wardRows.reduce((s, r) => s + r.monthlyTarget, 0);
    const totalPollingUnits = wardRows.reduce((s, r) => s + r.pollingUnits, 0);
    const totalEnumerators = wardRows.reduce((s, r) => s + r.enumeratorsNeeded, 0);

    return {
      constituencyCochran,
      totalMonthlyTarget,
      totalPollingUnits,
      totalEnumerators,
      wardRows,
    };
  }, [constituency, zScore, eProp, designEffect, minWardFloor, interviewsPerEnumeratorPerDay]);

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

  const handleDownloadWardSamplingCsv = () => {
    const headers =
      'ward_name,est_registered_voters,polling_units,monthly_target_rows,weekly_target_rows,daily_target_rows,rows_per_polling_unit,enumerators_assigned,parents_quota_34pct,traders_quota_28pct,youth_quota_22pct,periurban_quota_16pct\n';
    const lines = samplingPlan.wardRows
      .map(
        (r) =>
          `"${r.wardName}",${r.estRegisteredVoters},${r.pollingUnits},${r.monthlyTarget},${r.weeklyTarget},${r.dailyTarget},${r.perUnitMonthlyQuota},${r.enumeratorsNeeded},${r.parentsQuota},${r.tradersQuota},${r.youthQuota},${r.periUrbanQuota}`
      )
      .join('\n');
    const blob = new Blob([headers + lines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imaratrack-ward-sampling-plan-${constituency.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 1. Masterplan Header & Executive Summary Strip */}
      <section className="rounded-xl bg-slate-900 text-slate-100 border border-slate-800 p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-mono text-blue-300">
              01. Complete Field Operations, Sampling & Data Architecture Manual
            </p>
            <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-white">
              {constituency.name} End-to-End Data Collection Masterplan
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every machine learning prediction in ImaraTrack depends on clean, demographically balanced field capture. Below is the complete blueprint covering statistical sample sizes, ward and polling-unit spatial coverage, exact variable schemas, collection tools, fraud controls, and Kenya Data Protection Act safeguards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadWardSamplingCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Ward Quotas (.csv)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadKoboXlsForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-emerald-700 hover:bg-emerald-600 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Download Kobo XLSForm</span>
            </button>
            <button
              type="button"
              onClick={onGoToUploadCleaning}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Go to Upload & Cleaning</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="pt-4 border-t border-slate-800 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'sampling', label: '1. Sample Size Calculator & Ward Quotas' },
              { id: 'coverage', label: '2. Ward & Polling-Unit Spatial Coverage' },
              { id: 'methods', label: '3. All 6 Capture Methods & Field Scripts' },
              { id: 'dictionary', label: '4. Full Data Types, 8-Q Form & Toolkit' },
              { id: 'qa', label: '5. Anti-Fraud QA, Privacy & Staffing' },
              {
                id: 'directory',
                label: `6. National Directory (${TOTAL_COUNTIES} Counties · ${TOTAL_CONSTITUENCIES} Const · ${TOTAL_WARDS.toLocaleString()} Wards)`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: SAMPLE SIZES & WARD QUOTAS */}
      {activeTab === 'sampling' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Interactive Cochran + Design Effect Calculator Controls */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-5">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Statistical Sample Size Formula & Controls
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Combines Finite-Population Cochran estimation with cluster design effects (DEFF) and per-ward LightGBM subgroup floors.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-900 text-slate-100 border border-slate-800 text-xs space-y-1">
                <p className="font-mono text-blue-300">
                  n = [ (Z² · p(1−p) / e²) / (1 + n₀ / N) ] × DEFF
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  For {constituency.name} (N = {constituency.registeredVoters.toLocaleString()} registered voters), pure constituency precision needs{' '}
                  <strong className="text-white">{samplingPlan.constituencyCochran.toLocaleString()}</strong> interviews, while full ward-by-ward & demographic disaggregation enforces a minimum ward floor.
                </p>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Confidence Level (Z-Score)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                    {([90, 95, 99] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setConfidenceLevel(lvl)}
                        className={`py-1.5 font-mono font-semibold rounded transition-colors ${
                          confidenceLevel === lvl
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {lvl}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Allowed Margin of Error (e)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                      ±{marginOfErrorPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={5.0}
                    step={0.5}
                    value={marginOfErrorPct}
                    onChange={(e) => setMarginOfErrorPct(Number(e.target.value))}
                    className="w-full"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Strict (±1.0%)</span>
                    <span>Standard (±2.5%)</span>
                    <span>Rapid (±5.0%)</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Cluster Design Effect Multiplier (DEFF)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      {designEffect.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={2.0}
                    step={0.05}
                    value={designEffect}
                    onChange={(e) => setDesignEffect(Number(e.target.value))}
                    className="w-full"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Adjusts up from 1.0× to offset clustering inside shared polling centers & USSD self-selection.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Minimum Monthly Floor per Ward (4 Voter Groups)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                      {minWardFloor.toLocaleString()} rows/ward
                    </span>
                  </div>
                  <input
                    type="range"
                    min={300}
                    max={4800}
                    step={300}
                    value={minWardFloor}
                    onChange={(e) => setMinWardFloor(Number(e.target.value))}
                    className="w-full"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Higher floors give LightGBM & DML enough rows per ward-sector cell across all 4 voter segments. (Set 4,000+ for full 20,000-row monthly targets.)
                  </p>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Daily Quota per Field Enumerator
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      {interviewsPerEnumeratorPerDay} interviews/day
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={45}
                    step={1}
                    value={interviewsPerEnumeratorPerDay}
                    onChange={(e) => setInterviewsPerEnumeratorPerDay(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            {/* Live Totals KPI & Proportional Allocation Rationale */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Constituency Monthly Sample
                  </p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                    {samplingPlan.totalMonthlyTarget.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Cochran floor: {samplingPlan.constituencyCochran.toLocaleString()} · Balanced across {constituency.wards.length} wards
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Estimated Polling Units Covered
                  </p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                    {samplingPlan.totalPollingUnits}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    100% ward reach · Rotating sub-location schedules
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Field Team Headcount Needed
                  </p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {samplingPlan.totalEnumerators} enumerators
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Plus 1 Data Supervisor & 1 Broadcast Desk Analyst
                  </p>
                </div>
              </div>

              {/* Ward-by-Ward Stratified Quota Table */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Ward-by-Ward Monthly Quotas, Polling Unit Targets & Demographic Splits
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Enforces exact segment balance inside every single ward: Parents 34% · Traders 28% · Youth 22% · Peri-Urban 16%
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-3 font-medium">Ward Name</th>
                        <th className="py-2.5 px-3 font-medium text-right">Est. Voters</th>
                        <th className="py-2.5 px-3 font-medium text-right">Polling Units</th>
                        <th className="py-2.5 px-3 font-medium text-right">Monthly Target</th>
                        <th className="py-2.5 px-3 font-medium text-right">Daily / Team</th>
                        <th className="py-2.5 px-3 font-medium text-right">Parents / Traders / Youth / Rural</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {samplingPlan.wardRows.map((row) => (
                        <tr key={row.wardId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-3 font-sans font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.wardName}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                            {row.estRegisteredVoters.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                            {row.pollingUnits} ({row.perUnitMonthlyQuota}/unit)
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-blue-700 dark:text-blue-400">
                            {row.monthlyTarget.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.dailyTarget}/d · {row.enumeratorsNeeded} staff
                          </td>
                          <td className="py-2.5 px-3 text-right text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {row.parentsQuota} · {row.tradersQuota} · {row.youthQuota} · {row.periUrbanQuota}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SPATIAL COVERAGE PER WARD & POLLING UNIT */}
      {activeTab === 'coverage' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-5">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex items-center gap-2 text-xs font-mono text-blue-700 dark:text-blue-400">
                <MapPin className="w-4 h-4" />
                <span>4-Tier Multi-Stage Polling-Unit Sampling Protocol</span>
              </div>
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                How Coverage Inside Every Ward & Polling Unit Works Without Town-Center Bias
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Lazy campaign surveys camp outside the main bus stage at the ward headquarters and call it &ldquo;ward feedback.&rdquo; ImaraTrack enforces geographic dispersion across every sub-location and polling unit using a strict 4-tier protocol:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                {
                  tier: 'Tier 1 · Ward Mandatory Floor',
                  title: '100% of Wards Covered Every Week',
                  rule: 'Every single ward in the constituency receives non-zero enumerator assignments weekly. Swing wards with high elasticity receive 1.3x proportional weighting.',
                },
                {
                  tier: 'Tier 2 · Polling Unit Zones A–D',
                  title: 'Map Every Polling Center Before Dispatch',
                  rule: 'Cluster all polling centers into 4 geographic quadrants per ward (Town Core, Peri-Urban Belt, Market Corridor, Remote Feeder Tracks). Enumerators rotate daily.',
                },
                {
                  tier: 'Tier 3 · Location & Time Intercepts',
                  title: 'Prevent Time-of-Day Bias',
                  rule: 'Mornings (07:00–10:30) cover clinics & water kiosks; Midday (11:00–14:30) covers markets; Afternoons (15:00–18:30) cover motorbike stages & commuter junctions.',
                },
                {
                  tier: 'Tier 4 · Random Skip Interval Rule',
                  title: 'Zero Convenient-Friend Interviews',
                  rule: 'Market stalls use a 5th-stall skip count; rural feeder homesteads use every 3rd household walk rule. Coordinators are prohibited from interviewing relatives or party officials.',
                },
              ].map((card) => (
                <div
                  key={card.tier}
                  className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <p className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                    {card.tier}
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{card.title}</h3>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{card.rule}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Ward Rotation Schedule */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                7-Day Ward & Sub-Location Rotation Calendar
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {WARD_ZONE_ROTATION.map((rot) => (
                <div
                  key={rot.dayWindow}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {rot.dayWindow}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      {rot.quotaTarget}
                    </span>
                  </div>
                  <p className="font-medium text-blue-700 dark:text-blue-400">{rot.zoneFocus}</p>
                  <p className="text-slate-600 dark:text-slate-400">{rot.shifts}</p>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-lg bg-slate-900 text-slate-100 border border-slate-800 text-xs space-y-1.5">
              <p className="font-semibold text-white">
                How Off-Grid Rural Sub-Locations & Non-Smartphone Elders Are Covered
              </p>
              <p className="text-slate-300 leading-relaxed">
                Areas lacking 3G/4G mobile towers are never skipped: KoboCollect caches completed forms locally in SQLite on the enumerator’s Android phone (storing up to 5,000+ interviews offline) and transmits automatically as soon as the motorbike coordinator rides back into ward-center coverage each evening. Non-literate and non-smartphone elders are interviewed orally in their preferred local dialect by matching enumerators rather than relying on digital USSD/WhatsApp feeds.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALL 6 CAPTURE METHODS & SCRIPTS */}
      {activeTab === 'methods' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Neutral Spoken Opening Script (Mandatory Before Every Field Interview)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                  English Standard Greeting (60-Second Service Audit)
                </p>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed italic">
                  &ldquo;Good morning. We are conducting a short 60-second independent check on local public services here in [Ward Name]—specifically clinics, clean water, roads, and school bursaries. We will NOT ask for your name, ID number, or phone number. May I ask which service matters most to your household today?&rdquo;
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  Swahili Standard Greeting (Utafiti wa Huduma za Umma)
                </p>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed italic">
                  &ldquo;Habari. Tunafanya ukaguzi mfupi wa dakika moja kuhusu hali halisi ya huduma za umma hapa wadi ya [Jina la Wadi]—kama zahanati, maji, barabara na basari za shule. Hatukuulizi jina wala nambari ya kitambulisho au simu. Ni huduma ipi muhimu zaidi kwako wiki hii?&rdquo;
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {COLLECTION_METHODS_DETAIL.map((m) => (
              <div
                key={m.method}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs flex flex-col justify-between gap-4 text-xs"
              >
                <div className="space-y-3">
                  <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {m.method}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-blue-700 dark:text-blue-400">
                      {m.coverageShare}
                    </p>
                    <p className="mt-1 text-slate-500 dark:text-slate-400">
                      <strong className="text-slate-700 dark:text-slate-300">Required Tools:</strong> {m.tools}
                    </p>
                  </div>

                  <ol className="space-y-2 text-slate-700 dark:text-slate-300">
                    {m.executionProtocol.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                          0{i + 1}.
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Anti-Bias Control:{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">{m.antiBiasControl}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Original 5-Channel Operational Cadence Summary */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Channel Cadence, Accepted Files & Monthly Volume Share
              </h3>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {COLLECTION_CHANNEL_SOPS.map((sop) => (
                <div key={sop.id} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{sop.feedTitle}</p>
                    <p className="font-mono text-[11px] text-blue-700 dark:text-blue-400">
                      {sop.targetMonthlyShare}
                    </p>
                  </div>
                  <div className="md:col-span-4 text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-800 dark:text-slate-200">Assigned Role:</strong> {sop.collectorRole}
                  </div>
                  <div className="md:col-span-4 text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-800 dark:text-slate-200">File Accepted:</strong> {sop.exportFormatAccepted}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DATA TYPES, 8-Q FORM & TOOLKIT */}
      {activeTab === 'dictionary' && (
        <div className="space-y-6">
          {/* Complete Variable & Data Types Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Complete Variable Dictionary & Required Data Types
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Exact schema definitions for quantitative, textual, geospatial, and administrative inputs across the entire pipeline.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Data Domain</th>
                    <th className="py-2.5 px-4 font-medium">Columns / Fields</th>
                    <th className="py-2.5 px-4 font-medium">Data Type</th>
                    <th className="py-2.5 px-4 font-medium">Validation & Scale</th>
                    <th className="py-2.5 px-4 font-medium">Why It Matters in Modeling</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {DATA_DICTIONARY_SPEC.map((d) => (
                    <tr key={d.domain} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {d.domain}
                      </td>
                      <td className="py-3 px-4 font-mono text-blue-700 dark:text-blue-400">
                        {d.variable}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {d.dataType}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{d.formatRule}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{d.modelingRole}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 8-Question Mobile Instrument + Hardware/Software Toolkit */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Standard 8-Question KoboCollect / Google Forms Instrument
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadKoboXlsForm}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Download XLSForm CSV
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {MOBILE_FORM_FIELDS.map((q) => (
                  <div key={q.qNumber} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {q.qNumber}. {q.questionLabel}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {q.choicesOrValidation}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-blue-700 dark:text-blue-400 shrink-0">
                      {q.csvColumn}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <Wrench className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  End-to-End Tools & Infrastructure Stack
                </h3>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {TOOLKIT_STACK.map((t) => (
                  <div key={t.toolName} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {t.toolName}
                      </span>
                      <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                        {t.costTier}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500">{t.category}</p>
                    <p className="text-slate-600 dark:text-slate-400">{t.purpose}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ANTI-FRAUD QA, PRIVACY & STAFFING */}
      {activeTab === 'qa' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Field Fraud (&ldquo;Curbstoning&rdquo;) Prevention & Supervisor Audits
              </h2>
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              The biggest threat to any campaign field operation is enumerator fabrication—sitting in a café and inventing 30 interviews. Every weekly batch passes four mandatory supervisor gates:
            </p>
            <ul className="space-y-2.5 text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>GPS Point Dispersion Check:</strong> Reject any enumerator whose daily 25 interviews all drop within a single 30-meter radius unless stationed at an official busy open-air market.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Interview Speed Trap (&lt;35 Seconds):</strong> KoboCollect metadata logs start and end timestamps. Forms submitted in under 35 seconds trigger automatic manual review.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Straight-Lining & Duplicate Quote Scan:</strong> Submitting 10 identical rating patterns or nearly identical remark sentences flags immediately in ImaraTrack’s MinHash LSH filter.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>10% Weekly Supervisor Physical Re-Visit:</strong> Each Sunday, the Data Quality Supervisor physically visits one randomly chosen zone per ward to confirm enumerators actually walked the route.
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Kenya Data Protection Act (2019) & PII Safeguards
                </h2>
              </div>
              <ul className="space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>• <strong>Data Minimization:</strong> Never record voter National IDs, full names, or household gate numbers inside survey columns.</li>
                <li>• <strong>Automatic MSISDN Scrubbing:</strong> Phone numbers inside imported SMS or WhatsApp exports are stripped into <span className="font-mono">[REDACTED_PHONE]</span> prior to ML training, Gemini cloud briefings, or Firestore persistence.</li>
                <li>• <strong>Plausible Deniability (ε-LDP):</strong> Binary sensitive vote indicators undergo randomized response perturbation before aggregate dashboard synchronization.</li>
                <li>• <strong>Verified Team Access Only:</strong> Live Firestore collections restrict read/write strictly to authenticated coordinators with verified emails.</li>
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recommended Field Command Team ({constituency.name})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <div className="py-2 flex justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    Ward Field Enumerators (Distributed across {constituency.wards.length} wards)
                  </span>
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    {samplingPlan.totalEnumerators} staff
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    Broadcast & WhatsApp Listening Desk (Radio + Group Exports)
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    1–2 analysts
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    Data Quality Lead (Ledger Verification + Multi-Feed Upload + Firestore Sync)
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    1 supervisor
                  </span>
                </div>
              </div>
              <div className="pt-2 flex items-center justify-between gap-2">
                <span className="text-slate-500">
                  Segmented Demographic Reference: {DEFAULT_DEMOGRAPHICS.join(', ')}
                </span>
                <ClipboardCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: NATIONAL 47 COUNTIES / 290 CONSTITUENCIES / 1,450 WARDS DIRECTORY */}
      {activeTab === 'directory' && (
        <KenyaDirectoryBrowser
          activeConstituencyId={constituency.id}
          onSelectConstituency={(id) => {
            onSelectConstituency?.(id);
            setActiveTab('sampling');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
    </div>
  );
};
