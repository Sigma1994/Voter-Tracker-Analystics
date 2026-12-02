import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Filter,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { ConstituencyProfile } from '../data/civicData';
import { CivicRecord, TrainedPipelineSummary } from '../engine/civicAnalyticsEngine';
import {
  CloudBriefingLog,
  CloudDailySnapshot,
  CloudLiveRecord,
  NewLiveObservationInput,
  todayDateKey,
} from '../services/firestoreSyncService';

interface LiveDashboardModuleProps {
  constituency: ConstituencyProfile;
  records: CivicRecord[];
  trainedSummary: TrainedPipelineSummary;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  cloudSyncReady: boolean;
  cloudBusy: boolean;
  cloudNotice: string | null;
  cloudLiveRecords: CloudLiveRecord[];
  cloudSnapshots: CloudDailySnapshot[];
  cloudBriefings: CloudBriefingLog[];
  onAddLiveRecord: (input: NewLiveObservationInput) => Promise<void>;
  onBatchPushRecords: () => Promise<void>;
  onSaveDailySnapshot: () => Promise<void>;
  onVerifyOrQuarantineLiveRecord: (
    docId: string,
    nextStatus: 'verified' | 'quarantined',
    isBotCluster: boolean,
    treatmentExposed: boolean
  ) => Promise<void>;
  onDeleteLiveRecord: (docId: string) => Promise<void>;
}

interface UnifiedRow {
  uidKey: string;
  cloudDocId?: string;
  cloudStatus?: 'active' | 'verified' | 'quarantined';
  isLiveCloud: boolean;
  recordedDate: string;
  dayOffset: number;
  wardName: string;
  sector: string;
  channel: string;
  language: string;
  demographic: string;
  mandateClaimed: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  trueMandate: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  rawPolarity: number;
  sarcasmProbability: number;
  correctedPolarity: number;
  treatmentExposed: boolean;
  isBotCluster: boolean;
  hasPiiLeak: boolean;
  excerpt: string;
}

