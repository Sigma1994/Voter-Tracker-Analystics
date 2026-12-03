import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ConstituencyProfile } from '../data/civicData';
import {
  CivicRecord,
  createCustomConstituencyProfile,
  TrainedPipelineSummary,
} from '../engine/civicAnalyticsEngine';
import { TacticalBriefingResult } from '../engine/localBriefingEngine';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface CloudConstituencyDoc {
  docId: string;
  profile: ConstituencyProfile;
  deliveryLookup: Record<string, string[]>;
  updatedAtMs: number;
}

export interface CloudLiveRecord {
  docId: string;
  constituencyId: string;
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
  recordedDate: string;
  dayOffset: number;
  status: 'active' | 'verified' | 'quarantined';
  createdAtMs: number;
}

export interface CloudDailySnapshot {
  docId: string;
  constituencyId: string;
  constituencyName: string;
  dateKey: string;
  totalRecords: number;
  organicRecords: number;
  quarantinedBotRecords: number;
  rawApprovalPct: number;
  trollAdjustedPct: number;
  forecast90dPct: number;
  topPrioritySector: string;
  updatedAtMs: number;
}

export interface CloudBriefingLog {
  docId: string;
  constituencyId: string;
  engineUsed: 'local' | 'cloud';
  headline: string;
  executiveSummary: string;
  watchFlags: string[];
  createdAtMs: number;
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

function boundedText(val: string, fallback: string, minLen: number, maxLen: number): string {
  const trimmed = (val || '').trim().slice(0, maxLen);
  if (trimmed.length >= minLen) return trimmed;
  return fallback.slice(0, maxLen);
}

function scrubPiiText(raw: string): { clean: string; hadPii: boolean } {
  const piiRegex = /(?:\+?254|0)[17]\d{8}/g;
  const hadPii = piiRegex.test(raw);
  const clean = raw.replace(/(?:\+?254|0)[17]\d{8}/g, '[REDACTED_PHONE]').trim().slice(0, 495);
  return {
    clean: clean.length > 0 ? clean : 'Field observation logged',
    hadPii,
  };
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return Date.now();
}

export function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function subscribeConstituencies(
  uid: string,
  onData: (items: CloudConstituencyDoc[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'constituencies';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(350));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudConstituencyDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        const wardNames = Array.isArray(data.wardNames) ? (data.wardNames as string[]) : ['Ward 1'];
        const sectorNames = Array.isArray(data.sectorNames)
          ? (data.sectorNames as string[])
          : ['Dispensary Drug Stocking & Clinic Staffing'];

        const deliveryLookup: Record<string, string[]> = {};
        for (const w of wardNames) deliveryLookup[w] = [];
        const keys = Array.isArray(data.deliveryKeys) ? (data.deliveryKeys as string[]) : [];
        for (const k of keys) {
          const [wName, sName] = String(k).split('::');
          if (wName && sName) {
            if (!deliveryLookup[wName]) deliveryLookup[wName] = [];
            if (!deliveryLookup[wName].includes(sName)) {
              deliveryLookup[wName].push(sName);
            }
          }
        }

        const profile = createCustomConstituencyProfile({
          id: String(data.constituencyId || d.id),
          name: String(data.name || 'Custom Constituency'),
          county: String(data.county || 'Custom County'),
          registeredVoters: Number(data.registeredVoters || 95000),
          discretionaryBudgetM: Number(data.discretionaryBudgetM || 150),
          wardNames,
          sectorNames,
        });

        return {
          docId: d.id,
          profile,
          deliveryLookup,
          updatedAtMs: tsToMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeLiveRecords(
  uid: string,
  onData: (items: CloudLiveRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'live_records';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(1500));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudLiveRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          docId: d.id,
          constituencyId: String(data.constituencyId || ''),
          wardName: String(data.wardName || ''),
          sector: String(data.sector || ''),
          channel: String(data.channel || 'Field SMS Poll'),
          language: String(data.language || 'Swahili'),
          demographic: String(data.demographic || 'Peri-Urban Households'),
          mandateClaimed: (data.mandateClaimed || 'County Executive') as CloudLiveRecord['mandateClaimed'],
          trueMandate: (data.trueMandate || 'County Executive') as CloudLiveRecord['trueMandate'],
          rawPolarity: Number(data.rawPolarity ?? 0),
          sarcasmProbability: Number(data.sarcasmProbability ?? 0),
          correctedPolarity: Number(data.correctedPolarity ?? 0),
          treatmentExposed: Boolean(data.treatmentExposed),
          isBotCluster: Boolean(data.isBotCluster),
          hasPiiLeak: Boolean(data.hasPiiLeak),
          excerpt: String(data.excerpt || ''),
          recordedDate: String(data.recordedDate || todayDateKey()),
          dayOffset: Number(data.dayOffset ?? 0),
          status: (data.status || 'active') as CloudLiveRecord['status'],
          createdAtMs: tsToMillis(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeDailySnapshots(
  uid: string,
  onData: (items: CloudDailySnapshot[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'daily_snapshots';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(365));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudDailySnapshot[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          docId: d.id,
          constituencyId: String(data.constituencyId || ''),
          constituencyName: String(data.constituencyName || ''),
          dateKey: String(data.dateKey || todayDateKey()),
          totalRecords: Number(data.totalRecords ?? 0),
          organicRecords: Number(data.organicRecords ?? 0),
          quarantinedBotRecords: Number(data.quarantinedBotRecords ?? 0),
          rawApprovalPct: Number(data.rawApprovalPct ?? 0),
          trollAdjustedPct: Number(data.trollAdjustedPct ?? 0),
          forecast90dPct: Number(data.forecast90dPct ?? 0),
          topPrioritySector: String(data.topPrioritySector || ''),
          updatedAtMs: tsToMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeBriefingLogs(
  uid: string,
  onData: (items: CloudBriefingLog[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'tactical_briefings';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudBriefingLog[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          docId: d.id,
          constituencyId: String(data.constituencyId || ''),
          engineUsed: (data.engineUsed === 'cloud' ? 'cloud' : 'local') as 'local' | 'cloud',
          headline: String(data.headline || ''),
          executiveSummary: String(data.executiveSummary || ''),
          watchFlags: Array.isArray(data.watchFlags) ? (data.watchFlags as string[]) : [],
          createdAtMs: tsToMillis(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveConstituencyToCloud(
  uid: string,
  profile: ConstituencyProfile,
  deliveryLookup?: Record<string, string[]>,
  existsInCloud: boolean = false
): Promise<void> {
  const docId = sanitizeDocId(`${uid.slice(0, 10)}_${profile.id}`);
  const path = `constituencies/${docId}`;
  const wardNames = profile.wards.map((w) => boundedText(w.name, 'Ward', 1, 80)).slice(0, 40);
  const sectorNames = profile.causalSectors
    .map((s) => boundedText(s.sector, 'Service Sector', 1, 100))
    .slice(0, 25);

  const deliveryKeys: string[] = [];
  if (deliveryLookup) {
    for (const [wName, secs] of Object.entries(deliveryLookup)) {
      for (const sName of secs) {
        const entry = `${wName}::${sName}`.slice(0, 180);
        if (deliveryKeys.length < 250) deliveryKeys.push(entry);
      }
    }
  }

  try {
    if (existsInCloud) {
      await updateDoc(doc(db, 'constituencies', docId), {
        name: boundedText(profile.name, 'Constituency', 2, 100),
        county: boundedText(profile.county, 'Kenya', 2, 100),
        registeredVoters: clampNum(Math.round(profile.registeredVoters), 1000, 5000000),
        discretionaryBudgetM: clampNum(Number(profile.discretionaryBudgetM), 1, 100000),
        wardNames,
        sectorNames,
        deliveryKeys,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'constituencies', docId), {
        ownerUid: sanitizeDocId(uid),
        constituencyId: sanitizeDocId(profile.id),
        name: boundedText(profile.name, 'Constituency', 2, 100),
        county: boundedText(profile.county, 'Kenya', 2, 100),
        registeredVoters: clampNum(Math.round(profile.registeredVoters), 1000, 5000000),
        discretionaryBudgetM: clampNum(Number(profile.discretionaryBudgetM), 1, 100000),
        wardNames,
        sectorNames,
        deliveryKeys,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsInCloud ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export interface NewLiveObservationInput {
  constituencyId: string;
  wardName: string;
  sector: string;
  channel: string;
  language: string;
  demographic: string;
  mandateClaimed: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  trueMandate: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  polarity: number;
  sarcasmProbability?: number;
  treatmentExposed: boolean;
  isBotCluster?: boolean;
  excerpt: string;
  recordedDate?: string;
}

export async function addLiveRecordToCloud(
  uid: string,
  input: NewLiveObservationInput
): Promise<string> {
  const docId = sanitizeDocId(`rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const path = `live_records/${docId}`;
  const { clean, hadPii } = scrubPiiText(input.excerpt);
  const rawPol = clampNum(input.polarity, -1, 1);
  const sarcProb = clampNum(input.sarcasmProbability ?? (rawPol > 0.2 && /congrats|asante sana|wow/i.test(clean) ? 0.72 : 0.08), 0, 1);
  const corrPol = sarcProb >= 0.6 && rawPol > 0 ? clampNum(-Math.abs(rawPol) * 0.85, -1, 1) : rawPol;
  const dateStr =
    input.recordedDate && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(input.recordedDate)
      ? input.recordedDate
      : todayDateKey();

  try {
    await setDoc(doc(db, 'live_records', docId), {
      ownerUid: sanitizeDocId(uid),
      constituencyId: sanitizeDocId(input.constituencyId),
      wardName: boundedText(input.wardName, 'Central Ward', 1, 100),
      sector: boundedText(input.sector, 'Public Service', 1, 120),
      channel: boundedText(input.channel, 'KoboCollect Survey', 1, 80),
      language: boundedText(input.language, 'Swahili', 1, 60),
      demographic: boundedText(input.demographic, 'Peri-Urban Households', 1, 80),
      mandateClaimed: input.mandateClaimed,
      trueMandate: input.trueMandate,
      rawPolarity: Number(rawPol.toFixed(2)),
      sarcasmProbability: Number(sarcProb.toFixed(2)),
      correctedPolarity: Number(corrPol.toFixed(2)),
      treatmentExposed: Boolean(input.treatmentExposed),
      isBotCluster: Boolean(input.isBotCluster),
      hasPiiLeak: hadPii,
      excerpt: clean,
      recordedDate: dateStr,
      dayOffset: 0,
      status: input.isBotCluster ? 'quarantined' : 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function batchUploadLiveRecordsToCloud(
  uid: string,
  records: CivicRecord[],
  maxSyncRows: number = 350
): Promise<number> {
  const slice = records.slice(0, Math.min(maxSyncRows, 450));
  if (slice.length === 0) return 0;

  const path = 'live_records';
  const baseDate = Date.now();
  try {
    const batch = writeBatch(db);
    slice.forEach((r, idx) => {
      const docId = sanitizeDocId(`batch-${baseDate}-${idx}-${r.id}`);
      const { clean, hadPii } = scrubPiiText(r.excerpt);
      const dayMs = baseDate + clampNum(r.dayOffset, -365, 0) * 86400000;
      const dateStr = new Date(dayMs).toISOString().slice(0, 10);

      batch.set(doc(db, 'live_records', docId), {
        ownerUid: sanitizeDocId(uid),
        constituencyId: sanitizeDocId(r.constituencyId),
        wardName: boundedText(r.wardName, 'Ward', 1, 100),
        sector: boundedText(r.sector, 'Service Sector', 1, 120),
        channel: boundedText(r.channel, 'Field SMS Poll', 1, 80),
        language: boundedText(r.language, 'Swahili', 1, 60),
        demographic: boundedText(r.demographic, 'Peri-Urban Households', 1, 80),
        mandateClaimed: r.mandateClaimed,
        trueMandate: r.trueMandate,
        rawPolarity: clampNum(r.rawPolarity, -1, 1),
        sarcasmProbability: clampNum(r.sarcasmProbability, 0, 1),
        correctedPolarity: clampNum(r.correctedPolarity, -1, 1),
        treatmentExposed: Boolean(r.treatmentExposed),
        isBotCluster: Boolean(r.isBotCluster),
        hasPiiLeak: Boolean(r.hasPiiLeak || hadPii),
        excerpt: clean,
        recordedDate: dateStr,
        dayOffset: clampNum(r.dayOffset, -365, 365),
        status: r.isBotCluster ? 'quarantined' : 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return slice.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateLiveRecordStatusInCloud(
  docId: string,
  nextStatus: 'verified' | 'quarantined',
  isBotCluster: boolean,
  treatmentExposed: boolean
): Promise<void> {
  const safeId = sanitizeDocId(docId);
  const path = `live_records/${safeId}`;
  try {
    await updateDoc(doc(db, 'live_records', safeId), {
      status: nextStatus,
      isBotCluster,
      treatmentExposed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveDailySnapshotToCloud(
  uid: string,
  constituency: ConstituencyProfile,
  summary: TrainedPipelineSummary,
  dateKey: string = todayDateKey(),
  existsForDate: boolean = false
): Promise<void> {
  const safeCid = sanitizeDocId(constituency.id);
  const docId = sanitizeDocId(`${uid.slice(0, 8)}_${safeCid}_${dateKey}`);
  const path = `daily_snapshots/${docId}`;
  const topSector = boundedText(
    summary.sectorStats[0]?.sectorName ?? constituency.causalSectors[0]?.sector ?? 'Priority Service',
    'Priority Service',
    1,
    120
  );

  try {
    if (existsForDate) {
      await updateDoc(doc(db, 'daily_snapshots', docId), {
        totalRecords: clampNum(summary.totalRecords, 0, 1000000),
        organicRecords: clampNum(summary.organicRecords, 0, 1000000),
        quarantinedBotRecords: clampNum(summary.quarantinedBotRecords, 0, 1000000),
        rawApprovalPct: clampNum(summary.overallRawApprovalPct, 0, 100),
        trollAdjustedPct: clampNum(summary.overallTrollAdjustedPct, 0, 100),
        forecast90dPct: clampNum(summary.forecast90dPct, 0, 100),
        topPrioritySector: topSector,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'daily_snapshots', docId), {
        ownerUid: sanitizeDocId(uid),
        constituencyId: safeCid,
        constituencyName: boundedText(constituency.name, 'Constituency', 2, 100),
        dateKey: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey) ? dateKey : todayDateKey(),
        totalRecords: clampNum(summary.totalRecords, 0, 1000000),
        organicRecords: clampNum(summary.organicRecords, 0, 1000000),
        quarantinedBotRecords: clampNum(summary.quarantinedBotRecords, 0, 1000000),
        rawApprovalPct: clampNum(summary.overallRawApprovalPct, 0, 100),
        trollAdjustedPct: clampNum(summary.overallTrollAdjustedPct, 0, 100),
        forecast90dPct: clampNum(summary.forecast90dPct, 0, 100),
        topPrioritySector: topSector,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsForDate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveBriefingLogToCloud(
  uid: string,
  constituencyId: string,
  briefing: TacticalBriefingResult
): Promise<void> {
  const docId = sanitizeDocId(`brf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const path = `tactical_briefings/${docId}`;
  try {
    await setDoc(doc(db, 'tactical_briefings', docId), {
      ownerUid: sanitizeDocId(uid),
      constituencyId: sanitizeDocId(constituencyId),
      engineUsed: briefing.engineUsed === 'cloud' ? 'cloud' : 'local',
      headline: boundedText(briefing.headline, 'Tactical Briefing', 3, 200),
      executiveSummary: boundedText(briefing.executiveSummary, 'Executive summary recorded.', 5, 1500),
      watchFlags: (briefing.watchFlags || [])
        .map((w) => boundedText(w, 'Watch flag', 1, 200))
        .slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudDocument(
  collectionName: 'live_records' | 'daily_snapshots' | 'constituencies' | 'tactical_briefings',
  docId: string
): Promise<void> {
  const safeId = sanitizeDocId(docId);
  const path = `${collectionName}/${safeId}`;
  try {
    await deleteDoc(doc(db, collectionName, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
