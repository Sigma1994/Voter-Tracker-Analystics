import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  ClipboardList,
  Database,
  Eye,
  GitBranch,
  Layers,
  Menu,
  Mic,
  Moon,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  addLiveRecordToCloud,
  batchUploadLiveRecordsToCloud,
  CloudBriefingLog,
  CloudConstituencyDoc,
  CloudDailySnapshot,
  CloudLiveRecord,
  deleteCloudDocument,
  NewLiveObservationInput,
  saveBriefingLogToCloud,
  saveConstituencyToCloud,
  saveDailySnapshotToCloud,
  subscribeBriefingLogs,
  subscribeConstituencies,
  subscribeDailySnapshots,
  subscribeLiveRecords,
  todayDateKey,
  updateLiveRecordStatusInCloud,
} from './services/firestoreSyncService';
import { CONSTITUENCIES, ConstituencyProfile } from './data/civicData';
import {
  getKenyaConstituencyMeta,
  getOrHydrateKenyaConstituency,
  KENYA_CONSTITUENCY_INDEX,
  KENYA_COUNTIES,
  TOTAL_CONSTITUENCIES,
  TOTAL_COUNTIES,
  TOTAL_WARDS,
} from './data/kenyaAdminDirectory';
import {
  CivicRecord,
  CleaningConfig,
  createCustomConstituencyProfile,
  CustomConstituencyConfig,
  DEFAULT_CLEANING_CONFIG,
  generateCivicDataset,
  mergeMultiFeedSources,
  parseAndOnboardCsv,
  StagedFeedInput,
  trainStatisticalPipeline,
} from './engine/civicAnalyticsEngine';
import {
  EngineMode,
  generateLocalTacticalBriefing,
  TacticalBriefingResult,
} from './engine/localBriefingEngine';
import {
  DEFAULT_ML_HYPERPARAMS,
  LightGBMHyperparams,
} from './engine/mlModels';
import { DatasetStudioModule } from './components/DatasetStudioModule';
import { TrajectoryModule } from './components/TrajectoryModule';
import { CausalAllocatorModule } from './components/CausalAllocatorModule';
import { MandateGraphModule } from './components/MandateGraphModule';
import { SpeechNlpModule } from './components/SpeechNlpModule';
import { IntegrityModule } from './components/IntegrityModule';
import { VisionAuditModule } from './components/VisionAuditModule';
import { LiveDashboardModule } from './components/LiveDashboardModule';
import { TechCrashCourseModule } from './components/TechCrashCourseModule';
import { DataCollectionMasterplanModule } from './components/DataCollectionMasterplanModule';

type ModuleKey =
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

const NAV_ITEMS: { key: ModuleKey; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'live', label: '00. Live Analytics & DB', shortLabel: 'Live Analytics', icon: BarChart3 },
  { key: 'collection', label: '01. Data Collection Plan', shortLabel: 'Collection Plan', icon: ClipboardList },
  { key: 'dataset', label: '02. Data Upload & Cleaning', shortLabel: 'Upload & Clean', icon: Database },
  { key: 'trajectory', label: '03. Winning Hearts & Forecast', shortLabel: 'Hearts & Forecast', icon: Activity },
  { key: 'causal', label: '04. Service ROI & Budget', shortLabel: 'Service ROI', icon: SlidersHorizontal },
  { key: 'mandate', label: '05. Credit & Mandate Audit', shortLabel: 'Credit Audit', icon: GitBranch },
  { key: 'speech', label: '06. Voter Voice & Priorities', shortLabel: 'Voter Voice', icon: Mic },
  { key: 'integrity', label: '07. Bot & Attack Filter', shortLabel: 'Bot Filter', icon: ShieldAlert },
  { key: 'vision', label: '08. Project Proof (Vision)', shortLabel: 'Project Proof', icon: Eye },
  { key: 'matrix', label: '09. Tech Crash Course', shortLabel: 'Crash Course', icon: Layers },
];