export const LiveDashboardModule: React.FC<LiveDashboardModuleProps> = ({
  constituency,
  records,
  trainedSummary,
  user,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  cloudSyncReady,
  cloudBusy,
  cloudNotice,
  cloudLiveRecords,
  cloudSnapshots,
  cloudBriefings,
  onAddLiveRecord,
  onBatchPushRecords,
  onSaveDailySnapshot,
  onVerifyOrQuarantineLiveRecord,
  onDeleteLiveRecord,
}) => {
  // Multi-dimensional filters
  const [wardFilter, setWardFilter] = useState<string>('All');
  const [sectorFilter, setSectorFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [demoFilter, setDemoFilter] = useState<string>('All');
  const [langFilter, setLangFilter] = useState<string>('All');
  const [mandateFilter, setMandateFilter] = useState<'All' | 'NG-CDF' | 'County Executive' | 'National / KeRRA'>('All');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'treated' | 'untreated'>('all');
  const [hygieneFilter, setHygieneFilter] = useState<'organic' | 'all' | 'bot' | 'sarcasm'>('organic');
  const [windowDays, setWindowDays] = useState<1 | 7 | 30 | 90>(90);
  const [sourceScope, setSourceScope] = useState<'all' | 'live_only'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(0);

  // Quick live observation entry drawer
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [entryWard, setEntryWard] = useState<string>(constituency.wards[0]?.name ?? 'Central Ward');
  const [entrySector, setEntrySector] = useState<string>(
    constituency.causalSectors[0]?.sector ?? 'Public Service'
  );
  const [entryChannel, setEntryChannel] = useState<string>('KoboCollect Survey');
  const [entryLang, setEntryLang] = useState<string>('Swahili');
  const [entryDemo, setEntryDemo] = useState<string>('Parents & Clinic Visitors');
  const [entryMandateClaimed, setEntryMandateClaimed] = useState<
    'NG-CDF' | 'County Executive' | 'National / KeRRA'
  >('County Executive');
  const [entryTrueMandate, setEntryTrueMandate] = useState<
    'NG-CDF' | 'County Executive' | 'National / KeRRA'
  >('County Executive');
  const [entryRating, setEntryRating] = useState<number>(4);
  const [entryDelivered, setEntryDelivered] = useState<boolean>(true);
  const [entryExcerpt, setEntryExcerpt] = useState<string>('');

  const pageSize = 15;

  useEffect(() => {
    setEntryWard(constituency.wards[0]?.name ?? 'Central Ward');
    setEntrySector(constituency.causalSectors[0]?.sector ?? 'Public Service');
    setWardFilter('All');
    setSectorFilter('All');
    setPage(0);
  }, [constituency]);

  const activeConstituencyLiveRecords = useMemo(
    () => cloudLiveRecords.filter((r) => r.constituencyId === constituency.id),
    [cloudLiveRecords, constituency.id]
  );

  const activeConstituencySnapshots = useMemo(
    () => cloudSnapshots.filter((s) => s.constituencyId === constituency.id),
    [cloudSnapshots, constituency.id]
  );

  const activeConstituencyBriefings = useMemo(
    () => cloudBriefings.filter((b) => b.constituencyId === constituency.id),
    [cloudBriefings, constituency.id]
  );

  // Combine live Firestore records + active pipeline records into one unified queryable feed
  const unifiedRows = useMemo<UnifiedRow[]>(() => {
    const todayMs = Date.now();
    const liveMapped: UnifiedRow[] = activeConstituencyLiveRecords.map((lr) => ({
      uidKey: `cloud-${lr.docId}`,
      cloudDocId: lr.docId,
      cloudStatus: lr.status,
      isLiveCloud: true,
      recordedDate: lr.recordedDate,
      dayOffset: lr.dayOffset,
      wardName: lr.wardName,
      sector: lr.sector,
      channel: lr.channel,
      language: lr.language,
      demographic: lr.demographic,
      mandateClaimed: lr.mandateClaimed,
      trueMandate: lr.trueMandate,
      rawPolarity: lr.rawPolarity,
      sarcasmProbability: lr.sarcasmProbability,
      correctedPolarity: lr.correctedPolarity,
      treatmentExposed: lr.treatmentExposed,
      isBotCluster: lr.isBotCluster || lr.status === 'quarantined',
      hasPiiLeak: lr.hasPiiLeak,
      excerpt: lr.excerpt,
    }));

    const localMapped: UnifiedRow[] = records.map((r) => {
      const dateStr = new Date(todayMs + r.dayOffset * 86400000).toISOString().slice(0, 10);
      return {
        uidKey: `local-${r.id}`,
        isLiveCloud: false,
        recordedDate: dateStr,
        dayOffset: r.dayOffset,
        wardName: r.wardName,
        sector: r.sector,
        channel: r.channel,
        language: r.language,
        demographic: r.demographic,
        mandateClaimed: r.mandateClaimed,
        trueMandate: r.trueMandate,
        rawPolarity: r.rawPolarity,
        sarcasmProbability: r.sarcasmProbability,
        correctedPolarity: r.correctedPolarity,
        treatmentExposed: r.treatmentExposed,
        isBotCluster: r.isBotCluster,
        hasPiiLeak: r.hasPiiLeak,
        excerpt: r.excerpt,
      };
    });

    return [...liveMapped, ...localMapped];
  }, [activeConstituencyLiveRecords, records]);

  // Extract distinct filter dimensions dynamically from active dataset
  const filterOptions = useMemo(() => {
    const wards = new Set<string>();
    const sectors = new Set<string>();
    const channels = new Set<string>();
    const demos = new Set<string>();
    const langs = new Set<string>();

    for (const r of unifiedRows) {
      if (r.wardName) wards.add(r.wardName);
      if (r.sector) sectors.add(r.sector);
      if (r.channel) channels.add(r.channel);
      if (r.demographic) demos.add(r.demographic);
      if (r.language) langs.add(r.language);
    }

    return {
      wards: Array.from(wards).sort(),
      sectors: Array.from(sectors).sort(),
      channels: Array.from(channels).sort(),
      demos: Array.from(demos).sort(),
      langs: Array.from(langs).sort(),
    };
  }, [unifiedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minDay = windowDays === 1 ? -1 : -windowDays;

    return unifiedRows.filter((r) => {
      if (sourceScope === 'live_only' && !r.isLiveCloud) return false;
      if (r.dayOffset < minDay) return false;
      if (wardFilter !== 'All' && r.wardName !== wardFilter) return false;
      if (sectorFilter !== 'All' && r.sector !== sectorFilter) return false;
      if (channelFilter !== 'All' && r.channel !== channelFilter) return false;
      if (demoFilter !== 'All' && r.demographic !== demoFilter) return false;
      if (langFilter !== 'All' && r.language !== langFilter) return false;
      if (mandateFilter !== 'All' && r.trueMandate !== mandateFilter) return false;
      if (deliveryFilter === 'treated' && !r.treatmentExposed) return false;
      if (deliveryFilter === 'untreated' && r.treatmentExposed) return false;

      if (hygieneFilter === 'organic' && r.isBotCluster) return false;
      if (hygieneFilter === 'bot' && !r.isBotCluster) return false;
      if (hygieneFilter === 'sarcasm' && r.sarcasmProbability < 0.6) return false;

      if (
        q.length > 0 &&
        !r.excerpt.toLowerCase().includes(q) &&
        !r.wardName.toLowerCase().includes(q) &&
        !r.sector.toLowerCase().includes(q) &&
        !r.demographic.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    unifiedRows,
    sourceScope,
    windowDays,
    wardFilter,
    sectorFilter,
    channelFilter,
    demoFilter,
    langFilter,
    mandateFilter,
    deliveryFilter,
    hygieneFilter,
    searchQuery,
  ]);

  // Real-time analytical aggregations over filteredRows
  const analytics = useMemo(() => {
    const n = filteredRows.length;
    if (n === 0) {
      return {
        total: 0,
        liveCount: 0,
        netApprovalPct: 0,
        rawApprovalPct: 0,
        treatedApprovalPct: 0,
        untreatedApprovalPct: 0,
        deliveryLiftPts: 0,
        sarcasmCount: 0,
        botCount: 0,
        correctMandatePct: 0,
        wardBreakdown: [] as {
          wardName: string;
          count: number;
          approvalPct: number;
          deliveredPct: number;
          topSector: string;
        }[],
        sectorBreakdown: [] as {
          sector: string;
          count: number;
          sharePct: number;
          approvalPct: number;
          deliveredPct: number;
        }[],
        dailyTrend: [] as {
          label: string;
          dayNum: number;
          count: number;
          approvalPct: number;
          treatedPct: number;
        }[],
        channelMix: [] as { label: string; count: number; approvalPct: number }[],
        demoMix: [] as { label: string; count: number; approvalPct: number }[],
        langMix: [] as { label: string; count: number; approvalPct: number }[],
      };
    }

    let posCorrected = 0;
    let posRaw = 0;
    let treatedN = 0;
    let treatedPos = 0;
    let untreatedN = 0;
    let untreatedPos = 0;
    let sarcasmCount = 0;
    let botCount = 0;
    let mandateMatch = 0;
    let liveCount = 0;

    const wardMap = new Map<
      string,
      { count: number; pos: number; del: number; sectorCounts: Map<string, number> }
    >();
    const sectorMap = new Map<string, { count: number; pos: number; del: number }>();
    const dayBucketMap = new Map<
      number,
      { dayNum: number; count: number; pos: number; tCount: number; tPos: number }
    >();
    const channelMap = new Map<string, { count: number; pos: number }>();
    const demoMap = new Map<string, { count: number; pos: number }>();
    const langMap = new Map<string, { count: number; pos: number }>();

    const stepSize = windowDays <= 7 ? 1 : windowDays <= 30 ? 3 : 6;

    for (const r of filteredRows) {
      if (r.isLiveCloud) liveCount++;
      const isPosCorr = r.correctedPolarity > 0;
      const isPosRaw = r.rawPolarity > 0;
      if (isPosCorr) posCorrected++;
      if (isPosRaw) posRaw++;
      if (r.sarcasmProbability >= 0.6) sarcasmCount++;
      if (r.isBotCluster) botCount++;
      if (r.mandateClaimed === r.trueMandate) mandateMatch++;

      if (r.treatmentExposed) {
        treatedN++;
        if (isPosCorr) treatedPos++;
      } else {
        untreatedN++;
        if (isPosCorr) untreatedPos++;
      }

      const wEntry = wardMap.get(r.wardName) ?? {
        count: 0,
        pos: 0,
        del: 0,
        sectorCounts: new Map<string, number>(),
      };
      wEntry.count++;
      if (isPosCorr) wEntry.pos++;
      if (r.treatmentExposed) wEntry.del++;
      wEntry.sectorCounts.set(r.sector, (wEntry.sectorCounts.get(r.sector) ?? 0) + 1);
      wardMap.set(r.wardName, wEntry);

      const sEntry = sectorMap.get(r.sector) ?? { count: 0, pos: 0, del: 0 };
      sEntry.count++;
      if (isPosCorr) sEntry.pos++;
      if (r.treatmentExposed) sEntry.del++;
      sectorMap.set(r.sector, sEntry);

      const bucketKey = Math.floor(r.dayOffset / stepSize) * stepSize;
      const dEntry = dayBucketMap.get(bucketKey) ?? {
        dayNum: bucketKey,
        count: 0,
        pos: 0,
        tCount: 0,
        tPos: 0,
      };
      dEntry.count++;
      if (isPosCorr) dEntry.pos++;
      if (r.treatmentExposed) {
        dEntry.tCount++;
        if (isPosCorr) dEntry.tPos++;
      }
      dayBucketMap.set(bucketKey, dEntry);

      const cEntry = channelMap.get(r.channel) ?? { count: 0, pos: 0 };
      cEntry.count++;
      if (isPosCorr) cEntry.pos++;
      channelMap.set(r.channel, cEntry);

      const dmEntry = demoMap.get(r.demographic) ?? { count: 0, pos: 0 };
      dmEntry.count++;
      if (isPosCorr) dmEntry.pos++;
      demoMap.set(r.demographic, dmEntry);

      const lgEntry = langMap.get(r.language) ?? { count: 0, pos: 0 };
      lgEntry.count++;
      if (isPosCorr) lgEntry.pos++;
      langMap.set(r.language, lgEntry);
    }

    const netApprovalPct = Number(((posCorrected / n) * 100).toFixed(1));
    const rawApprovalPct = Number(((posRaw / n) * 100).toFixed(1));
    const treatedApprovalPct = treatedN > 0 ? Number(((treatedPos / treatedN) * 100).toFixed(1)) : 0;
    const untreatedApprovalPct =
      untreatedN > 0 ? Number(((untreatedPos / untreatedN) * 100).toFixed(1)) : 0;

    const wardBreakdown = Array.from(wardMap.entries())
      .map(([wardName, st]) => {
        let topSector = '';
        let topSecCount = -1;
        for (const [sec, cnt] of st.sectorCounts.entries()) {
          if (cnt > topSecCount) {
            topSecCount = cnt;
            topSector = sec;
          }
        }
        return {
          wardName,
          count: st.count,
          approvalPct: Number(((st.pos / st.count) * 100).toFixed(1)),
          deliveredPct: Number(((st.del / st.count) * 100).toFixed(1)),
          topSector,
        };
      })
      .sort((a, b) => b.count - a.count);

    const sectorBreakdown = Array.from(sectorMap.entries())
      .map(([sector, st]) => ({
        sector,
        count: st.count,
        sharePct: Number(((st.count / n) * 100).toFixed(1)),
        approvalPct: Number(((st.pos / st.count) * 100).toFixed(1)),
        deliveredPct: Number(((st.del / st.count) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.count - a.count);

    const dailyTrend = Array.from(dayBucketMap.values())
      .sort((a, b) => a.dayNum - b.dayNum)
      .map((d) => ({
        label: d.dayNum === 0 ? 'Today' : `${d.dayNum}d`,
        dayNum: d.dayNum,
        count: d.count,
        approvalPct: Number(((d.pos / Math.max(1, d.count)) * 100).toFixed(1)),
        treatedPct:
          d.tCount > 0
            ? Number(((d.tPos / d.tCount) * 100).toFixed(1))
            : Number(((d.pos / Math.max(1, d.count)) * 100).toFixed(1)),
      }));

    const toMix = (m: Map<string, { count: number; pos: number }>) =>
      Array.from(m.entries())
        .map(([label, st]) => ({
          label,
          count: st.count,
          approvalPct: Number(((st.pos / Math.max(1, st.count)) * 100).toFixed(1)),
        }))
        .sort((a, b) => b.count - a.count);

    return {
      total: n,
      liveCount,
      netApprovalPct,
      rawApprovalPct,
      treatedApprovalPct,
      untreatedApprovalPct,
      deliveryLiftPts:
        treatedN > 0 && untreatedN > 0
          ? Number((treatedApprovalPct - untreatedApprovalPct).toFixed(1))
          : 0,
      sarcasmCount,
      botCount,
      correctMandatePct: Number(((mandateMatch / n) * 100).toFixed(1)),
      wardBreakdown,
      sectorBreakdown,
      dailyTrend,
      channelMix: toMix(channelMap),
      demoMix: toMix(demoMap),
      langMix: toMix(langMap),
    };
  }, [filteredRows, windowDays]);

  const hasActiveFilter =
    wardFilter !== 'All' ||
    sectorFilter !== 'All' ||
    channelFilter !== 'All' ||
    demoFilter !== 'All' ||
    langFilter !== 'All' ||
    mandateFilter !== 'All' ||
    deliveryFilter !== 'all' ||
    hygieneFilter !== 'organic' ||
    windowDays !== 90 ||
    sourceScope !== 'all' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setWardFilter('All');
    setSectorFilter('All');
    setChannelFilter('All');
    setDemoFilter('All');
    setLangFilter('All');
    setMandateFilter('All');
    setDeliveryFilter('all');
    setHygieneFilter('organic');
    setWindowDays(90);
    setSourceScope('all');
    setSearchQuery('');
    setPage(0);
  };

  const handleSubmitLiveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryExcerpt.trim()) return;
    const polMap: Record<number, number> = { 1: -0.82, 2: -0.45, 3: 0.05, 4: 0.55, 5: 0.88 };
    await onAddLiveRecord({
      constituencyId: constituency.id,
      wardName: entryWard,
      sector: entrySector,
      channel: entryChannel,
      language: entryLang,
      demographic: entryDemo,
      mandateClaimed: entryMandateClaimed,
      trueMandate: entryTrueMandate,
      polarity: polMap[entryRating] ?? 0,
      treatmentExposed: entryDelivered,
      excerpt: entryExcerpt.trim(),
      recordedDate: todayDateKey(),
    });
    setEntryExcerpt('');
    setShowAddForm(false);
    setPage(0);
  };

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = filteredRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const maxDailyVolume = Math.max(1, ...analytics.dailyTrend.map((d) => d.count));

  return (
    <div className="space-y-6">
      {/* 1. Live Database Sync & Action Header */}
      <div className="rounded-xl bg-slate-900 text-slate-100 border border-slate-800 p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-blue-300">
              Live Analytical Dashboard · Real-Time Cloud Sync & Multi-Filter Explorer
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-display font-bold tracking-tight text-white">
              {constituency.name} Live Field & Daily Tracking Workbench
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Slice all {unifiedRows.length.toLocaleString()} observations across wards, service sectors, voter groups, channels, and delivery status in real time—backed by Firebase Firestore for persistent daily tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {user ? (
              <>
                <div className="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-2">
                  <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[180px]">{user.email ?? user.displayName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  disabled={cloudBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Log Live Observation</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveDailySnapshot}
                  disabled={cloudBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>Save Daily Snapshot</span>
                </button>
                <button
                  type="button"
                  onClick={onBatchPushRecords}
                  disabled={cloudBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                  <span>Sync Feed to DB</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{authLoading ? 'Connecting...' : 'Sign in with Google for Live DB Sync'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Cloud sync / Auth notice banner */}
        {(authError || cloudNotice || (!user && !authLoading)) && (
          <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
            <span className={authError ? 'text-rose-300' : 'text-slate-300'}>
              {authError
                ? authError
                : cloudNotice
                ? cloudNotice
                : 'Signing in enables real-time multi-device Firestore sync (live observations, daily LightGBM snapshots, and custom constituency ledgers). All analytical filters below work immediately on the active dataset.'}
            </span>
            {cloudSyncReady && (
              <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                {activeConstituencyLiveRecords.length} live docs · {activeConstituencySnapshots.length} daily checkpoints
              </span>
            )}
          </div>
        )}

        {/* Inline Live Field Entry Form */}
        {showAddForm && user && (
          <form
            onSubmit={handleSubmitLiveEntry}
            className="pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Ward</label>
              <select
                value={entryWard}
                onChange={(e) => setEntryWard(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              >
                {constituency.wards.map((w) => (
                  <option key={w.id} value={w.name}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Priority Sector / Service
              </label>
              <select
                value={entrySector}
                onChange={(e) => setEntrySector(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              >
                {constituency.causalSectors.map((s) => (
                  <option key={s.id} value={s.sector}>
                    {s.sector}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Channel</label>
              <select
                value={entryChannel}
                onChange={(e) => setEntryChannel(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              >
                <option>KoboCollect Survey</option>
                <option>WhatsApp Group</option>
                <option>Field SMS Poll</option>
                <option>Vernacular Radio</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Voter Group
              </label>
              <select
                value={entryDemo}
                onChange={(e) => setEntryDemo(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              >
                <option>Parents & Clinic Visitors</option>
                <option>Market Traders</option>
                <option>Youth & Boda Riders</option>
                <option>Peri-Urban Households</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Language</label>
              <input
                type="text"
                value={entryLang}
                onChange={(e) => setEntryLang(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Sentiment Rating (1–5)
              </label>
              <select
                value={entryRating}
                onChange={(e) => setEntryRating(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              >
                <option value={5}>5 — Strongly Praising</option>
                <option value={4}>4 — Satisfied</option>
                <option value={3}>3 — Mixed / Neutral</option>
                <option value={2}>2 — Dissatisfied</option>
                <option value={1}>1 — Severe Complaint</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                True Legal Mandate
              </label>
              <select
                value={entryTrueMandate}
                onChange={(e) => {
                  const val = e.target.value as 'NG-CDF' | 'County Executive' | 'National / KeRRA';
                  setEntryTrueMandate(val);
                  setEntryMandateClaimed(val);
                }}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
              >
                <option value="County Executive">County Executive</option>
                <option value="NG-CDF">NG-CDF</option>
                <option value="National / KeRRA">National / KeRRA</option>
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={entryDelivered}
                  onChange={(e) => setEntryDelivered(e.target.checked)}
                />
                <span>Project actually delivered in ward</span>
              </label>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Citizen Verbatim Note (Phone numbers auto-scrubbed before saving)
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Dispensary pharmacy finally stocked with antibiotics this morning..."
                value={entryExcerpt}
                onChange={(e) => setEntryExcerpt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-white placeholder-slate-500"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={cloudBusy}
                className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                Save to Live DB
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 2. Multi-Dimensional Live Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Analytical Filters
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              · Showing {filteredRows.length.toLocaleString()} of {unifiedRows.length.toLocaleString()} records
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Time Window Segmented Control */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              {([1, 7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setWindowDays(days);
                    setPage(0);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    windowDays === days
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {days === 1 ? 'Today' : `${days}D`}
                </button>
              ))}
            </div>

            {activeConstituencyLiveRecords.length > 0 && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => {
                    setSourceScope('all');
                    setPage(0);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                    sourceScope === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Combined
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceScope('live_only');
                    setPage(0);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                    sourceScope === 'live_only'
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Live DB ({activeConstituencyLiveRecords.length})
                </button>
              </div>
            )}

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Select & Search Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search text, ward, sector..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              className="w-full pl-8 pr-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            aria-label="Filter by Ward"
            value={wardFilter}
            onChange={(e) => {
              setWardFilter(e.target.value);
              setPage(0);
            }}
            className="px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Wards ({filterOptions.wards.length})</option>
            {filterOptions.wards.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Service Sector"
            value={sectorFilter}
            onChange={(e) => {
              setSectorFilter(e.target.value);
              setPage(0);
            }}
            className="px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Sectors ({filterOptions.sectors.length})</option>
            {filterOptions.sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Channel"
            value={channelFilter}
            onChange={(e) => {
              setChannelFilter(e.target.value);
              setPage(0);
            }}
            className="px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Channels</option>
            {filterOptions.channels.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Voter Demographic"
            value={demoFilter}
            onChange={(e) => {
              setDemoFilter(e.target.value);
              setPage(0);
            }}
            className="px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Voter Groups</option>
            {filterOptions.demos.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Language"
            value={langFilter}
            onChange={(e) => {
              setLangFilter(e.target.value);
              setPage(0);
            }}
            className="px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Languages</option>
            {filterOptions.langs.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        {/* Segmented Control Filter Strips */}
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Mandate:
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded">
              {(['All', 'NG-CDF', 'County Executive', 'National / KeRRA'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMandateFilter(m);
                    setPage(0);
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                    mandateFilter === m
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Delivery:
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'treated', label: 'Project Delivered' },
                  { id: 'untreated', label: 'Not Delivered' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDeliveryFilter(opt.id);
                    setPage(0);
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                    deliveryFilter === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Hygiene:
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded">
              {(
                [
                  { id: 'organic', label: 'Organic Voters' },
                  { id: 'all', label: 'Include All' },
                  { id: 'bot', label: 'Bots Only' },
                  { id: 'sarcasm', label: 'Sarcasm Flips' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setHygieneFilter(opt.id);
                    setPage(0);
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 ${
                    hygieneFilter === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Real-Time Filtered KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Filtered Cohort Volume
          </p>
          <p className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
            {analytics.total.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.liveCount} synced live in Firestore · {windowDays === 1 ? '24h window' : `${windowDays}-day window`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sarcasm-Adjusted Support
          </p>
          <p className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
            {analytics.netApprovalPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Raw uncleaned praise: {analytics.rawApprovalPct}% ({analytics.sarcasmCount} sarcasm flips)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Delivered vs. Undelivered Gap
          </p>
          <p className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
            {analytics.deliveryLiftPts >= 0 ? `+${analytics.deliveryLiftPts}` : analytics.deliveryLiftPts} pts
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Delivered: {analytics.treatedApprovalPct}% · Undelivered: {analytics.untreatedApprovalPct}%
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mandate Clarity & Integrity
          </p>
          <p className="mt-1.5 text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
            {analytics.correctMandatePct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.botCount} bot scripts in filter · 90d forecast {trainedSummary.forecast90dPct}%
          </p>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <Activity className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No Observations Match Active Filters
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Try widening the time window or resetting one of the ward, sector, or hygiene filters above.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 text-xs font-medium rounded-md bg-blue-800 hover:bg-blue-900 text-white transition-colors"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          {/* 4. Daily Trajectory & Persisted Firestore Daily Checkpoints */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Daily Support & Message Volume Trend
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Filtered timeline comparing overall approval % vs. delivered-project cohort approval %
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {analytics.dailyTrend.length} intervals
                </span>
              </div>

              {/* Clean Responsive Bar + Support Trend */}
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[520px] grid grid-flow-col auto-cols-fr gap-2 items-end h-44 pt-4 border-b border-slate-200 dark:border-slate-800">
                  {analytics.dailyTrend.map((d) => {
                    const barHeightPct = Math.max(12, Math.round((d.count / maxDailyVolume) * 100));
                    return (
                      <div key={d.dayNum} className="flex flex-col items-center justify-end h-full gap-1">
                        <span className="text-[10px] font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                          {d.approvalPct}%
                        </span>
                        <div className="w-full max-w-[34px] flex-1 flex items-end justify-center">
                          <div
                            title={`${d.label}: ${d.count} records, ${d.approvalPct}% approval (${d.treatedPct}% delivered)`}
                            style={{ height: `${barHeightPct}%` }}
                            className={`w-full rounded-t transition-all ${
                              d.approvalPct >= 52
                                ? 'bg-blue-700 dark:bg-blue-500'
                                : d.approvalPct >= 45
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                            }`}
                          />
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {d.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Blue bars: ≥52% approval (winning majority)</span>
                <span>·</span>
                <span>Amber: 45–51.9% (battleground)</span>
                <span>·</span>
                <span>Crimson: &lt;45% (urgent deficit)</span>
              </div>
            </div>

            {/* Persisted Daily Firestore Snapshots Panel */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Daily Checkpoints (Firestore)
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
                    {activeConstituencySnapshots.length} saved
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Persistent daily rollups stored in Firestore for day-over-day campaign auditing.
                </p>

                {activeConstituencySnapshots.length === 0 ? (
                  <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-400 space-y-2">
                    <p>
                      {user
                        ? 'No daily snapshots saved yet for this constituency.'
                        : 'Sign in with Google above to persist daily snapshots across days and devices.'}
                    </p>
                    {user && (
                      <button
                        type="button"
                        onClick={onSaveDailySnapshot}
                        disabled={cloudBusy}
                        className="px-3 py-1.5 rounded bg-blue-800 hover:bg-blue-900 text-white font-medium"
                      >
                        Save Today&apos;s Checkpoint
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-56 overflow-y-auto">
                    {activeConstituencySnapshots.map((snap) => (
                      <div key={snap.docId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {snap.dateKey}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            Top issue: {snap.topPrioritySector}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="font-semibold text-blue-700 dark:text-blue-400">
                            {snap.trollAdjustedPct}% → {snap.forecast90dPct}%
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {snap.organicRecords.toLocaleString()} clean
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeConstituencyBriefings.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <p className="font-medium text-slate-700 dark:text-slate-300">
                    Latest Archived Briefing
                  </p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 line-clamp-2">
                    {activeConstituencyBriefings[0].headline}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 5. Ward Breakdown & Sector Priority Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ward Pulse Breakdown (Click Ward to Filter)
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {analytics.wardBreakdown.length} wards
                </span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {analytics.wardBreakdown.map((w) => (
                  <button
                    key={w.wardName}
                    type="button"
                    onClick={() => {
                      setWardFilter((cur) => (cur === w.wardName ? 'All' : w.wardName));
                      setPage(0);
                    }}
                    className={`w-full py-3 px-2 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors rounded ${
                      wardFilter === w.wardName ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {w.wardName}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {w.count.toLocaleString()} rows
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Top topic: {w.topSector} · Delivery rate {w.deliveredPct}%
                      </p>
                      <div className="mt-1.5 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(4, w.approvalPct))}%` }}
                          className={`h-full ${
                            w.approvalPct >= 52
                              ? 'bg-emerald-600'
                              : w.approvalPct >= 46
                              ? 'bg-amber-500'
                              : 'bg-rose-600'
                          }`}
                        />
                      </div>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {w.approvalPct}%
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Service Sector Demand vs. Approval (Click to Filter)
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {analytics.sectorBreakdown.length} sectors
                </span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {analytics.sectorBreakdown.map((s) => (
                  <button
                    key={s.sector}
                    type="button"
                    onClick={() => {
                      setSectorFilter((cur) => (cur === s.sector ? 'All' : s.sector));
                      setPage(0);
                    }}
                    className={`w-full py-3 px-2 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors rounded ${
                      sectorFilter === s.sector ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {s.sector}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {s.sharePct}% share
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {s.count.toLocaleString()} voices · {s.deliveredPct}% delivered
                      </p>
                      <div className="mt-1.5 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(4, s.approvalPct))}%` }}
                          className="h-full bg-blue-700 dark:bg-blue-500"
                        />
                      </div>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {s.approvalPct}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 6. Channel, Demographic & Language Cohort Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(
              [
                { title: 'Channel Mix', items: analytics.channelMix, onPick: (v: string) => setChannelFilter(v) },
                { title: 'Voter Segment Split', items: analytics.demoMix, onPick: (v: string) => setDemoFilter(v) },
                { title: 'Language Split', items: analytics.langMix, onPick: (v: string) => setLangFilter(v) },
              ] as const
            ).map((grp) => (
              <div
                key={grp.title}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {grp.title}
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {grp.items.slice(0, 6).map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        grp.onPick(item.label);
                        setPage(0);
                      }}
                      className="w-full py-2 flex items-center justify-between gap-2 hover:text-blue-700 dark:hover:text-blue-400 text-left"
                    >
                      <span className="truncate text-slate-700 dark:text-slate-300">{item.label}</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                        {item.count.toLocaleString()} · {item.approvalPct}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 7. Live Filtered Records Explorer with Cloud Actions */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Filtered Observation Stream
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live Firestore observations appear first, followed by active cleaned records.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-slate-600 dark:text-slate-300">
                  Page {safePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Date · Source</th>
                    <th className="py-2.5 px-4 font-medium">Ward · Group</th>
                    <th className="py-2.5 px-4 font-medium">Service · Mandate</th>
                    <th className="py-2.5 px-4 font-medium text-right">Net Score</th>
                    <th className="py-2.5 px-4 font-medium">Citizen Note</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleRows.map((row) => (
                    <tr key={row.uidKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono tabular-nums">
                        <div className="text-slate-900 dark:text-slate-100">{row.recordedDate}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.isLiveCloud ? 'Live Firestore' : row.channel}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{row.wardName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.demographic} · {row.language}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100 max-w-[200px] truncate">
                          {row.sector}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.trueMandate} · {row.treatmentExposed ? 'Delivered' : 'Undelivered'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            row.isBotCluster
                              ? 'text-slate-400'
                              : row.correctedPolarity > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {row.correctedPolarity > 0 ? `+${row.correctedPolarity}` : row.correctedPolarity}
                        </span>
                        {row.sarcasmProbability >= 0.6 && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400">
                            Sarcasm flip
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 max-w-md">
                        <p className="text-slate-700 dark:text-slate-300 line-clamp-2">{row.excerpt}</p>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {row.isLiveCloud && row.cloudDocId ? (
                          <div className="inline-flex items-center gap-1.5">
                            {row.cloudStatus === 'active' ? (
                              <>
                                <button
                                  type="button"
                                  title="Mark verified"
                                  onClick={() =>
                                    onVerifyOrQuarantineLiveRecord(
                                      row.cloudDocId!,
                                      'verified',
                                      false,
                                      row.treatmentExposed
                                    )
                                  }
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Quarantine as bot"
                                  onClick={() =>
                                    onVerifyOrQuarantineLiveRecord(
                                      row.cloudDocId!,
                                      'quarantined',
                                      true,
                                      row.treatmentExposed
                                    )
                                  }
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                >
                                  <ShieldAlert className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mr-1">
                                {row.cloudStatus}
                              </span>
                            )}
                            <button
                              type="button"
                              title="Delete from Firestore"
                              onClick={() => onDeleteLiveRecord(row.cloudDocId!)}
                              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Local dataset</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