const TECH_STEP_GUIDE: {
  paradigm: string;
  models: string;
  moduleKey: ModuleKey;
  dataRequired: string;
  steps: [string, string, string];
  whyEffective: string;
}[] = [
  {
    paradigm: 'Trainable LightGBM Predictive ML',
    models: 'Histogram Leaf-Wise LightGBM (Outcome, Propensity, L2 Regressor)',
    moduleKey: 'trajectory',
    dataRequired: 'IEBC Ward Register + 20,000+ cleaned voter records (80/20 Train/Validation split)',
    steps: [
      'Quantile-bins features and grows leaf-wise gradient boosted trees with L2 regularization.',
      'Trains Outcome and Propensity LightGBM classifiers to validate ROC-AUC, LogLoss, and feature gain.',
      'Feeds LightGBM L2 Regressor outputs into the 90-day ward vote forecast.',
    ],
    whyEffective: 'Replaces guesswork and raw poll bias with real trainable ML models validated on holdout data.',
  },
  {
    paradigm: 'Causal AI / Econometrics (DML)',
    models: 'Double/Debiased Machine Learning (LightGBM Residuals + GRF)',
    moduleKey: 'causal',
    dataRequired: 'County/NG-CDF project delivery dates, KES budgets & LightGBM holdout residuals',
    steps: [
      'Trains a baseline outcome model m0(X) and a treatment propensity model e(X) using LightGBM.',
      'Computes orthogonalized DML residuals (Y - m0(X)) vs (T - e(X)) to strip wealth and ward bias.',
      'Ranks services by net votes won per KES 10M and optimizes your discretionary budget split.',
    ],
    whyEffective: 'Proves true causal vote lift per shilling spent so you prioritize projects that actually win hearts.',
  },
  {
    paradigm: 'Trainable NLP & Mandate Graph',
    models: 'Trainable Multinomial TF-IDF Classifier · Neo4j + RotatE',
    moduleKey: 'mandate',
    dataRequired: 'Cleaned citizen messages, Kenya Constitution Fourth Schedule & NG-CDF Act labels',
    steps: [
      'Scrubs phone numbers and learns n-gram log-odds weights across 3,000+ labeled civic texts.',
      'Classifies each message into NG-CDF, County Executive, or National Roads mandate.',
      'Flags credit-hijacking and misdirected blame with learned token evidence.',
    ],
    whyEffective: 'Protects your hard-earned approval when opponents claim credit for your projects or blame you for theirs.',
  },
  {
    paradigm: 'Multimodal Speech AI',
    models: 'Paza Whisper-v3-Turbo · WavLM Prosody',
    moduleKey: 'speech',
    dataRequired: 'Local FM radio call-in clips & voice notes (Swahili, Sheng, Dholuo, Kikuyu, Maa)',
    steps: [
      'Transcribes code-switched local radio speech and voice notes into clean English.',
      'Measures vocal pitch jumps to flag sarcastic praise disguised as compliments.',
      'Flips false positive scores into accurate dissatisfaction alerts by ward.',
    ],
    whyEffective: 'Catches mocking anger over empty clinics or muddy roads early, before it snowballs on election day.',
  },
  {
    paradigm: 'Discriminative Deep NLP',
    models: 'AfroXLMR-Large · SSEGCN · Span-ASTE · Conformal',
    moduleKey: 'speech',
    dataRequired: 'Cleaned citizen texts tagged with voter group (Traders, Parents, Youth)',
    steps: [
      'Pairs each voter complaint or praise directly to the exact service (e.g., drug shelves, stall roofs).',
      'Separates positive feedback from market traders from negative anger from clinic parents.',
      'Applies 95% confidence bounds so uncertain ward splits are clearly marked.',
    ],
    whyEffective: 'Stops one single average from hiding the specific voter group you are quietly losing.',
  },
  {
    paradigm: 'Graph Neural Networks',
    models: 'HTGNN (RGAT) · LaBSE · MinHash LSH',
    moduleKey: 'integrity',
    dataRequired: 'Timestamped WhatsApp/social messages with account hashes & text',
    steps: [
      'Fingerprints messages to spot identical copy-paste scripts pasted within minutes.',
      'Matches translated clone scripts across English, Swahili, and local languages.',
      'Quarantines synchronized overnight bot rings out of your campaign metrics.',
    ],
    whyEffective: 'Keeps your strategy focused on real voters rather than chasing paid rival troll campaigns.',
  },
  {
    paradigm: 'Computer Vision & VLM',
    models: 'Siamese SegFormer · Gemini Vision / Qwen2.5-VL',
    moduleKey: 'vision',
    dataRequired: 'Before/after satellite tiles, GPS project boundaries & coordinator site photos',
    steps: [
      'Aligns before-and-after satellite scans over road corridors and market sheds.',
      'Measures built tarmac square meters and solar roofing against contractor claims.',
      'Audits field photos of dispensary drug shelves to verify real medicine supply.',
    ],
    whyEffective: 'Ensures you never campaign on an empty clinic or unfinished road that damages voter trust.',
  },
  {
    paradigm: 'Dual-Mode Executive Synthesis',
    models: 'Trained LightGBM Synthesis · Gemini 4 Hydrogen LLM',
    moduleKey: 'trajectory',
    dataRequired: 'Trained LightGBM outputs, DML sector lifts, ward deficits & mandate flags',
    steps: [
      'Note: LLMs never compute mathematical predictions — LightGBM and DML do all scoring and forecasting.',
      'In Trained LightGBM mode, synthesizes actionable orders directly from fitted tree gains and residuals.',
      'In Gemini Cloud mode, formats those exact LightGBM outputs into an executive cabinet memo.',
    ],
    whyEffective: 'Combines rigorous, auditable LightGBM predictions with clear executive campaign orders.',
  },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('live');
  const [customConstituencies, setCustomConstituencies] = useState<ConstituencyProfile[]>([]);
  const [countyFilter, setCountyFilter] = useState<string>('all');
  const [constituencyId, setConstituencyId] = useState<string>(CONSTITUENCIES[0].id);
  const [datasetCount, setDatasetCount] = useState<number>(24000);
  const [seedOffset, setSeedOffset] = useState<number>(1);
  const [customRecords, setCustomRecords] = useState<CivicRecord[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [onboardingNotice, setOnboardingNotice] = useState<string | null>(null);

  // Firebase Auth & Firestore Real-Time State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState<boolean>(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [cloudConstituencies, setCloudConstituencies] = useState<CloudConstituencyDoc[]>([]);
  const [cloudLiveRecords, setCloudLiveRecords] = useState<CloudLiveRecord[]>([]);
  const [cloudSnapshots, setCloudSnapshots] = useState<CloudDailySnapshot[]>([]);
  const [cloudBriefings, setCloudBriefings] = useState<CloudBriefingLog[]>([]);

  const [epsilonLdp, setEpsilonLdp] = useState<number>(1.2);
  const [trollNeutralized, setTrollNeutralized] = useState<boolean>(true);
  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>(DEFAULT_CLEANING_CONFIG);
  const [mlHyperparams, setMlHyperparams] = useState<LightGBMHyperparams>(DEFAULT_ML_HYPERPARAMS);
  const [engineMode, setEngineMode] = useState<EngineMode>('local');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [avatarErr, setAvatarErr] = useState<boolean>(false);

  const [cloudBriefing, setCloudBriefing] = useState<TacticalBriefingResult | null>(null);
  const [briefingLoading, setBriefingLoading] = useState<boolean>(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthReady(true);
      if (!u) {
        setCloudConstituencies([]);
        setCloudLiveRecords([]);
        setCloudSnapshots([]);
        setCloudBriefings([]);
      }
    });
    return () => unsub();
  }, []);

  const cloudSyncReady = Boolean(authReady && authUser && authUser.emailVerified);

  // Attach Firestore onSnapshot real-time listeners only when authenticated & verified
  useEffect(() => {
    if (!cloudSyncReady || !authUser) return;
    const uid = authUser.uid;

    const unsubConst = subscribeConstituencies(
      uid,
      (items) => setCloudConstituencies(items),
      (err) => setCloudNotice(err.message)
    );
    const unsubLive = subscribeLiveRecords(
      uid,
      (items) => setCloudLiveRecords(items),
      (err) => setCloudNotice(err.message)
    );
    const unsubSnaps = subscribeDailySnapshots(
      uid,
      (items) => setCloudSnapshots(items),
      (err) => setCloudNotice(err.message)
    );
    const unsubBriefs = subscribeBriefingLogs(
      uid,
      (items) => setCloudBriefings(items),
      (err) => setCloudNotice(err.message)
    );

    return () => {
      unsubConst();
      unsubLive();
      unsubSnaps();
      unsubBriefs();
    };
  }, [cloudSyncReady, authUser]);

  const customAndCloudProfiles = useMemo(() => {
    const byId = new Map<string, ConstituencyProfile>();
    for (const cc of cloudConstituencies) byId.set(cc.profile.id, cc.profile);
    for (const c of customConstituencies) byId.set(c.id, c);
    return Array.from(byId.values());
  }, [cloudConstituencies, customConstituencies]);

  const constituency = useMemo(() => {
    const customMatch = customConstituencies.find((c) => c.id === constituencyId);
    if (customMatch) return customMatch;

    const baseOfficial = getOrHydrateKenyaConstituency(constituencyId);
    const cloudMatch = cloudConstituencies.find((c) => c.profile.id === constituencyId);

    if (cloudMatch && baseOfficial) {
      // Preserve curated/official speech, mandate, satellite & ward metrics while applying cloud-saved voters, budget & custom sectors
      return {
        ...baseOfficial,
        registeredVoters: cloudMatch.profile.registeredVoters,
        discretionaryBudgetM: cloudMatch.profile.discretionaryBudgetM,
        causalSectors:
          cloudMatch.profile.causalSectors.length > baseOfficial.causalSectors.length
            ? cloudMatch.profile.causalSectors
            : baseOfficial.causalSectors,
      };
    }

    if (cloudMatch) return cloudMatch.profile;
    return (
      baseOfficial ??
      getOrHydrateKenyaConstituency(CONSTITUENCIES[0].id) ??
      CONSTITUENCIES[0]
    );
  }, [constituencyId, customConstituencies, cloudConstituencies]);

  const knownConstituencyIds = useMemo(() => {
    const set = new Set<string>(KENYA_CONSTITUENCY_INDEX.map((c) => c.id));
    for (const c of customAndCloudProfiles) set.add(c.id);
    return set;
  }, [customAndCloudProfiles]);

  // Live 24,000+ record ingestion merged with persisted real-time Firestore records
  const baseRecords = useMemo(() => {
    if (customRecords) return customRecords;
    return generateCivicDataset(constituency, datasetCount, seedOffset);
  }, [constituency, datasetCount, seedOffset, customRecords]);

  const records = useMemo(() => {
    const cloudForActive = cloudLiveRecords.filter((lr) => lr.constituencyId === constituency.id);
    if (cloudForActive.length === 0) return baseRecords;

    const wardLookup = new Map(constituency.wards.map((w) => [w.name.toLowerCase(), w.id]));
    const fallbackWardId = constituency.wards[0]?.id ?? 'ward-1';

    const mappedCloud: CivicRecord[] = cloudForActive.map((lr, idx) => ({
      id: 900_000 + idx,
      constituencyId: lr.constituencyId,
      wardId: wardLookup.get(lr.wardName.toLowerCase()) ?? fallbackWardId,
      rawWardTag: lr.wardName,
      wardName: lr.wardName,
      dayOffset: lr.dayOffset,
      channel: lr.channel,
      language: lr.language,
      demographic: lr.demographic,
      sector: lr.sector,
      mandateClaimed: lr.mandateClaimed,
      trueMandate: lr.trueMandate,
      rawPolarity: lr.rawPolarity,
      sarcasmProbability: lr.sarcasmProbability,
      correctedPolarity: lr.correctedPolarity,
      hasPiiLeak: lr.hasPiiLeak,
      hasMissingWard: false,
      isBotCluster: lr.isBotCluster || lr.status === 'quarantined',
      botClusterId: lr.isBotCluster || lr.status === 'quarantined' ? 'Live Quarantined' : null,
      lshBucket: `CLOUD-${idx % 20}`,
      treatmentExposed: lr.treatmentExposed,
      sampleWeight: 1.05,
      ldpPerturbedVote: lr.correctedPolarity > 0 ? 1 : 0,
      rawExcerpt: lr.excerpt,
      excerpt: lr.excerpt,
    }));

    return [...mappedCloud, ...baseRecords];
  }, [cloudLiveRecords, constituency, baseRecords]);

  const trainedSummary = useMemo(
    () =>
      trainStatisticalPipeline(
        records,
        constituency,
        epsilonLdp,
        trollNeutralized,
        cleaningConfig,
        mlHyperparams
      ),
    [records, constituency, epsilonLdp, trollNeutralized, cleaningConfig, mlHyperparams]
  );

  // Instant Local Statistical Briefing computed directly from the active 24,000+ trained summary
  const localBriefing = useMemo(
    () => generateLocalTacticalBriefing(constituency, trainedSummary, epsilonLdp, trollNeutralized),
    [constituency, trainedSummary, epsilonLdp, trollNeutralized]
  );

  const activeBriefing = engineMode === 'local' ? localBriefing : cloudBriefing;

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const handleSelectConstituency = (nextId: string) => {
    setConstituencyId(nextId);
    const meta = getKenyaConstituencyMeta(nextId);
    if (meta && countyFilter !== 'all' && countyFilter !== meta.countySlug) {
      setCountyFilter(meta.countySlug);
    }
    setCloudBriefing(null);
    setBriefingError(null);
    setCustomRecords(null);
    setUploadedFileName(null);
    setOnboardingNotice(null);
  };

  const handleSelectCountyFilter = (nextCountySlug: string) => {
    setCountyFilter(nextCountySlug);
    if (nextCountySlug === 'all') return;
    if (nextCountySlug === '__custom__') {
      if (customAndCloudProfiles.length > 0) {
        handleSelectConstituency(customAndCloudProfiles[0].id);
      }
      return;
    }
    const countyObj = KENYA_COUNTIES.find((c) => c.slug === nextCountySlug);
    if (countyObj && !countyObj.constituencies.some((c) => c.id === constituencyId)) {
      if (countyObj.constituencies[0]) {
        setConstituencyId(countyObj.constituencies[0].id);
        setCloudBriefing(null);
        setBriefingError(null);
        setCustomRecords(null);
        setUploadedFileName(null);
        setOnboardingNotice(null);
      }
    }
  };

  const handleGenerateRecords = (count: number) => {
    setCustomRecords(null);
    setUploadedFileName(null);
    setOnboardingNotice(null);
    setDatasetCount(count);
    setSeedOffset((s) => s + 1);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        setAuthError('Please use a Google account with a verified email address to sync Firestore.');
      } else {
        setCloudNotice(`Connected to Firestore Live DB as ${cred.user.email}.`);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCloudNotice('Signed out. Local analysis remains available offline.');
  };

  const handleAddLiveRecord = async (input: NewLiveObservationInput) => {
    if (!authUser || !authUser.emailVerified) return;
    setCloudBusy(true);
    try {
      await addLiveRecordToCloud(authUser.uid, input);
      setCloudNotice(`Saved live observation in ${input.wardName} to Firestore.`);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleBatchPushRecords = async () => {
    if (!authUser || !authUser.emailVerified) return;
    setCloudBusy(true);
    try {
      const existsInCloud = cloudConstituencies.some((c) => c.profile.id === constituency.id);
      await saveConstituencyToCloud(authUser.uid, constituency, undefined, existsInCloud);
      const count = await batchUploadLiveRecordsToCloud(authUser.uid, baseRecords, 350);
      setCloudNotice(
        `Synced ${count} cleaned observations + "${constituency.name}" workspace to Firestore Live DB.`
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSaveDailySnapshot = async () => {
    if (!authUser || !authUser.emailVerified) return;
    setCloudBusy(true);
    try {
      const dateKey = todayDateKey();
      const exists = cloudSnapshots.some(
        (s) => s.constituencyId === constituency.id && s.dateKey === dateKey
      );
      await saveDailySnapshotToCloud(authUser.uid, constituency, trainedSummary, dateKey, exists);
      setCloudNotice(
        `Saved ${dateKey} daily checkpoint (${trainedSummary.overallTrollAdjustedPct}% approval → ${trainedSummary.forecast90dPct}% 90d forecast) to Firestore.`
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleVerifyOrQuarantineLiveRecord = async (
    docId: string,
    nextStatus: 'verified' | 'quarantined',
    isBotCluster: boolean,
    treatmentExposed: boolean
  ) => {
    setCloudBusy(true);
    try {
      await updateLiveRecordStatusInCloud(docId, nextStatus, isBotCluster, treatmentExposed);
      setCloudNotice(`Updated live observation status to "${nextStatus}".`);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteLiveRecord = async (docId: string) => {
    setCloudBusy(true);
    try {
      await deleteCloudDocument('live_records', docId);
      setCloudNotice('Removed live observation from Firestore.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCreateCustomConstituency = (
    config: CustomConstituencyConfig,
    starterRows: number = 24000
  ) => {
    const uniqueId = knownConstituencyIds.has(config.id || '')
      ? `${config.id}-${Date.now().toString().slice(-4)}`
      : undefined;
    const profile = createCustomConstituencyProfile({
      ...config,
      id: uniqueId ?? config.id,
    });
    setCustomConstituencies((prev) => {
      const filtered = prev.filter((p) => p.id !== profile.id);
      return [...filtered, profile];
    });
    if (cloudSyncReady && authUser) {
      void saveConstituencyToCloud(authUser.uid, profile, undefined, false);
    }
    setConstituencyId(profile.id);
    setCustomRecords(null);
    setUploadedFileName(null);
    setCloudBriefing(null);
    setBriefingError(null);
    setDatasetCount(starterRows);
    setSeedOffset((s) => s + 1);
    setOnboardingNotice(
      `Created "${profile.name}" (${profile.wards.length} wards, ${profile.causalSectors.length} sectors) and trained LightGBM on ${starterRows.toLocaleString()} starter rows.`
    );
  };

  const handleUploadCsv = (
    csvText: string,
    fileName: string,
    newMeta?: { name?: string; county?: string; registeredVoters?: number; discretionaryBudgetM?: number }
  ) => {
    const result = parseAndOnboardCsv(
      csvText,
      newMeta?.name ? null : constituency,
      newMeta
    );
    if (!result) {
      setOnboardingNotice(`Could not parse rows from "${fileName}". Check that it has a header row and at least 1 data row.`);
      return;
    }

    if (result.createdNewConstituency) {
      setCustomConstituencies((prev) => {
        const filtered = prev.filter((p) => p.id !== result.constituency.id);
        return [...filtered, result.constituency];
      });
      setConstituencyId(result.constituency.id);
      if (cloudSyncReady && authUser) {
        void saveConstituencyToCloud(authUser.uid, result.constituency, undefined, false);
      }
      setOnboardingNotice(
        `Onboarded "${result.constituency.name}" from CSV (${result.records.length.toLocaleString()} rows, ${result.discoveredWards.length} wards, ${result.discoveredSectors.length} sectors).`
      );
    } else {
      setOnboardingNotice(
        `Loaded "${fileName}" (${result.records.length.toLocaleString()} rows across ${result.discoveredSectors.length} sectors) into ${result.constituency.name}.`
      );
    }
    setCloudBriefing(null);
    setBriefingError(null);
    setCustomRecords(result.records);
    setUploadedFileName(fileName);
  };

  const handleMergeMultiFeeds = (
    feeds: StagedFeedInput[],
    deliveryLookup?: Record<string, string[]>,
    newMeta?: { name?: string; county?: string; registeredVoters?: number; discretionaryBudgetM?: number }
  ) => {
    const merged = mergeMultiFeedSources(
      feeds,
      newMeta?.name ? null : constituency,
      deliveryLookup,
      newMeta
    );
    if (!merged) {
      setOnboardingNotice('No valid rows found across the staged files. Check file formatting and try again.');
      return;
    }

    if (merged.createdNewConstituency) {
      setCustomConstituencies((prev) => {
        const filtered = prev.filter((p) => p.id !== merged.constituency.id);
        return [...filtered, merged.constituency];
      });
      setConstituencyId(merged.constituency.id);
    }

    if (cloudSyncReady && authUser) {
      const existsInCloud = cloudConstituencies.some((c) => c.profile.id === merged.constituency.id);
      void saveConstituencyToCloud(authUser.uid, merged.constituency, deliveryLookup, existsInCloud);
      void batchUploadLiveRecordsToCloud(authUser.uid, merged.records, 350);
    }

    const totalBot = merged.records.filter((r) => r.isBotCluster).length;
    const totalPii = merged.records.filter((r) => r.hasPiiLeak).length;
    setOnboardingNotice(
      `Merged ${merged.perFeedSummaries.length} feeds (${merged.records.length.toLocaleString()} total rows across ${merged.discoveredWards.length} wards & ${merged.discoveredSectors.length} sectors; scrubbed ${totalPii} phone leaks, flagged ${totalBot} bot/duplicate scripts) into "${merged.constituency.name}".`
    );
    setCloudBriefing(null);
    setBriefingError(null);
    setCustomRecords(merged.records);
    setUploadedFileName(`Merged (${merged.perFeedSummaries.length} feeds)`);
  };

  const handleGenerateBriefing = async (overrideMode?: EngineMode) => {
    const modeToUse = overrideMode ?? engineMode;
    if (overrideMode && overrideMode !== engineMode) {
      setEngineMode(overrideMode);
    }
    setActiveModule('trajectory');
    setBriefingError(null);

    if (modeToUse === 'local') {
      // Local mode recomputes instantaneously via deterministic statistical synthesis
      return;
    }

    setBriefingLoading(true);
    const t0 = performance.now();
    try {
      const snapshot = {
        constituency: constituency.name,
        county: constituency.county,
        trainedRecordsCount: trainedSummary.totalRecords,
        organicRecordsCount: trainedSummary.organicRecords,
        quarantinedBotRecords: trainedSummary.quarantinedBotRecords,
        sarcasmFlipsDetected: trainedSummary.sarcasmFlipsDetected,
        mandateMismatchesDetected: trainedSummary.mandateMismatchesDetected,
        rawApprovalPct: trainedSummary.overallRawApprovalPct,
        mrpApprovalPct: trainedSummary.overallMrpApprovalPct,
        trollAdjustedApprovalPct: trainedSummary.overallTrollAdjustedPct,
        forecast90dPct: trainedSummary.forecast90dPct,
        deepMrpR2: trainedSummary.deepMrpR2,
        wards: trainedSummary.wardStats,
        topCausalSectors: trainedSummary.sectorStats.map((s) => ({
          sector: s.sectorName,
          mandateOwner: s.mandateOwner,
          voterPriorityRank: s.voterPriorityRank,
          voterPrioritySharePct: s.voterPrioritySharePct,
          heartShareGainPts: s.heartShareGainPts,
          cateLiftPts: s.cateLiftPts,
          votesPer10MKes: s.votesPer10MKes,
          pValue: s.pValue,
        })),
        concreteRecommendations: trainedSummary.concreteRecommendations,
      };

      const res = await fetch('/api/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          constituency: `${constituency.name} (${constituency.county})`,
          epsilonLdp,
          trollNeutralized,
          metricsSnapshot: snapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate tactical briefing.');
      }
      const enriched = {
        ...data,
        engineUsed: 'cloud' as const,
        latencyMs: Math.round(performance.now() - t0),
      };
      setCloudBriefing(enriched);
      if (cloudSyncReady && authUser) {
        void saveBriefingLogToCloud(authUser.uid, constituency.id, enriched);
      }
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Unable to reach Gemini briefing service.');
    } finally {
      setBriefingLoading(false);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.key === activeModule) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-20">
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            ImaraTrack CivicPulse
          </span>
        </div>

        <button
          type="button"
          onClick={() => setActiveModule('dataset')}
          className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Active Trained Corpus
          </p>
          <p className="mt-0.5 text-xs font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
            {trainedSummary.totalRecords.toLocaleString()} rows · {trainedSummary.processingTimeMs} ms
          </p>
          <p className="mt-0.5 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {TOTAL_COUNTIES} Counties · {TOTAL_CONSTITUENCIES} Const · {TOTAL_WARDS.toLocaleString()} Wards
          </p>
        </button>

        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-1.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Synthesis Mode
          </p>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setEngineMode('local')}
              className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                engineMode === 'local'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              LightGBM ML
            </button>
            <button
              type="button"
              onClick={() => setEngineMode('cloud')}
              className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                engineMode === 'cloud'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Gemini Cloud
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeModule;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
          {!avatarErr ? (
            <img
              src="/src/assets/images/analyst_avatar_1796216338779.jpg"
              alt="Lead Civic Analyst"
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-9 h-9 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-md bg-blue-800 text-white flex items-center justify-center text-xs font-semibold shrink-0">
              WN
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              Wanjiku Njoroge
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Chief Civic Econometrician
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                ImaraTrack CivicPulse
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.key === activeModule;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md text-left ${
                      isActive
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, constituency selector + theme + 1 primary CTA on right */}
        <header className="sticky top-0 z-10 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav className="flex items-center gap-2 text-xs sm:text-sm min-w-0" aria-label="Breadcrumb">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {constituency.county}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                {constituency.name}
              </span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNav.shortLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <select
              aria-label="Filter by County"
              value={countyFilter}
              onChange={(e) => handleSelectCountyFilter(e.target.value)}
              className="hidden md:block max-w-[175px] px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All {TOTAL_COUNTIES} Counties ({TOTAL_CONSTITUENCIES})</option>
              {customAndCloudProfiles.length > 0 && (
                <option value="__custom__">
                  Custom / Cloud ({customAndCloudProfiles.length})
                </option>
              )}
              {KENYA_COUNTIES.map((co) => (
                <option key={co.slug} value={co.slug}>
                  {String(co.code).padStart(2, '0')}. {co.name} ({co.constituencies.length})
                </option>
              ))}
            </select>

            <select
              aria-label="Select Constituency"
              value={constituency.id}
              onChange={(e) => handleSelectConstituency(e.target.value)}
              className="max-w-[180px] sm:max-w-[230px] px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {customAndCloudProfiles.length > 0 &&
                (countyFilter === 'all' || countyFilter === '__custom__') && (
                  <optgroup label="Custom & Cloud Workspaces">
                    {customAndCloudProfiles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.wards.length}w)
                      </option>
                    ))}
                  </optgroup>
                )}

              {(countyFilter === 'all'
                ? KENYA_COUNTIES
                : KENYA_COUNTIES.filter((co) => co.slug === countyFilter)
              ).map((co) => (
                <optgroup
                  key={co.slug}
                  label={`${String(co.code).padStart(2, '0')}. ${co.displayName} (${co.constituencies.length})`}
                >
                  {co.constituencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.wards.length} wards)
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleGenerateBriefing()}
              disabled={briefingLoading}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {briefingLoading
                ? 'Synthesizing...'
                : engineMode === 'local'
                ? 'LightGBM Briefing'
                : 'Gemini Briefing'}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
          {activeModule === 'live' && (
            <LiveDashboardModule
              constituency={constituency}
              records={baseRecords}
              trainedSummary={trainedSummary}
              user={authUser}
              authLoading={authLoading}
              authError={authError}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              cloudSyncReady={cloudSyncReady}
              cloudBusy={cloudBusy}
              cloudNotice={cloudNotice}
              cloudLiveRecords={cloudLiveRecords}
              cloudSnapshots={cloudSnapshots}
              cloudBriefings={cloudBriefings}
              onAddLiveRecord={handleAddLiveRecord}
              onBatchPushRecords={handleBatchPushRecords}
              onSaveDailySnapshot={handleSaveDailySnapshot}
              onVerifyOrQuarantineLiveRecord={handleVerifyOrQuarantineLiveRecord}
              onDeleteLiveRecord={handleDeleteLiveRecord}
            />
          )}

          {activeModule === 'collection' && (
            <DataCollectionMasterplanModule
              constituency={constituency}
              onSelectConstituency={handleSelectConstituency}
              onGoToUploadCleaning={() => {
                setActiveModule('dataset');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeModule === 'dataset' && (
            <DatasetStudioModule
              constituency={constituency}
              records={records}
              trainedSummary={trainedSummary}
              cleaningConfig={cleaningConfig}
              onChangeCleaningConfig={setCleaningConfig}
              onGenerateRecords={handleGenerateRecords}
              onCreateCustomConstituency={handleCreateCustomConstituency}
              onUploadCsv={handleUploadCsv}
              onMergeMultiFeeds={handleMergeMultiFeeds}
              onSelectConstituency={handleSelectConstituency}
              uploadedFileName={uploadedFileName}
              onboardingNotice={onboardingNotice}
            />
          )}

          {activeModule === 'trajectory' && (
            <TrajectoryModule
              constituency={constituency}
              trainedSummary={trainedSummary}
              epsilonLdp={epsilonLdp}
              onChangeEpsilon={setEpsilonLdp}
              trollNeutralized={trollNeutralized}
              onToggleTroll={() => setTrollNeutralized((t) => !t)}
              mlHyperparams={mlHyperparams}
              onChangeMlHyperparams={setMlHyperparams}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
              briefing={activeBriefing}
              briefingLoading={briefingLoading}
              briefingError={briefingError}
              onGenerateBriefing={handleGenerateBriefing}
            />
          )}

          {activeModule === 'causal' && (
            <CausalAllocatorModule constituency={constituency} trainedSummary={trainedSummary} />
          )}

          {activeModule === 'mandate' && (
            <MandateGraphModule
              constituency={constituency}
              trainedSummary={trainedSummary}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
            />
          )}

          {activeModule === 'speech' && (
            <SpeechNlpModule constituency={constituency} trainedSummary={trainedSummary} />
          )}

          {activeModule === 'integrity' && (
            <IntegrityModule
              constituency={constituency}
              trainedSummary={trainedSummary}
              trollNeutralized={trollNeutralized}
              onToggleTroll={() => setTrollNeutralized((t) => !t)}
            />
          )}

          {activeModule === 'vision' && (
            <VisionAuditModule
              constituency={constituency}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
            />
          )}

          {activeModule === 'matrix' && (
            <div className="space-y-10">
              <TechCrashCourseModule
                constituency={constituency}
                trainedSummary={trainedSummary}
                epsilonLdp={epsilonLdp}
                onNavigateModule={(modKey) => {
                  setActiveModule(modKey);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              <section className="space-y-4">
                <div className="border-t border-slate-200 dark:border-slate-800 pt-6">
                  <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                    Quick Reference Matrix: 8 System Paradigms & Live Modules
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Rapid summary table mapping each model to its exact data requirement and operational impact.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {TECH_STEP_GUIDE.map((item) => (
                    <div
                      key={item.paradigm}
                      className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                              {item.paradigm}
                            </h3>
                            <p className="mt-0.5 text-xs font-mono text-blue-700 dark:text-blue-400">
                              {item.models}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule(item.moduleKey);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
                          >
                            Open Live Tool
                          </button>
                        </div>

                        <div className="text-xs">
                          <p className="font-semibold text-slate-700 dark:text-slate-300">
                            Exact Input Data Used
                          </p>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {item.dataRequired}
                          </p>
                        </div>

                        <div className="space-y-2 text-xs">
                          <p className="font-semibold text-slate-700 dark:text-slate-300">
                            How It Works Step-by-Step
                          </p>
                          <ol className="space-y-1.5 text-slate-600 dark:text-slate-300">
                            {item.steps.map((stepText, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                                  0{idx + 1}.
                                </span>
                                <span>{stepText}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Why It Is Effective:{' '}
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">{item.whyEffective}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
