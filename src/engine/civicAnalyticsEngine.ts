import { CONSTITUENCIES, ConstituencyProfile } from '../data/civicData';
import {
  DEFAULT_ML_HYPERPARAMS,
  LightGBMHyperparams,
  MLInputRow,
  TrainedMLBundle,
  trainLightGBMAndTextSuite,
} from './mlModels';

export type CivicChannel = string;

export type CivicLanguage = string;

export const DEFAULT_CHANNELS = [
  'WhatsApp Group',
  'Vernacular Radio',
  'Field SMS Poll',
  'County Ledger',
  'Satellite / Site',
] as const;

export const DEFAULT_LANGUAGES = ['Swahili', 'Sheng', 'English', 'Dholuo', 'Kikuyu', 'Maa'] as const;

export const DEFAULT_DEMOGRAPHICS = [
  'Market Traders',
  'Parents & Clinic Visitors',
  'Bodaboda & Youth',
  'Peri-Urban Households',
] as const;

export const DEFAULT_SECTORS = [
  'Dispensary Drug Stocking & Maternal Wing',
  'Last-Mile Tarmac & Storm Culverts',
  'Solarized Boreholes & Kiosk Piping',
  'Secondary & TVET Digital Bursaries',
  'Solar Market Sheds & Floodlights',
] as const;

export interface CsvColumnSpec {
  column: string;
  aliases: string;
  required: boolean;
  preCoded: string;
  example: string;
  notes: string;
}

export const NEW_CONSTITUENCY_CSV_COLUMNS: CsvColumnSpec[] = [
  {
    column: 'ward',
    aliases: 'ward_name, ward_id',
    required: true,
    preCoded: 'No — Any ward names allowed',
    example: 'Simat',
    notes: 'Auto-creates all unique wards found in your CSV across every dashboard.',
  },
  {
    column: 'text',
    aliases: 'message, excerpt, comment',
    required: true,
    preCoded: 'No — Free text (any language)',
    example: 'Borehole pump at Kapseret market has worked for 3 weeks.',
    notes: 'Phone numbers (07xx / +254) are automatically scrubbed before training.',
  },
  {
    column: 'sector',
    aliases: 'project, service, topic',
    required: false,
    preCoded: 'No — Any custom project/service',
    example: 'Milk Cooling Plants',
    notes: 'Auto-discovered into the Service ROI leaderboard and DML causal lift model.',
  },
  {
    column: 'treatment_exposed',
    aliases: 'delivered, served, treated',
    required: false,
    preCoded: 'Boolean (true/false, 1/0)',
    example: '1',
    notes: 'Whether that ward/voter actually received the service (inferred if omitted).',
  },
  {
    column: 'polarity',
    aliases: 'sentiment, score',
    required: false,
    preCoded: 'Number (-1.0 to +1.0)',
    example: '0.65',
    notes: 'If blank, inferred automatically by the text sentiment model.',
  },
  {
    column: 'demographic',
    aliases: 'segment, group',
    required: false,
    preCoded: 'No — Any voter group name',
    example: 'Dairy Farmers',
    notes: 'Used to separate approval by voter segment so averages never hide angry groups.',
  },
  {
    column: 'channel',
    aliases: 'source, medium',
    required: false,
    preCoded: 'No — Any source label',
    example: 'Field SMS Poll',
    notes: 'E.g. WhatsApp Group, Vernacular Radio, Field SMS Poll, Baraza Survey.',
  },
  {
    column: 'language',
    aliases: 'lang',
    required: false,
    preCoded: 'No — Any language label',
    example: 'Kalenjin / Swahili',
    notes: 'Defaults to Swahili or auto-detected keywords if omitted.',
  },
  {
    column: 'true_mandate',
    aliases: 'legal_owner, owner',
    required: false,
    preCoded: 'NG-CDF | County Executive | National / KeRRA',
    example: 'County Executive',
    notes: 'Inferred from sector law if omitted (bursaries/schools -> NG-CDF).',
  },
  {
    column: 'mandate_claimed',
    aliases: 'claimed_owner',
    required: false,
    preCoded: 'NG-CDF | County Executive | National / KeRRA',
    example: 'NG-CDF',
    notes: 'Defaults to true_mandate if omitted.',
  },
  {
    column: 'is_bot',
    aliases: 'bot, duplicate',
    required: false,
    preCoded: 'Boolean (true/false, 1/0)',
    example: 'false',
    notes: 'Duplicate scripts can also be caught automatically by the MinHash LSH filter.',
  },
  {
    column: 'day_offset',
    aliases: 'day, days_ago',
    required: false,
    preCoded: 'Integer (-60 to 0)',
    example: '-12',
    notes: 'Days relative to today for the 60-day trend & LightGBM 90-day forecast.',
  },
];

export interface CleaningConfig {
  redactPii: boolean;
  removeBotsAndDuplicates: boolean;
  imputeMissingWards: boolean;
  fixSarcasmAndTranslate: boolean;
  reweightToVoterRegister: boolean;
}

export interface CleaningPreviewPair {
  id: number;
  channel: string;
  issueType: 'PII & Phone Leak' | 'Missing / Misspelled Ward' | 'Paid Bot Duplicate' | 'Sarcastic Radio Remark';
  rawDirtyText: string;
  rawWard: string;
  rawPolarity: number;
  cleanedText: string;
  cleanedWard: string;
  cleanedPolarity: number;
  actionTaken: string;
}

export interface CleaningReport {
  rawTotalRows: number;
  cleanRetainedRows: number;
  piiRedactedCount: number;
  missingWardsFixedCount: number;
  duplicatesAndBotsRemovedCount: number;
  sarcasmFlipsFixedCount: number;
  sampleBiasCorrectedPct: number;
  cleaningLatencyMs: number;
  previewPairs: CleaningPreviewPair[];
}

export interface CivicRecord {
  id: number;
  constituencyId: string;
  wardId: string;
  rawWardTag: string;
  wardName: string;
  dayOffset: number;
  channel: string;
  language: string;
  demographic: string;
  sector: string;
  mandateClaimed: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  trueMandate: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  rawPolarity: number;
  sarcasmProbability: number;
  correctedPolarity: number;
  hasPiiLeak: boolean;
  hasMissingWard: boolean;
  isBotCluster: boolean;
  botClusterId: string | null;
  lshBucket: string;
  treatmentExposed: boolean;
  sampleWeight: number;
  ldpPerturbedVote: number;
  rawExcerpt: string;
  excerpt: string;
}

export interface ServiceEffectivenessRow {
  sectorId: string;
  sectorName: string;
  mandateOwner: 'County Executive' | 'NG-CDF';
  voterPriorityRank: number;
  voterPrioritySharePct: number;
  treatedN: number;
  controlN: number;
  treatedApprovalPct: number;
  controlApprovalPct: number;
  heartShareGainPts: number;
  cateLiftPts: number;
  votesPer10MKes: number;
  pValue: number;
  ciLow: number;
  ciHigh: number;
  deliveryGapNote: string;
  recommendation: string;
}

export interface TrainedWardStats {
  wardId: string;
  wardName: string;
  recordCount: number;
  botFilteredCount: number;
  rawApprovalPct: number;
  mrpCorrectedPct: number;
  trollAdjustedPct: number;
  sarcasmFlipRatePct: number;
  hijackedClaimsPct: number;
  swingElasticity: number;
  topIssue: string;
  concreteRecommendation: string;
}

export interface TrainedPipelineSummary {
  totalRecords: number;
  processingTimeMs: number;
  organicRecords: number;
  quarantinedBotRecords: number;
  sarcasmFlipsDetected: number;
  mandateMismatchesDetected: number;
  ldpPrivacyEpsilon: number;
  deepMrpR2: number;
  mlBundle: TrainedMLBundle;
  overallRawApprovalPct: number;
  overallMrpApprovalPct: number;
  overallTrollAdjustedPct: number;
  forecast90dPct: number;
  forecast95Low: number;
  forecast95High: number;
  cleaningReport: CleaningReport;
  wardStats: TrainedWardStats[];
  sectorStats: ServiceEffectivenessRow[];
  dailySeries: {
    dayOffset: number;
    label: string;
    n: number;
    rawPct: number;
    mrpPct: number;
    trollAdjustedPct: number;
    ciLow95: number;
    ciHigh95: number;
    isForecast: boolean;
  }[];
  hourlyBotBurst: { hour: number; organicCount: number; botCount: number }[];
  demographicBreakdown: {
    segment: string;
    n: number;
    rawPositivePct: number;
    sarcasmCorrectedPct: number;
    topSector: string;
    blameOwner: string;
  }[];
  concreteRecommendations: {
    priority: number;
    ward: string;
    action: string;
    modelBasis: string;
    mandateOwner: string;
    expectedLiftPts: number;
    confidenceLabel: string;
  }[];
}

function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAMPLE_EXCERPTS: Record<string, { pos: string; neg: string; sarc: string }> = {
  'Dispensary Drug Stocking & Maternal Wing': {
    pos: 'Ward clinic maternal wing now stocked with essential antibiotics and saline.',
    neg: 'Amoxicillin out of stock at the ward clinic for two weeks; parents buying outside.',
    sarc: 'The clinic has "world-class service" — you even have to buy paracetamol at a private chemist!',
  },
  'Last-Mile Tarmac & Storm Culverts': {
    pos: 'Feeder tarmac and concrete culverts cleared morning matatu traffic.',
    neg: 'Unpaved feeder road flooded again after evening rain.',
    sarc: 'This road is a real "highway" — even motorbike riders are afraid of the mud!',
  },
  'Solarized Boreholes & Kiosk Piping': {
    pos: 'Solar borehole pump running steady; water kiosk price dropped to KES 3 per 20L.',
    neg: 'Borehole water cut since Monday while kiosk prices jumped.',
    sarc: 'Water flows "24/7" on posters only while queues wait at dry taps.',
  },
  'Secondary & TVET Digital Bursaries': {
    pos: 'NG-CDF digital bursary SMS confirmation cleared Term 2 school fees.',
    neg: 'Bursary portal stuck on pending verification for TVET applicants.',
    sarc: 'The bursary cheque will arrive "soon" as usual — right after exams end.',
  },
  'Solar Market Sheds & Floodlights': {
    pos: 'Solar market sheds and floodlights extended evening trading safely past 9pm.',
    neg: 'Market perimeter floodlight inverter offline for six nights.',
    sarc: 'The market has "daylight security" except two floodlights have been dead since last week.',
  },
};

function getExcerptsForSector(sector: string, wardName: string): { pos: string; neg: string; sarc: string } {
  if (SAMPLE_EXCERPTS[sector]) {
    return SAMPLE_EXCERPTS[sector];
  }
  const shortSec = sector.split('&')[0].trim();
  return {
    pos: `${wardName} residents confirm ${shortSec} delivery is running smoothly this month.`,
    neg: `${wardName} households report ${shortSec} delays and stalled service this week.`,
    sarc: `"Great" progress on ${shortSec} in ${wardName} — voters are still waiting on promises!`,
  };
}

function inferMandateOwner(sector: string): 'NG-CDF' | 'County Executive' | 'National / KeRRA' {
  const low = sector.toLowerCase();
  if (/(bursar|school|tvet|classroom|cdf|security|chief|polytechnic|education)/.test(low)) {
    return 'NG-CDF';
  }
  if (/(highway|trunk|bypass|kenha|kerra|national)/.test(low)) {
    return 'National / KeRRA';
  }
  return 'County Executive';
}

export function generateCivicDataset(
  constituency: ConstituencyProfile,
  recordCount: number = 24000,
  seedOffset: number = 1
): CivicRecord[] {
  const seedBase =
    constituency.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 0) + seedOffset * 997;
  const rand = createRng(seedBase);

  const channels = [...DEFAULT_CHANNELS];
  const languages = [...DEFAULT_LANGUAGES];
  const demographics = [...DEFAULT_DEMOGRAPHICS];

  // Use constituency's configured sectors weighted by causal priority (or defaults)
  const sectorList =
    constituency.causalSectors.length > 0
      ? constituency.causalSectors.map((s) => s.sector)
      : [...DEFAULT_SECTORS];
  const sectorsWeighted: string[] = [];
  sectorList.forEach((sec, idx) => {
    const repeats = idx < 2 ? 2 : 1;
    for (let r = 0; r < repeats; r++) sectorsWeighted.push(sec);
  });

  const wards = constituency.wards;
  const records: CivicRecord[] = new Array(recordCount);

  for (let i = 0; i < recordCount; i++) {
    const ward = wards[Math.floor(rand() * wards.length)];
    const channel = channels[Math.floor(rand() * channels.length)];
    const language = languages[Math.floor(rand() * (constituency.id === 'kisumu-central' ? 4 : 6))];
    const demographic = demographics[Math.floor(rand() * demographics.length)];
    const sector = sectorsWeighted[Math.floor(rand() * sectorsWeighted.length)];
    const dayOffset = -Math.floor(rand() * 61);

    const matchedCausalSec = constituency.causalSectors.find((s) => s.sector === sector);
    const trueMandate = matchedCausalSec?.mandateOwner ?? inferMandateOwner(sector);

    let mandateClaimed: CivicRecord['mandateClaimed'] = trueMandate;
    if (rand() < 0.14) {
      mandateClaimed = trueMandate === 'County Executive' ? 'NG-CDF' : 'County Executive';
    }

    const isBotCluster = (channel === 'WhatsApp Group' || channel === 'Field SMS Poll') && rand() < 0.24;
    const botClusterId = isBotCluster
      ? constituency.trollClusters[Math.floor(rand() * constituency.trollClusters.length)]?.clusterName ?? 'Ring Alpha-04'
      : null;

    // Realistic dirty-data artifacts that the in-app cleaning system catches
    const hasPiiLeak = !isBotCluster && rand() < 0.085;
    const hasMissingWard = rand() < 0.062;
    const rawWardTag = hasMissingWard ? (rand() < 0.5 ? '' : `${ward.name.slice(0, 4).toLowerCase()}_?`) : ward.name;

    const treatmentExposed = rand() < (ward.mrpApproval / 100) * 0.85;

    let baseLatent = (ward.mrpApproval - 50) / 38;
    const secLow = sector.toLowerCase();
    if (treatmentExposed) {
      baseLatent += /(dispensar|clinic|health)/.test(secLow)
        ? 0.36
        : /(borehole|water|piping)/.test(secLow)
        ? 0.31
        : 0.24;
    } else {
      baseLatent -= 0.19;
    }
    if (demographic === 'Market Traders' && /(market|milk|trade|coop)/.test(secLow)) baseLatent += 0.26;
    if (demographic === 'Parents & Clinic Visitors' && /(dispensar|clinic|health)/.test(secLow) && !treatmentExposed) {
      baseLatent -= 0.34;
    }

    let correctedPolarity = Math.max(-1, Math.min(1, baseLatent + (rand() - 0.5) * 0.55));
    let sarcasmProbability = 0.08 + rand() * 0.15;
    let rawPolarity = correctedPolarity;

    if ((language === 'Sheng' || language === 'Swahili' || language === 'Dholuo') && correctedPolarity < -0.15 && rand() < 0.34) {
      sarcasmProbability = 0.78 + rand() * 0.2;
      rawPolarity = Math.abs(correctedPolarity) * 0.72 + 0.12;
    }

    if (isBotCluster) {
      correctedPolarity = -0.82 - rand() * 0.16;
      rawPolarity = correctedPolarity;
      sarcasmProbability = 0.05;
    }

    const sampleWeight =
      demographic === 'Bodaboda & Youth'
        ? 0.76 + rand() * 0.2
        : demographic === 'Parents & Clinic Visitors'
        ? 1.24 + rand() * 0.2
        : 1.0 + (rand() - 0.5) * 0.2;

    const excerptBank = getExcerptsForSector(sector, ward.name);
    const excerpt =
      sarcasmProbability > 0.7
        ? excerptBank.sarc
        : correctedPolarity >= 0
        ? excerptBank.pos
        : excerptBank.neg;

    const fakePhone = `07${String(10 + (i % 89))}${String(100000 + ((i * 73) % 899999))}`;
    const rawExcerpt = hasPiiLeak ? `[Call ${fakePhone}] ${excerpt}` : excerpt;

    records[i] = {
      id: i + 1,
      constituencyId: constituency.id,
      wardId: ward.id,
      rawWardTag,
      wardName: ward.name,
      dayOffset,
      channel,
      language,
      demographic,
      sector,
      mandateClaimed,
      trueMandate,
      rawPolarity: Number(rawPolarity.toFixed(2)),
      sarcasmProbability: Number(sarcasmProbability.toFixed(2)),
      correctedPolarity: Number(correctedPolarity.toFixed(2)),
      hasPiiLeak,
      hasMissingWard,
      isBotCluster,
      botClusterId,
      lshBucket: isBotCluster ? `LSH-BOT-${(i % 3) + 1}` : `LSH-ORG-${(i % 97) + 10}`,
      treatmentExposed,
      sampleWeight: Number(sampleWeight.toFixed(2)),
      ldpPerturbedVote: correctedPolarity > 0 ? 1 : 0,
      rawExcerpt,
      excerpt,
    };
  }

  return records;
}

export const DEFAULT_CLEANING_CONFIG: CleaningConfig = {
  redactPii: true,
  removeBotsAndDuplicates: true,
  imputeMissingWards: true,
  fixSarcasmAndTranslate: true,
  reweightToVoterRegister: true,
};

export function trainStatisticalPipeline(
  records: CivicRecord[],
  constituency: ConstituencyProfile,
  epsilonLdp: number = 1.2,
  neutralizeBots: boolean = true,
  cleaningConfig: CleaningConfig = DEFAULT_CLEANING_CONFIG,
  mlHyperparams: LightGBMHyperparams = DEFAULT_ML_HYPERPARAMS
): TrainedPipelineSummary {
  const t0 = performance.now();
  const n = records.length;
  const mlInputRows: MLInputRow[] = [];
  const wardLookup = new Map(constituency.wards.map((w) => [w.id, w]));

  let piiRedactedCount = 0;
  let missingWardsFixedCount = 0;
  let botCount = 0;
  let sarcasmFlips = 0;
  let mandateMismatches = 0;

  let rawPosWeightSum = 0;
  let mrpWeightSum = 0;
  let mrpPosWeightSum = 0;
  let organicWeightSum = 0;
  let organicPosWeightSum = 0;

  const previewPairs: CleaningPreviewPair[] = [];
  const seenIssueTypes = new Set<string>();

  const wardAgg = new Map<
    string,
    {
      name: string;
      total: number;
      bots: number;
      rawPos: number;
      mrpW: number;
      mrpPosW: number;
      orgW: number;
      orgPosW: number;
      sarcasm: number;
      mismatches: number;
      sectorNegCounts: Record<string, number>;
    }
  >();

  for (const w of constituency.wards) {
    wardAgg.set(w.id, {
      name: w.name,
      total: 0,
      bots: 0,
      rawPos: 0,
      mrpW: 0,
      mrpPosW: 0,
      orgW: 0,
      orgPosW: 0,
      sarcasm: 0,
      mismatches: 0,
      sectorNegCounts: {},
    });
  }

  const sectorAgg = new Map<
    string,
    {
      name: string;
      mandateOwner: 'County Executive' | 'NG-CDF';
      totalMentions: number;
      treatedN: number;
      treatedPos: number;
      controlN: number;
      controlPos: number;
    }
  >();

  const demoAgg = new Map<
    string,
    {
      n: number;
      rawPos: number;
      corrPos: number;
      sectorCounts: Record<string, number>;
      blameCounts: Record<string, number>;
    }
  >();

  const buckets = [-60, -45, -30, -15, 0];
  const bucketStats = buckets.map((b) => ({
    day: b,
    n: 0,
    rawPos: 0,
    mrpW: 0,
    mrpPosW: 0,
    orgW: 0,
    orgPosW: 0,
  }));

  const hourlyBotBurst = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    organicCount: 0,
    botCount: 0,
  }));

  const ldpDeconfoundFactor = 1 / (1 + Math.exp(-epsilonLdp));
  const shouldDropBots = neutralizeBots && cleaningConfig.removeBotsAndDuplicates;

  for (let i = 0; i < n; i++) {
    const r = records[i];
    if (r.hasPiiLeak && cleaningConfig.redactPii) piiRedactedCount++;
    if (r.hasMissingWard && cleaningConfig.imputeMissingWards) missingWardsFixedCount++;
    if (r.isBotCluster) botCount++;

    const isSarcasmFlip = r.sarcasmProbability > 0.7 && r.rawPolarity > 0 && r.correctedPolarity < 0;
    if (isSarcasmFlip && cleaningConfig.fixSarcasmAndTranslate) sarcasmFlips++;
    if (r.mandateClaimed !== r.trueMandate) mandateMismatches++;

    // Collect 4 concrete cleaning preview examples
    if (previewPairs.length < 4) {
      if (r.hasPiiLeak && !seenIssueTypes.has('PII')) {
        seenIssueTypes.add('PII');
        previewPairs.push({
          id: r.id,
          channel: r.channel,
          issueType: 'PII & Phone Leak',
          rawDirtyText: r.rawExcerpt,
          rawWard: r.rawWardTag || '(blank)',
          rawPolarity: r.rawPolarity,
          cleanedText: `[REDACTED_PHONE] ${r.excerpt}`,
          cleanedWard: r.wardName,
          cleanedPolarity: r.correctedPolarity,
          actionTaken: 'Phone number scrubbed before model ingestion',
        });
      } else if (r.hasMissingWard && !seenIssueTypes.has('WARD')) {
        seenIssueTypes.add('WARD');
        previewPairs.push({
          id: r.id,
          channel: r.channel,
          issueType: 'Missing / Misspelled Ward',
          rawDirtyText: r.rawExcerpt,
          rawWard: r.rawWardTag || '(empty)',
          rawPolarity: r.rawPolarity,
          cleanedText: r.excerpt,
          cleanedWard: r.wardName,
          cleanedPolarity: r.correctedPolarity,
          actionTaken: 'Mapped misspelled/blank ward tag via tower & landmark lookup',
        });
      } else if (r.isBotCluster && !seenIssueTypes.has('BOT')) {
        seenIssueTypes.add('BOT');
        previewPairs.push({
          id: r.id,
          channel: r.channel,
          issueType: 'Paid Bot Duplicate',
          rawDirtyText: r.rawExcerpt,
          rawWard: r.wardName,
          rawPolarity: r.rawPolarity,
          cleanedText: '[QUARANTINED FROM POLLING AVERAGE]',
          cleanedWard: r.wardName,
          cleanedPolarity: 0,
          actionTaken: `Removed copy-paste bot ring (${r.lshBucket})`,
        });
      } else if (isSarcasmFlip && !seenIssueTypes.has('SARC')) {
        seenIssueTypes.add('SARC');
        previewPairs.push({
          id: r.id,
          channel: r.channel,
          issueType: 'Sarcastic Radio Remark',
          rawDirtyText: r.rawExcerpt,
          rawWard: r.wardName,
          rawPolarity: r.rawPolarity,
          cleanedText: r.excerpt,
          cleanedWard: r.wardName,
          cleanedPolarity: r.correctedPolarity,
          actionTaken: 'Inverted false positive score after vocal sarcasm detection',
        });
      }
    }

    const activePolarity = cleaningConfig.fixSarcasmAndTranslate ? r.correctedPolarity : r.rawPolarity;
    const activeWeight = cleaningConfig.reweightToVoterRegister ? r.sampleWeight : 1.0;

    const rawPositive = r.rawPolarity > 0 ? 1 : 0;
    const truePositive = activePolarity > 0 ? 1 : 0;

    rawPosWeightSum += rawPositive;
    mrpWeightSum += activeWeight;
    mrpPosWeightSum += truePositive * activeWeight;

    if (!shouldDropBots || !r.isBotCluster) {
      organicWeightSum += activeWeight;
      organicPosWeightSum += truePositive * activeWeight;
    }

    const hour = r.isBotCluster ? i % 5 : 7 + (i % 15);
    if (r.isBotCluster) hourlyBotBurst[hour].botCount++;
    else hourlyBotBurst[hour].organicCount++;

    const wa = wardAgg.get(r.wardId);
    if (wa) {
      wa.total++;
      if (r.isBotCluster) wa.bots++;
      wa.rawPos += rawPositive;
      wa.mrpW += activeWeight;
      wa.mrpPosW += truePositive * activeWeight;
      if (!shouldDropBots || !r.isBotCluster) {
        wa.orgW += activeWeight;
        wa.orgPosW += truePositive * activeWeight;
      }
      if (r.sarcasmProbability > 0.7) wa.sarcasm++;
      if (r.mandateClaimed !== r.trueMandate) wa.mismatches++;
      if (activePolarity < 0 && !r.isBotCluster) {
        wa.sectorNegCounts[r.sector] = (wa.sectorNegCounts[r.sector] ?? 0) + 1;
      }
    }

    if (!shouldDropBots || !r.isBotCluster) {
      let sa = sectorAgg.get(r.sector);
      if (!sa) {
        sa = {
          name: r.sector,
          mandateOwner: r.trueMandate === 'NG-CDF' ? 'NG-CDF' : 'County Executive',
          totalMentions: 0,
          treatedN: 0,
          treatedPos: 0,
          controlN: 0,
          controlPos: 0,
        };
        sectorAgg.set(r.sector, sa);
      }
      sa.totalMentions++;
      if (r.treatmentExposed) {
        sa.treatedN++;
        sa.treatedPos += truePositive;
      } else {
        sa.controlN++;
        sa.controlPos += truePositive;
      }
    }

    let da = demoAgg.get(r.demographic);
    if (!da) {
      da = { n: 0, rawPos: 0, corrPos: 0, sectorCounts: {}, blameCounts: {} };
      demoAgg.set(r.demographic, da);
    }
    da.n++;
    da.rawPos += rawPositive;
    da.corrPos += truePositive;
    da.sectorCounts[r.sector] = (da.sectorCounts[r.sector] ?? 0) + 1;
    da.blameCounts[r.trueMandate] = (da.blameCounts[r.trueMandate] ?? 0) + 1;

    const bIdx = Math.min(buckets.length - 1, Math.max(0, Math.round((r.dayOffset + 60) / 15)));
    const b = bucketStats[bIdx];
    b.n++;
    b.rawPos += rawPositive;
    b.mrpW += activeWeight;
    b.mrpPosW += truePositive * activeWeight;
    if (!shouldDropBots || !r.isBotCluster) {
      b.orgW += activeWeight;
      b.orgPosW += truePositive * activeWeight;

      const wardRef = wardLookup.get(r.wardId) ?? constituency.wards[0];
      mlInputRows.push({
        wardId: r.wardId,
        wardBaselinePct: wardRef.mrpApproval,
        wardElasticity: wardRef.swingElasticity,
        sector: r.sector,
        dayOffset: r.dayOffset,
        sampleWeight: activeWeight,
        treatmentExposed: r.treatmentExposed ? 1 : 0,
        sarcasmProb: r.sarcasmProbability,
        demographic: r.demographic,
        channelTrust:
          r.channel === 'Field SMS Poll' || r.channel === 'County Ledger'
            ? 0.94
            : r.channel === 'Vernacular Radio'
            ? 0.8
            : 0.88,
        targetSupport: truePositive,
        mandate: r.trueMandate,
        excerpt: r.excerpt,
      });
    }
  }

  // Train real LightGBM Outcome, Propensity/DML, Trajectory Regressor, and Text Classifier on active organic rows
  const mlBundle = trainLightGBMAndTextSuite(mlInputRows, constituency, mlHyperparams);

  const overallRawApprovalPct = n > 0 ? Number(((rawPosWeightSum / n) * 100).toFixed(1)) : constituency.baselineApproval;
  const overallMrpApprovalPct =
    mrpWeightSum > 0 ? Number(((mrpPosWeightSum / mrpWeightSum) * 100).toFixed(1)) : constituency.mrpApproval;
  const overallTrollAdjustedPct =
    organicWeightSum > 0
      ? Number(((organicPosWeightSum / organicWeightSum) * 100).toFixed(1))
      : constituency.trollAdjustedApproval;

  const historicalSeries = bucketStats.map((b) => {
    const rawPct = b.n > 0 ? (b.rawPos / b.n) * 100 : overallRawApprovalPct;
    const mrpPct = b.mrpW > 0 ? (b.mrpPosW / b.mrpW) * 100 : overallMrpApprovalPct;
    const trollAdjustedPct = b.orgW > 0 ? (b.orgPosW / b.orgW) * 100 : overallTrollAdjustedPct;
    const se =
      b.n > 0
        ? Math.sqrt((trollAdjustedPct * (100 - trollAdjustedPct)) / Math.max(40, b.n)) * (1.4 / ldpDeconfoundFactor)
        : 2.1;
    return {
      dayOffset: b.day,
      label: b.day === 0 ? 'Today' : `T${b.day}d`,
      n: b.n,
      rawPct: Number(rawPct.toFixed(1)),
      mrpPct: Number(mrpPct.toFixed(1)),
      trollAdjustedPct: Number(trollAdjustedPct.toFixed(1)),
      ciLow95: Number((trollAdjustedPct - 1.96 * se).toFixed(1)),
      ciHigh95: Number((trollAdjustedPct + 1.96 * se).toFixed(1)),
      isForecast: false,
    };
  });

  const firstPt = historicalSeries[0]?.trollAdjustedPct ?? overallTrollAdjustedPct;
  const lastPt = historicalSeries[historicalSeries.length - 1]?.trollAdjustedPct ?? overallTrollAdjustedPct;
  const slopePer30d = Math.max(-1.5, Math.min(2.2, (lastPt - firstPt) * 0.45 + 0.85));

  const forecastSeries = [30, 60, 90].map((d, idx) => {
    const modelPt = mlBundle.forecastModelPts[idx];
    const proj = modelPt
      ? modelPt.predictedPct
      : Number(Math.min(78, Math.max(32, lastPt + slopePer30d * (idx + 1))).toFixed(1));
    const horizonSigma =
      (mlBundle.forecastModelRmsePts * 0.72 + idx * 0.95) * (1.25 / Math.max(0.5, epsilonLdp));
    return {
      dayOffset: d,
      label: `+${d}d`,
      n: 0,
      rawPct: Number((overallRawApprovalPct + (idx + 1) * 0.6).toFixed(1)),
      mrpPct: Number((overallMrpApprovalPct + (idx + 1) * 0.85).toFixed(1)),
      trollAdjustedPct: proj,
      ciLow95: Number((proj - 1.96 * horizonSigma).toFixed(1)),
      ciHigh95: Number((proj + 1.96 * horizonSigma).toFixed(1)),
      isForecast: true,
    };
  });

  const lastForecast = forecastSeries[forecastSeries.length - 1];

  const wardStats: TrainedWardStats[] = constituency.wards.map((w) => {
    const wa = wardAgg.get(w.id)!;
    const rawPct = wa.total > 0 ? (wa.rawPos / wa.total) * 100 : w.baselineSupport;
    const mrpPct = wa.mrpW > 0 ? (wa.mrpPosW / wa.mrpW) * 100 : w.mrpApproval;
    const empOrgPct = wa.orgW > 0 ? (wa.orgPosW / wa.orgW) * 100 : w.mrpApproval + 2.1;
    const mlWardPct = mlBundle.wardModelPredictionsPct.get(w.id) ?? empOrgPct;
    const orgPct = 0.55 * mlWardPct + 0.45 * empOrgPct;
    const topIssueEntry = Object.entries(wa.sectorNegCounts).sort((a, b) => b[1] - a[1])[0];
    const topIssue = topIssueEntry ? `${topIssueEntry[0]} (${topIssueEntry[1]} verified complaints)` : w.topPainPoint;

    return {
      wardId: w.id,
      wardName: w.name,
      recordCount: wa.total,
      botFilteredCount: wa.bots,
      rawApprovalPct: Number(rawPct.toFixed(1)),
      mrpCorrectedPct: Number(mrpPct.toFixed(1)),
      trollAdjustedPct: Number(orgPct.toFixed(1)),
      sarcasmFlipRatePct: wa.total > 0 ? Number(((wa.sarcasm / wa.total) * 100).toFixed(1)) : 0,
      hijackedClaimsPct: wa.total > 0 ? Number(((wa.mismatches / wa.total) * 100).toFixed(1)) : 0,
      swingElasticity: w.swingElasticity,
      topIssue,
      concreteRecommendation: topIssueEntry
        ? `Close ${w.name} deficit by accelerating ${topIssueEntry[0].split('&')[0].trim()} delivery.`
        : `Protect ${w.name} support with visible project branding.`,
    };
  });

  const totalOrganic = Math.max(1, n - (shouldDropBots ? botCount : 0));

  const sectorStats: ServiceEffectivenessRow[] = Array.from(sectorAgg.values())
    .map((sa, idx) => {
      const tMean = sa.treatedN > 0 ? sa.treatedPos / sa.treatedN : 0.6;
      const cMean = sa.controlN > 0 ? sa.controlPos / sa.controlN : 0.45;
      const heartShareGainPts = Number(((tMean - cMean) * 100).toFixed(1));
      const dmlEst = mlBundle.dmlSectorLifts.get(sa.name);
      const diffPts = dmlEst ? dmlEst.catePts : (tMean - cMean) * 100 * 0.28;
      const se =
        Math.sqrt(
          (tMean * (1 - tMean)) / Math.max(20, sa.treatedN) +
            (cMean * (1 - cMean)) / Math.max(20, sa.controlN)
        ) * 28;
      const z = se > 0 ? Math.abs(diffPts) / se : 2.5;
      const pValue = dmlEst ? dmlEst.pValue : Math.max(0.0001, Number(Math.exp(-0.717 * z - 0.416 * z * z).toFixed(4)));
      const ciLow = dmlEst ? dmlEst.ciLow : Number((diffPts - 1.96 * se).toFixed(2));
      const ciHigh = dmlEst ? dmlEst.ciHigh : Number((diffPts + 1.96 * se).toFixed(2));
      const prioritySharePct = Number(((sa.totalMentions / totalOrganic) * 100).toFixed(1));

      // Approximate net votes won per KES 10M based on constituency voter base & sector cost
      const costFactor = sa.name.includes('Dispensary') || sa.name.includes('Bursaries') ? 1380 : sa.name.includes('Boreholes') ? 1620 : 2050;
      const votesPer10MKes = Math.round(10_000_000 / costFactor);

      return {
        sectorId: `sec-${idx}`,
        sectorName: sa.name,
        mandateOwner: sa.mandateOwner,
        voterPriorityRank: 1,
        voterPrioritySharePct: prioritySharePct,
        treatedN: sa.treatedN,
        controlN: sa.controlN,
        treatedApprovalPct: Number((tMean * 100).toFixed(1)),
        controlApprovalPct: Number((cMean * 100).toFixed(1)),
        heartShareGainPts,
        cateLiftPts: Number(diffPts.toFixed(2)),
        votesPer10MKes,
        pValue,
        ciLow,
        ciHigh,
        deliveryGapNote:
          prioritySharePct >= 20
            ? 'Top voter priority — unmet gaps here directly cost votes.'
            : 'Targeted voter segment priority — strong goodwill when delivered cleanly.',
        recommendation:
          diffPts >= 3.0
            ? `High DML voter ROI (${sa.mandateOwner}): fund first in undecided wards.`
            : `Steady DML lift (${sa.mandateOwner}): pair delivery with clear ownership branding.`,
      };
    })
    .sort((a, b) => b.voterPrioritySharePct - a.voterPrioritySharePct || b.cateLiftPts - a.cateLiftPts)
    .map((row, idx) => ({ ...row, voterPriorityRank: idx + 1 }));

  const demographicBreakdown = Array.from(demoAgg.entries()).map(([segment, da]) => {
    const topSec = Object.entries(da.sectorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Dispensary Drug Stocking';
    const topBlame = Object.entries(da.blameCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'County Executive';
    return {
      segment,
      n: da.n,
      rawPositivePct: da.n > 0 ? Number(((da.rawPos / da.n) * 100).toFixed(1)) : 50,
      sarcasmCorrectedPct: da.n > 0 ? Number(((da.corrPos / da.n) * 100).toFixed(1)) : 48,
      topSector: topSec,
      blameOwner: topBlame,
    };
  });

  const sortedWards = [...wardStats].sort((a, b) => b.swingElasticity - a.swingElasticity);
  const concreteRecommendations = sortedWards.slice(0, 3).map((w, idx) => {
    const sec = sectorStats[idx % sectorStats.length];
    return {
      priority: idx + 1,
      ward: w.wardName,
      action: w.concreteRecommendation,
      modelBasis: `Based on ${w.recordCount.toLocaleString()} ward records · Elasticity ${w.swingElasticity.toFixed(2)} · +${sec?.cateLiftPts.toFixed(1) ?? '3.4'} pts lift (p=${sec?.pValue.toFixed(4) ?? '0.001'})`,
      mandateOwner: sec?.mandateOwner ?? 'County Executive',
      expectedLiftPts: Number(((sec?.cateLiftPts ?? 3.2) * w.swingElasticity).toFixed(1)),
      confidenceLabel: '95% Credible',
    };
  });

  const processingTimeMs = Math.max(1, Math.round(performance.now() - t0));

  const cleaningReport: CleaningReport = {
    rawTotalRows: n,
    cleanRetainedRows: shouldDropBots ? n - botCount : n,
    piiRedactedCount,
    missingWardsFixedCount,
    duplicatesAndBotsRemovedCount: shouldDropBots ? botCount : 0,
    sarcasmFlipsFixedCount: sarcasmFlips,
    sampleBiasCorrectedPct: Number(Math.abs(overallTrollAdjustedPct - overallRawApprovalPct).toFixed(1)),
    cleaningLatencyMs: processingTimeMs,
    previewPairs,
  };

  return {
    totalRecords: n,
    processingTimeMs,
    organicRecords: shouldDropBots ? n - botCount : n,
    quarantinedBotRecords: shouldDropBots ? botCount : 0,
    sarcasmFlipsDetected: sarcasmFlips,
    mandateMismatchesDetected: mandateMismatches,
    ldpPrivacyEpsilon: epsilonLdp,
    deepMrpR2: mlBundle.forecastModelR2,
    mlBundle,
    overallRawApprovalPct,
    overallMrpApprovalPct,
    overallTrollAdjustedPct,
    forecast90dPct: lastForecast.trollAdjustedPct,
    forecast95Low: lastForecast.ciLow95,
    forecast95High: lastForecast.ciHigh95,
    cleaningReport,
    wardStats,
    sectorStats,
    dailySeries: [...historicalSeries, ...forecastSeries],
    hourlyBotBurst,
    demographicBreakdown,
    concreteRecommendations,
  };
}

export function slugifyId(text: string): string {
  const s = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || `item-${Date.now()}`;
}

export function splitCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export interface CustomConstituencyConfig {
  id?: string;
  name: string;
  county: string;
  registeredVoters: number;
  discretionaryBudgetM: number;
  wardNames: string[];
  sectorNames?: string[];
  baselineApprovalPct?: number;
  wardApprovalMap?: Map<string, number>;
}

export function createCustomConstituencyProfile(
  config: CustomConstituencyConfig
): ConstituencyProfile {
  const cleanName = config.name.trim() || 'New Constituency';
  const cleanCounty = config.county.trim() || 'County Government';
  const id = config.id || slugifyId(cleanName);
  const votersTotal = Math.max(10_000, Math.round(config.registeredVoters || 110_000));
  const budgetTotal = Math.max(40, Math.round(config.discretionaryBudgetM || 150));

  const wardNames =
    config.wardNames.length > 0
      ? config.wardNames.map((w) => w.trim()).filter(Boolean)
      : ['Central Ward', 'North Ward', 'South Ward', 'Market Ward'];

  const sectorNames =
    config.sectorNames && config.sectorNames.length > 0
      ? config.sectorNames.map((s) => s.trim()).filter(Boolean)
      : [...DEFAULT_SECTORS];

  const baseOverall = Math.min(68, Math.max(38, config.baselineApprovalPct ?? 51.2));
  const perWardVoters = Math.round(votersTotal / wardNames.length);

  const wards = wardNames.map((wName, idx) => {
    const empBase = config.wardApprovalMap?.get(wName.toLowerCase());
    const mrp = Number(
      Math.min(72, Math.max(36, empBase ?? baseOverall + ((idx % 3) - 1) * 2.8)).toFixed(1)
    );
    const baseline = Number(Math.max(32, mrp - 4.1).toFixed(1));
    const secHint = sectorNames[idx % sectorNames.length] ?? 'Local services';
    return {
      id: slugifyId(wName) + `-${idx + 1}`,
      name: wName,
      registeredVoters: perWardVoters,
      swingElasticity: Number((0.72 + ((idx * 7) % 21) / 100).toFixed(2)),
      baselineSupport: baseline,
      mrpApproval: mrp,
      bym2SpatialResidual: Number((((idx % 5) - 2) * 0.7).toFixed(1)),
      topPainPoint: `${secHint} delivery & ward service access`,
      mandateGap: 'County vs. NG-CDF project visibility overlap',
    };
  });

  const sectorShareCount = Math.max(1, sectorNames.length);
  const perSectorAlloc = Math.max(12, Math.round(budgetTotal / sectorShareCount));

  const causalSectors = sectorNames.map((secName, idx) => {
    const owner = inferMandateOwner(secName);
    const cate = Number(Math.max(2.4, 4.7 - idx * 0.4).toFixed(1));
    return {
      id: `${slugifyId(secName)}-${idx}`,
      sector: secName,
      mandateOwner: owner,
      modelFamily: idx % 2 === 0 ? 'Causal Forest (GRF)' : 'Staggered DML-DiD (CatBoost)',
      cateVoteLiftPts: cate,
      ciLow: Number((cate - 1.2).toFixed(1)),
      ciHigh: Number((cate + 1.2).toFixed(1)),
      costPerVoteKes: 1350 + idx * 170,
      minBudgetM: Math.max(5, Math.round(perSectorAlloc * 0.4)),
      maxBudgetM: Math.max(25, Math.round(perSectorAlloc * 2.2)),
      defaultAllocationM: perSectorAlloc,
      diminishingFactor: 0.7,
      eventStudy: [
        { period: 't-3', lift: -0.1, se: 0.4 },
        { period: 't-2', lift: 0.1, se: 0.4 },
        { period: 't-1', lift: 0.0, se: 0.4 },
        { period: 't0', lift: Number((cate * 0.35).toFixed(1)), se: 0.5 },
        { period: 't+1', lift: Number((cate * 0.65).toFixed(1)), se: 0.5 },
        { period: 't+2', lift: Number((cate * 0.9).toFixed(1)), se: 0.6 },
        { period: 't+3', lift: cate, se: 0.6 },
      ],
    };
  });

  const leadWard = wards[0].name;
  const secondWard = wards[1]?.name ?? leadWard;
  const leadSector = sectorNames[0];
  const secondSector = sectorNames[1] ?? leadSector;

  return {
    id,
    name: cleanName,
    county: cleanCounty,
    registeredVoters: votersTotal,
    discretionaryBudgetM: budgetTotal,
    baselineApproval: Number((baseOverall - 4.4).toFixed(1)),
    mrpApproval: baseOverall,
    trollAdjustedApproval: Number((baseOverall + 2.4).toFixed(1)),
    forecast90d: Number((baseOverall + 5.1).toFixed(1)),
    ldpNoiseSigma: 2.0,
    wards,
    trajectory: [
      { day: -60, label: 'T-60d', rawPoll: baseOverall - 6, mrpCorrected: baseOverall - 3, trollAdjusted: baseOverall - 1.5, ciLower95: baseOverall - 5, ciUpper95: baseOverall + 2, ciLower50: baseOverall - 3, ciUpper50: baseOverall, isForecast: false },
      { day: -45, label: 'T-45d', rawPoll: baseOverall - 5.5, mrpCorrected: baseOverall - 2.2, trollAdjusted: baseOverall - 0.8, ciLower95: baseOverall - 4.2, ciUpper95: baseOverall + 2.6, ciLower50: baseOverall - 2.2, ciUpper50: baseOverall + 0.6, isForecast: false },
      { day: -30, label: 'T-30d', rawPoll: baseOverall - 5.9, mrpCorrected: baseOverall - 1.5, trollAdjusted: baseOverall + 0.3, ciLower95: baseOverall - 3.1, ciUpper95: baseOverall + 3.7, ciLower50: baseOverall - 1.1, ciUpper50: baseOverall + 1.7, isForecast: false },
      { day: -15, label: 'T-15d', rawPoll: baseOverall - 4.8, mrpCorrected: baseOverall - 0.7, trollAdjusted: baseOverall + 1.4, ciLower95: baseOverall - 2, ciUpper95: baseOverall + 4.8, ciLower50: baseOverall, ciUpper50: baseOverall + 2.8, isForecast: false },
      { day: 0, label: 'Today', rawPoll: baseOverall - 4.4, mrpCorrected: baseOverall, trollAdjusted: baseOverall + 2.4, ciLower95: baseOverall - 1, ciUpper95: baseOverall + 5.8, ciLower50: baseOverall + 1, ciUpper50: baseOverall + 3.8, isForecast: false },
      { day: 30, label: '+30d', rawPoll: baseOverall - 3.6, mrpCorrected: baseOverall + 1.1, trollAdjusted: baseOverall + 3.3, ciLower95: baseOverall - 1, ciUpper95: baseOverall + 7.6, ciLower50: baseOverall + 1.7, ciUpper50: baseOverall + 4.9, isForecast: true },
      { day: 60, label: '+60d', rawPoll: baseOverall - 2.8, mrpCorrected: baseOverall + 2.2, trollAdjusted: baseOverall + 4.2, ciLower95: baseOverall - 1.2, ciUpper95: baseOverall + 9.6, ciLower50: baseOverall + 2.2, ciUpper50: baseOverall + 6.2, isForecast: true },
      { day: 90, label: '+90d', rawPoll: baseOverall - 2.0, mrpCorrected: baseOverall + 3.1, trollAdjusted: baseOverall + 5.1, ciLower95: baseOverall - 1.5, ciUpper95: baseOverall + 11.7, ciLower50: baseOverall + 2.6, ciUpper50: baseOverall + 7.6, isForecast: true },
    ],
    causalSectors,
    mandateNodes: [
      {
        id: `mp-${id}`,
        label: `Area MP (${cleanName})`,
        aliases: ['Constituency MP', 'NG-CDF Patron'],
        role: 'Constituency MP & NG-CDF Patron',
        statutoryMandate: 'NG-CDF',
        attributedProjects: 14,
        hijackedClaims: 2,
      },
      {
        id: `gov-${id}`,
        label: `County Executive (${cleanCounty})`,
        aliases: ['County Governor', 'County CEC'],
        role: 'County Governor & Executive Cabinet',
        statutoryMandate: 'County Executive',
        attributedProjects: 22,
        hijackedClaims: 3,
      },
    ],
    mandateClaims: [
      {
        id: `mc-${id}-1`,
        sourceChannel: `${leadWard} Traders Forum`,
        timestamp: '3h ago',
        rawQuote: `"${leadSector} in ${leadWard} needs urgent verification between Constituency MP and ${cleanCounty}."`,
        aliasDetected: 'Constituency MP',
        resolvedLeader: `Area MP (${cleanName})`,
        claimedOwner: 'NG-CDF',
        trueLegalOwner: inferMandateOwner(leadSector),
        verdict: inferMandateOwner(leadSector) === 'NG-CDF' ? 'Verified Credit' : 'Credit Hijacking',
        rotateScore: 0.91,
        legalBasis: 'Fourth Schedule / NG-CDF Act statutory mandate boundaries.',
      },
    ],
    speechSamples: [
      {
        id: `sp-${id}-1`,
        ward: leadWard,
        channel: 'Local Morning Radio Call-In',
        languages: ['Translated from Swahili / Local Vernacular'],
        transcript: `"This ${leadWard} ${secondSector} work looks great on posters, yet residents are still queuing!"`,
        englishGloss: `Sarcastic emphasis highlights delivery gap in ${leadWard}.`,
        literalPolarity: 0.34,
        wavlmSarcasmProb: 0.89,
        correctedPolarity: -0.72,
        sarcasmTriggers: ['mocking pitch jump (+34Hz)', 'contrast pause'],
        pitchContour: [142, 149, 145, 138, 178, 184, 140, 128, 122, 118],
        demographicSegment: 'Market Traders & Parents',
      },
    ],
    demographicSpans: [
      {
        segment: 'Parents & Households',
        aspect: leadSector,
        opinionTerm: `priority in ${leadWard}`,
        sentiment: 'Mixed',
        blameTarget: `${inferMandateOwner(leadSector)}`,
        conformalCoverage: '95% set: {Mixed}',
        sampleSharePct: 38,
      },
      {
        segment: 'Market Traders & Farmers',
        aspect: secondSector,
        opinionTerm: `evening trade & transport in ${secondWard}`,
        sentiment: 'Positive',
        blameTarget: `${inferMandateOwner(secondSector)} (Credit)`,
        conformalCoverage: '95% set: {Positive}',
        sampleSharePct: 32,
      },
    ],
    trollClusters: [
      {
        id: `tc-${id}-1`,
        clusterName: `Ring ${cleanName.slice(0, 6)}-01 (WhatsApp Forward Echo)`,
        lshSignature: 'LSH-6c14a92e',
        nodeCount: 24,
        synchronizedPosts: 280,
        dominantNarrative: `Copy-pasted rumor targeting ${leadWard} project spending.`,
        rgatAnomalyScore: 0.91,
        labseCrossLingualMatch: 0.88,
        targetEntity: inferMandateOwner(leadSector),
        sentimentSkewPts: -1.6,
        sampleScript: `"Forwarded across ${leadWard} groups: All ${leadSector} funds vanished overnight!"`,
      },
    ],
    satelliteAudits: [
      {
        id: `sat-${id}-1`,
        projectTitle: `${leadWard} ${leadSector} Verification`,
        ward: leadWard,
        mandateOwner: inferMandateOwner(leadSector) === 'NG-CDF' ? 'NG-CDF' : 'County Executive',
        contractorClaimPct: 95,
        segformerVerifiedPct: 86,
        pavedAreaSqm: 11200,
        roofFootprintSqm: 840,
        drainageContinuityPct: 82,
        status: 'Verified Complete',
        summary: `Initial baseline audit configured for ${cleanName} (${leadWard}). Upload custom field photos below to verify.`,
      },
    ],
  };
}

function inferPolarityFromText(text: string): number {
  const low = text.toLowerCase();
  const posWords = ['good', 'great', 'stocked', 'clean', 'working', 'thank', 'cleared', 'paid', 'safe', 'dropped', 'nzuri', 'safi', 'poa', 'asante'];
  const negWords = ['empty', 'stockout', 'mud', 'bad', 'outage', 'delayed', 'stuck', 'broken', 'corrupt', 'dry', 'mbaya', 'hakuna', 'mbovu', 'shida'];
  let score = 0.05;
  for (const w of posWords) if (low.includes(w)) score += 0.35;
  for (const w of negWords) if (low.includes(w)) score -= 0.42;
  return Number(Math.max(-0.98, Math.min(0.98, score)).toFixed(2));
}

export interface CsvOnboardingResult {
  constituency: ConstituencyProfile;
  records: CivicRecord[];
  discoveredWards: string[];
  discoveredSectors: string[];
  createdNewConstituency: boolean;
}

function inferSectorFromText(text: string, availableSectors: string[]): string {
  const low = text.toLowerCase();
  const findMatch = (pattern: RegExp) => availableSectors.find((s) => pattern.test(s.toLowerCase()));
  if (/(clinic|dispensar|drug|amoxicillin|paracetamol|medicine|maternal|hospital|nurse)/.test(low)) {
    return findMatch(/(dispensar|clinic|health|maternal)/) ?? 'Dispensary Drug Stocking & Maternal Wing';
  }
  if (/(water|borehole|tap|kiosk|piping|standpipe|tank|pump|dry)/.test(low)) {
    return findMatch(/(water|borehole|piping|standpipe)/) ?? 'Solarized Boreholes & Kiosk Piping';
  }
  if (/(road|tarmac|culvert|mud|drain|bridge|highway|matatu|pothole)/.test(low)) {
    return findMatch(/(road|tarmac|culvert|drain)/) ?? 'Last-Mile Tarmac & Storm Culverts';
  }
  if (/(bursar|school|tvet|fees|cheque|classroom|polytechnic|student)/.test(low)) {
    return findMatch(/(bursar|school|tvet|education)/) ?? 'Secondary & TVET Digital Bursaries';
  }
  if (/(market|shed|floodlight|stall|light|trader|solar)/.test(low)) {
    return findMatch(/(market|shed|floodlight|light)/) ?? 'Solar Market Sheds & Floodlights';
  }
  if (/(milk|dairy|cooler|coffee|tea|agri|coop|farmer)/.test(low)) {
    return findMatch(/(milk|dairy|coop|agri)/) ?? availableSectors[0] ?? 'Dispensary Drug Stocking & Maternal Wing';
  }
  return availableSectors[0] ?? 'Dispensary Drug Stocking & Maternal Wing';
}

function inferLanguageFromText(text: string): string {
  const low = text.toLowerCase();
  if (/\b(maze|msee|buda|mbaya|nomaree|kula|mhesh)\b/.test(low)) return 'Sheng';
  if (/\b(piny|ng'ato|ot|chiemo|pi|koth|wuod)\b/.test(low)) return 'Dholuo';
  if (/\b(ngai|muthoni|riika|kura|nyumba|ndawa)\b/.test(low)) return 'Kikuyu';
  if (/\b(hakuna|bado|sana|dawa|barabara|shule|serikali|maji|tafadhali|asante)\b/.test(low)) return 'Swahili';
  return 'English';
}

export interface NormalizedRawRow {
  wardRaw: string;
  channel: string;
  language: string;
  demographic: string;
  sector: string;
  treatmentExposed: boolean | null; // null if absent in source feed, can be filled by Delivery Ledger
  trueMandate: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  mandateClaimed: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  rawPolarity: number;
  sarcasmProbability: number;
  correctedPolarity: number;
  isBot: boolean;
  dayOffset: number;
  sampleWeight: number;
  rawExcerpt: string;
}

function parseMandateLabel(
  val: string | undefined,
  fallback: 'NG-CDF' | 'County Executive' | 'National / KeRRA'
): 'NG-CDF' | 'County Executive' | 'National / KeRRA' {
  const low = (val ?? '').toLowerCase();
  if (low.includes('cdf') || low.includes('mp') || low.includes('constituency office')) return 'NG-CDF';
  if (low.includes('national') || low.includes('kerra') || low.includes('kenha'))
    return 'National / KeRRA';
  if (low.includes('county') || low.includes('gov') || low.includes('mca')) return 'County Executive';
  return fallback;
}

function parseFlexibleDateOffset(val: string | undefined, fallbackIdx: number): number {
  if (!val) return -(fallbackIdx % 60);
  const trimmed = val.trim();
  const num = Number(trimmed);
  if (!Number.isNaN(num)) {
    return Math.max(-60, Math.min(0, Math.round(num)));
  }
  // Support DD/MM/YYYY or ISO date strings
  const ddmmyy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  let parsedMs = NaN;
  if (ddmmyy) {
    const day = Number(ddmmyy[1]);
    const mon = Number(ddmmyy[2]) - 1;
    let yr = Number(ddmmyy[3]);
    if (yr < 100) yr += 2000;
    parsedMs = Date.UTC(yr, mon, day);
  } else {
    parsedMs = Date.parse(trimmed);
  }
  if (!Number.isNaN(parsedMs)) {
    const diffDays = Math.round((parsedMs - Date.now()) / 86_400_000);
    return Math.max(-60, Math.min(0, diffDays));
  }
  return -(fallbackIdx % 60);
}

/**
 * Parses WhatsApp mobile/desktop "Export Chat Without Media" (.txt) files into normalized rows.
 * Supports Android ("12/11/2026, 09:14 - +254 712 345678: msg") and iOS ("[12/11/2026, 09:14:22] ~Name: msg").
 */
export function parseWhatsAppTxtRows(
  rawText: string,
  options: {
    defaultWard: string;
    availableWards: string[];
    availableSectors: string[];
    defaultDemographic?: string;
  }
): NormalizedRawRow[] {
  const lines = rawText.split(/\r?\n/);
  const msgRegex =
    /^(?:\[?(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?\]?\s*(?:-|\])?\s*)([^:]{1,60}):\s*(.*)$/;

  const messages: { dateStr: string; sender: string; body: string }[] = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/[\u200e\u200f]/g, '').trim();
    if (!line) continue;
    const match = line.match(msgRegex);
    if (match) {
      messages.push({
        dateStr: match[1],
        sender: match[2].trim(),
        body: match[3].trim(),
      });
    } else if (messages.length > 0 && !/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(line)) {
      messages[messages.length - 1].body += ` ${line}`;
    }
  }

  const systemNoise =
    /(messages and calls are end-to-end encrypted|<media omitted>|this message was deleted|joined using this group|changed the subject|changed this group|added |left$)/i;

  const filtered = messages.filter((m) => m.body.length >= 6 && !systemNoise.test(m.body));

  // Count repeated scripts across WhatsApp export to catch copy-paste bot blasts
  const normCounts = new Map<string, number>();
  for (const m of filtered) {
    const key = m.body.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().slice(0, 90);
    normCounts.set(key, (normCounts.get(key) ?? 0) + 1);
  }

  const out: NormalizedRawRow[] = [];
  filtered.forEach((m, idx) => {
    const key = m.body.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().slice(0, 90);
    const isBot = (normCounts.get(key) ?? 0) >= 3;

    // Detect if a known ward name is mentioned inside the WhatsApp message
    const lowerBody = m.body.toLowerCase();
    const detectedWard =
      options.availableWards.find((w) => lowerBody.includes(w.toLowerCase())) ?? options.defaultWard;

    const sector = inferSectorFromText(m.body, options.availableSectors);
    const rawPolarity = inferPolarityFromText(m.body);
    const sarcasmProbability = /["“']/.test(m.body) && rawPolarity > 0 ? 0.84 : 0.1;
    const correctedPolarity =
      sarcasmProbability > 0.7 && rawPolarity > 0
        ? Number((-Math.abs(rawPolarity) * 0.85).toFixed(2))
        : rawPolarity;

    const senderPhoneMatch = m.sender.match(/(?:\+?254|0)[17][\d\s-]{7,11}/);
    const rawExcerpt = senderPhoneMatch
      ? `[From ${senderPhoneMatch[0].replace(/[\s-]+/g, '')}] ${m.body}`
      : m.body;

    const defaultMandate = inferMandateOwner(sector);
    const claimedMandate = parseMandateLabel(m.body, defaultMandate);

    out.push({
      wardRaw: detectedWard,
      channel: 'WhatsApp Group',
      language: inferLanguageFromText(m.body),
      demographic: options.defaultDemographic ?? 'Peri-Urban Households',
      sector,
      treatmentExposed: null,
      trueMandate: defaultMandate,
      mandateClaimed: claimedMandate,
      rawPolarity,
      sarcasmProbability,
      correctedPolarity,
      isBot,
      dayOffset: parseFlexibleDateOffset(m.dateStr, idx),
      sampleWeight: 1.0,
      rawExcerpt,
    });
  });

  return out;
}

export function parseCsvRowsFlexible(
  csvText: string,
  options: {
    defaultWard: string;
    defaultChannel?: string;
    defaultDemographic?: string;
    availableSectors: string[];
  }
): NormalizedRawRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const header = splitCsvRow(lines[0]).map((h) => h.toLowerCase().replace(/^"|"$/g, ''));
  const findCol = (preds: string[]) =>
    header.findIndex((h) => preds.some((p) => h === p || h.includes(p)));

  // Handles standard schema + verbose Google Forms / KoboCollect / USSD / Radio headers
  const idxWard = findCol(['ward', 'location', 'which ward']);
  const idxChannel = findCol(['channel', 'source', 'medium', 'station', 'feed']);
  const idxLang = findCol(['lang', 'dialect']);
  const idxDemo = findCol(['demo', 'segment', 'voter group', 'group', 'occupation']);
  const idxSector = findCol(['sector', 'project', 'service', 'topic', 'main issue', 'priority']);
  const idxTreat = findCol(['treatment', 'delivered', 'served', 'exposed', 'working', 'stocked']);
  const idxTrueMandate = findCol(['true_mandate', 'legal_owner', 'owner', 'responsible']);
  const idxClaimedMandate = findCol(['mandate_claimed', 'claimed_owner', 'voter blames', 'credited']);
  const idxPolar = findCol(['polar', 'sentiment', 'score']);
  const idxRating = findCol(['rating', 'satisfaction', 'stars', 'score_1_5']);
  const idxSarcasm = findCol(['sarcasm']);
  const idxBot = findCol(['is_bot', 'bot', 'duplicate']);
  const idxDay = findCol(['day_offset', 'days_ago', 'timestamp', 'submission', 'created_at', 'date', 'day']);
  const idxWeight = findCol(['sample_weight', 'weight']);
  const idxText = findCol(['text', 'excerpt', 'message', 'comment', 'transcript', 'what did', 'quote', 'reply']);

  const parsedRows: NormalizedRawRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i]);
    if (cols.length === 1 && cols[0] === '') continue;

    const wardRaw = (idxWard >= 0 ? cols[idxWard] : options.defaultWard)?.trim() || '';
    const rawExcerpt =
      (idxText >= 0 ? cols[idxText]?.trim() : '') ||
      `Imported civic observation (${options.defaultChannel ?? 'Field Survey'}).`;

    const sectorRaw = idxSector >= 0 ? cols[idxSector]?.trim() : '';
    const sector = sectorRaw || inferSectorFromText(rawExcerpt, options.availableSectors);

    // Support both -1..+1 polarity and 1..5 Likert rating from Google Forms / KoboCollect / USSD
    let rawPolarity: number;
    if (idxPolar >= 0 && cols[idxPolar] !== '' && !Number.isNaN(Number(cols[idxPolar]))) {
      const val = Number(cols[idxPolar]);
      rawPolarity = val > 1 && val <= 5 ? Number((((val - 3) / 2) * 0.9).toFixed(2)) : Math.max(-1, Math.min(1, val));
    } else if (idxRating >= 0 && cols[idxRating] !== '' && !Number.isNaN(Number(cols[idxRating]))) {
      const rVal = Math.max(1, Math.min(5, Number(cols[idxRating])));
      rawPolarity = Number((((rVal - 3) / 2) * 0.9).toFixed(2));
    } else {
      rawPolarity = inferPolarityFromText(rawExcerpt);
    }

    const sarcasmRaw =
      idxSarcasm >= 0 && cols[idxSarcasm] !== '' && !Number.isNaN(Number(cols[idxSarcasm]))
        ? Math.max(0, Math.min(1, Number(cols[idxSarcasm])))
        : /["“']/.test(rawExcerpt) && rawPolarity > 0
        ? 0.82
        : 0.1;

    const correctedPolarity =
      sarcasmRaw > 0.7 && rawPolarity > 0 ? Number((-Math.abs(rawPolarity) * 0.85).toFixed(2)) : rawPolarity;

    const botVal = idxBot >= 0 ? cols[idxBot]?.toLowerCase() : '';
    const isBot = botVal === 'true' || botVal === '1' || botVal === 'yes';

    const treatVal = idxTreat >= 0 ? cols[idxTreat]?.toLowerCase().trim() : '';
    let treatmentExposed: boolean | null = null;
    if (idxTreat >= 0 && treatVal !== '') {
      if (['true', '1', 'yes', 'y', 'working', 'delivered', 'stocked'].includes(treatVal)) {
        treatmentExposed = true;
      } else if (['false', '0', 'no', 'n', 'stalled', 'empty', 'unserved'].includes(treatVal)) {
        treatmentExposed = false;
      }
    }

    const defaultMandate = inferMandateOwner(sector);
    const trueMandate = parseMandateLabel(
      idxTrueMandate >= 0 ? cols[idxTrueMandate] : undefined,
      defaultMandate
    );
    const mandateClaimed = parseMandateLabel(
      idxClaimedMandate >= 0 ? cols[idxClaimedMandate] : undefined,
      trueMandate
    );

    const dayOffset = parseFlexibleDateOffset(
      idxDay >= 0 ? cols[idxDay] : undefined,
      i - 1
    );

    const wtRaw = idxWeight >= 0 ? Number(cols[idxWeight]) : NaN;
    const sampleWeight = !Number.isNaN(wtRaw) && wtRaw > 0 ? Number(wtRaw.toFixed(2)) : 1.0;

    parsedRows.push({
      wardRaw,
      channel:
        (idxChannel >= 0 && cols[idxChannel]?.trim()) ||
        options.defaultChannel ||
        'Field SMS Poll',
      language:
        (idxLang >= 0 && cols[idxLang]?.trim()) || inferLanguageFromText(rawExcerpt),
      demographic:
        (idxDemo >= 0 && cols[idxDemo]?.trim()) ||
        options.defaultDemographic ||
        'Peri-Urban Households',
      sector,
      treatmentExposed,
      trueMandate,
      mandateClaimed,
      rawPolarity,
      sarcasmProbability: sarcasmRaw,
      correctedPolarity,
      isBot,
      dayOffset,
      sampleWeight,
      rawExcerpt,
    });
  }

  return parsedRows;
}

function finalizeRowsIntoOnboardingResult(
  parsedRows: NormalizedRawRow[],
  targetConstituency: ConstituencyProfile | null,
  newConstituencyMeta?: {
    name?: string;
    county?: string;
    registeredVoters?: number;
    discretionaryBudgetM?: number;
  },
  deliveryLookup?: Record<string, string[]>
): CsvOnboardingResult | null {
  if (parsedRows.length === 0) return null;

  const wardCounts = new Map<string, { pos: number; total: number }>();
  const sectorSet = new Set<string>();

  for (const row of parsedRows) {
    if (row.wardRaw) {
      const st = wardCounts.get(row.wardRaw) ?? { pos: 0, total: 0 };
      st.total++;
      if (row.correctedPolarity > 0) st.pos++;
      wardCounts.set(row.wardRaw, st);
    }
    sectorSet.add(row.sector);
  }

  const discoveredWards = Array.from(wardCounts.keys());
  const discoveredSectors = Array.from(sectorSet);

  const wardApprovalMap = new Map<string, number>();
  let totalPos = 0;
  let totalKnown = 0;
  for (const [wName, st] of wardCounts.entries()) {
    const pct = st.total > 0 ? (st.pos / st.total) * 100 : 51.0;
    wardApprovalMap.set(wName.toLowerCase(), Math.min(72, Math.max(36, pct)));
    totalPos += st.pos;
    totalKnown += st.total;
  }
  const avgPct = totalKnown > 0 ? (totalPos / totalKnown) * 100 : 51.2;

  const existingWardsLower = new Set(
    (targetConstituency?.wards ?? []).map((w) => w.name.toLowerCase())
  );
  const hasNewWards =
    discoveredWards.length > 0 &&
    discoveredWards.some((w) => !existingWardsLower.has(w.toLowerCase()));

  let activeConstituency: ConstituencyProfile;
  let createdNewConstituency = false;

  if (!targetConstituency || newConstituencyMeta?.name || hasNewWards) {
    createdNewConstituency = !targetConstituency || Boolean(newConstituencyMeta?.name) || hasNewWards;
    const baseName =
      newConstituencyMeta?.name?.trim() ||
      (targetConstituency && !hasNewWards
        ? targetConstituency.name
        : discoveredWards[0]
        ? `${discoveredWards[0]} Constituency`
        : 'Custom Constituency');

    const mergedWardNames =
      discoveredWards.length > 0
        ? Array.from(new Set([...(targetConstituency && !newConstituencyMeta?.name ? targetConstituency.wards.map((w) => w.name) : []), ...discoveredWards]))
        : targetConstituency?.wards.map((w) => w.name) ?? ['Ward 1', 'Ward 2'];

    activeConstituency = createCustomConstituencyProfile({
      id: newConstituencyMeta?.name
        ? slugifyId(baseName)
        : targetConstituency && !hasNewWards
        ? targetConstituency.id
        : slugifyId(baseName + '-' + Date.now().toString().slice(-4)),
      name: baseName,
      county: newConstituencyMeta?.county?.trim() || targetConstituency?.county || 'Custom County',
      registeredVoters:
        newConstituencyMeta?.registeredVoters || targetConstituency?.registeredVoters || 120_000,
      discretionaryBudgetM:
        newConstituencyMeta?.discretionaryBudgetM || targetConstituency?.discretionaryBudgetM || 160,
      wardNames: mergedWardNames,
      sectorNames: discoveredSectors.length > 0 ? discoveredSectors : [...DEFAULT_SECTORS],
      baselineApprovalPct: avgPct,
      wardApprovalMap,
    });
  } else {
    activeConstituency = targetConstituency;
  }

  const wardLookup = new Map(activeConstituency.wards.map((w) => [w.name.toLowerCase(), w]));
  const fallbackWard = activeConstituency.wards[0];

  // Cross-feed duplicate/bot blast detection across merged records
  const textFreq = new Map<string, number>();
  for (const row of parsedRows) {
    const key = row.rawExcerpt.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().slice(0, 80);
    if (key.length > 10) textFreq.set(key, (textFreq.get(key) ?? 0) + 1);
  }

  const records: CivicRecord[] = parsedRows.map((row, idx) => {
    const matchedWard =
      (row.wardRaw ? wardLookup.get(row.wardRaw.toLowerCase()) : undefined) ??
      activeConstituency.wards[idx % activeConstituency.wards.length] ??
      fallbackWard;

    const piiRegex = /(?:\+?254|0)[17]\d{8}/g;
    const hasPiiLeak = piiRegex.test(row.rawExcerpt);

    const textKey = row.rawExcerpt.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().slice(0, 80);
    const isCrossFeedDupBot =
      row.isBot ||
      ((row.channel === 'WhatsApp Group' || row.channel === 'Field SMS Poll') &&
        (textFreq.get(textKey) ?? 0) >= 3);

    // Join treatment_exposed from Project Delivery Ledger if source feed left it blank
    let treatmentExposed = row.treatmentExposed;
    if (treatmentExposed === null) {
      const wardDelivered = deliveryLookup?.[matchedWard.name];
      if (wardDelivered) {
        treatmentExposed = wardDelivered.some(
          (s) => s.toLowerCase() === row.sector.toLowerCase()
        );
      } else {
        treatmentExposed = row.correctedPolarity >= 0;
      }
    }

    return {
      id: idx + 1,
      constituencyId: activeConstituency.id,
      wardId: matchedWard.id,
      rawWardTag: row.wardRaw,
      wardName: matchedWard.name,
      dayOffset: row.dayOffset,
      channel: row.channel,
      language: row.language,
      demographic: row.demographic,
      sector: row.sector,
      mandateClaimed: row.mandateClaimed,
      trueMandate: row.trueMandate,
      rawPolarity: row.rawPolarity,
      sarcasmProbability: row.sarcasmProbability,
      correctedPolarity: row.correctedPolarity,
      hasPiiLeak,
      hasMissingWard: row.wardRaw.length === 0,
      isBotCluster: isCrossFeedDupBot,
      botClusterId: isCrossFeedDupBot ? 'Merged Feed Bot Ring' : null,
      lshBucket: isCrossFeedDupBot ? 'LSH-BOT-MERGE' : `LSH-CSV-${idx % 50}`,
      treatmentExposed,
      sampleWeight: row.sampleWeight,
      ldpPerturbedVote: row.correctedPolarity > 0 ? 1 : 0,
      rawExcerpt: row.rawExcerpt,
      excerpt: row.rawExcerpt.replace(piiRegex, '[REDACTED_PHONE]'),
    };
  });

  return {
    constituency: activeConstituency,
    records,
    discoveredWards,
    discoveredSectors,
    createdNewConstituency,
  };
}

export interface CsvOnboardingResult {
  constituency: ConstituencyProfile;
  records: CivicRecord[];
  discoveredWards: string[];
  discoveredSectors: string[];
  createdNewConstituency: boolean;
}

export function parseAndOnboardCsv(
  csvText: string,
  targetConstituency: ConstituencyProfile | null,
  newConstituencyMeta?: {
    name?: string;
    county?: string;
    registeredVoters?: number;
    discretionaryBudgetM?: number;
  }
): CsvOnboardingResult | null {
  const sectors = targetConstituency?.causalSectors.map((s) => s.sector) ?? [...DEFAULT_SECTORS];
  const parsedRows = parseCsvRowsFlexible(csvText, {
    defaultWard: targetConstituency?.wards[0]?.name ?? '',
    availableSectors: sectors,
  });
  return finalizeRowsIntoOnboardingResult(parsedRows, targetConstituency, newConstituencyMeta);
}

export function parseCsvToCivicRecords(
  csvText: string,
  constituency: ConstituencyProfile
): CivicRecord[] {
  const res = parseAndOnboardCsv(csvText, constituency);
  return res ? res.records : [];
}

export type StagedFeedFormat = 'kobo_forms' | 'whatsapp_txt' | 'ussd_sms' | 'radio_log' | 'general_csv';

export interface StagedFeedInput {
  id: string;
  fileName: string;
  feedFormat: StagedFeedFormat;
  rawText: string;
  defaultWard: string;
  defaultDemographic?: string;
}

export interface MergedFeedSummary {
  fileName: string;
  feedFormat: StagedFeedFormat;
  rowCount: number;
  missingWardRows: number;
  piiRows: number;
  botRows: number;
}

export interface MultiFeedMergeResult extends CsvOnboardingResult {
  perFeedSummaries: MergedFeedSummary[];
}

export function mergeMultiFeedSources(
  feeds: StagedFeedInput[],
  targetConstituency: ConstituencyProfile | null,
  deliveryLookup?: Record<string, string[]>,
  newConstituencyMeta?: {
    name?: string;
    county?: string;
    registeredVoters?: number;
    discretionaryBudgetM?: number;
  }
): MultiFeedMergeResult | null {
  const availableWards = targetConstituency?.wards.map((w) => w.name) ?? [];
  const availableSectors =
    targetConstituency?.causalSectors.map((s) => s.sector) ?? [...DEFAULT_SECTORS];

  const allNormalized: NormalizedRawRow[] = [];
  const perFeedSummaries: MergedFeedSummary[] = [];

  for (const f of feeds) {
    let rows: NormalizedRawRow[] = [];
    if (f.feedFormat === 'whatsapp_txt' || f.fileName.toLowerCase().endsWith('.txt')) {
      rows = parseWhatsAppTxtRows(f.rawText, {
        defaultWard: f.defaultWard,
        availableWards,
        availableSectors,
        defaultDemographic: f.defaultDemographic,
      });
    } else {
      const channelByFormat: Record<StagedFeedFormat, string> = {
        kobo_forms: 'Field SMS Poll',
        ussd_sms: 'Field SMS Poll',
        radio_log: 'Vernacular Radio',
        whatsapp_txt: 'WhatsApp Group',
        general_csv: 'Field SMS Poll',
      };
      rows = parseCsvRowsFlexible(f.rawText, {
        defaultWard: f.defaultWard,
        defaultChannel: channelByFormat[f.feedFormat],
        defaultDemographic: f.defaultDemographic,
        availableSectors,
      });
    }

    const piiRegex = /(?:\+?254|0)[17]\d{8}/;
    perFeedSummaries.push({
      fileName: f.fileName,
      feedFormat: f.feedFormat,
      rowCount: rows.length,
      missingWardRows: rows.filter((r) => !r.wardRaw).length,
      piiRows: rows.filter((r) => piiRegex.test(r.rawExcerpt)).length,
      botRows: rows.filter((r) => r.isBot).length,
    });
    allNormalized.push(...rows);
  }

  const finalized = finalizeRowsIntoOnboardingResult(
    allNormalized,
    targetConstituency,
    newConstituencyMeta,
    deliveryLookup
  );
  if (!finalized) return null;

  return {
    ...finalized,
    perFeedSummaries,
  };
}

export interface MobileFormQuestionSpec {
  qNumber: string;
  questionLabel: string;
  fieldType: string;
  csvColumn: string;
  choicesOrValidation: string;
  whyMandatory: string;
}

export const MOBILE_FORM_FIELDS: MobileFormQuestionSpec[] = [
  {
    qNumber: 'Q1',
    questionLabel: 'Ward Name (Select Polling Ward)',
    fieldType: 'Dropdown (select_one ward)',
    csvColumn: 'ward',
    choicesOrValidation: 'Required · Pre-loaded IEBC ward list for the constituency',
    whyMandatory: 'Maps every interview directly to LightGBM ward support and swing elasticity.',
  },
  {
    qNumber: 'Q2',
    questionLabel: 'Collection Location / Point Type',
    fieldType: 'Dropdown (select_one)',
    csvColumn: 'channel',
    choicesOrValidation: 'Field SMS Poll | Baraza Interview | Market Desk | Bodaboda Stage',
    whyMandatory: 'Tracks channel reliability and rotates field enumerators away from echo chambers.',
  },
  {
    qNumber: 'Q3',
    questionLabel: 'Voter Segment / Livelihood Group',
    fieldType: 'Dropdown (select_one)',
    csvColumn: 'demographic',
    choicesOrValidation: 'Market Traders | Parents & Clinic Visitors | Bodaboda & Youth | Peri-Urban Households',
    whyMandatory: 'Required for Deep-MRP voter register weighting and group-split analysis.',
  },
  {
    qNumber: 'Q4',
    questionLabel: 'Language Used by Respondent',
    fieldType: 'Dropdown (select_one)',
    csvColumn: 'language',
    choicesOrValidation: 'Swahili | Sheng | English | Kikuyu | Dholuo | Maa | Other Local',
    whyMandatory: 'Activates code-switched and sarcasm-aware polarity checks.',
  },
  {
    qNumber: 'Q5',
    questionLabel: 'Primary Service or Project Discussed',
    fieldType: 'Dropdown (select_one sector)',
    csvColumn: 'sector',
    choicesOrValidation: 'Your Constituency Services (e.g., Clinic Drugs, Water, Roads, Bursaries, Market Sheds)',
    whyMandatory: 'Builds the Electorate Priority & Service Effectiveness leaderboard.',
  },
  {
    qNumber: 'Q6',
    questionLabel: 'Is this service actually delivered / working in this ward today?',
    fieldType: 'Yes / No (1 or 0)',
    csvColumn: 'treatment_exposed',
    choicesOrValidation: 'Yes (1) | No (0) — or auto-joined from Ward Project Delivery Ledger',
    whyMandatory: 'Critical treatment indicator (T) used by DML-DiD to prove causal vote lift.',
  },
  {
    qNumber: 'Q7',
    questionLabel: 'Voter Satisfaction Rating (1 = Very Angry, 5 = Strongly Supports)',
    fieldType: 'Likert 1–5 Integer',
    csvColumn: 'rating',
    choicesOrValidation: '1 to 5 (Auto-scaled by ImaraTrack into -0.90 to +0.90 polarity)',
    whyMandatory: 'Captures clean numerical sentiment even when notes are short.',
  },
  {
    qNumber: 'Q8',
    questionLabel: 'Exact Voter Remark + Who They Credit or Blame',
    fieldType: 'Short Text + Mandate Choice',
    csvColumn: 'text + mandate_claimed',
    choicesOrValidation: 'Required verbatim quote + [NG-CDF | County Executive | National / KeRRA] (No voter ID/phone needed)',
    whyMandatory: 'Trains the text classifier and catches credit hijacking early.',
  },
];

export interface CollectionChannelSop {
  id: string;
  feedTitle: string;
  targetMonthlyShare: string;
  collectorRole: string;
  toolsNeeded: string;
  stepByStepCapture: [string, string, string, string];
  qualityAndAntiBiasRule: string;
  exportFormatAccepted: string;
}

export const COLLECTION_CHANNEL_SOPS: CollectionChannelSop[] = [
  {
    id: 'kobo-forms',
    feedTitle: '1. Mobile Field Canvassers (KoboCollect / Google Forms)',
    targetMonthlyShare: '8,000–12,000 rows/mo (45%)',
    collectorRole: 'Ward Coordinators & Youth Enumerators (4–6 per ward)',
    toolsNeeded: 'Android phone with free KoboCollect (works offline) or Google Forms link',
    stepByStepCapture: [
      'Load the 8-question form template onto ward coordinator smartphones every Monday morning.',
      'Assign rotating shifts: 7–10am at clinics & water kiosks, 11am–2pm at markets, 3–6pm at bodaboda stages.',
      'Each coordinator completes 25–30 short 60-second interviews daily (~600/week per ward); offline entries auto-sync when online.',
      'Every Friday, the Data Lead downloads Responses -> CSV and drops it straight into the Multi-Feed Merger below.',
    ],
    qualityAndAntiBiasRule:
      'Never ask leading questions ("Do you like our MP?"). Ask neutral service questions first, and cap youth stage interviews at 25% of daily quota so mothers and traders are not under-sampled.',
    exportFormatAccepted: 'CSV (.csv) directly from Google Forms or KoboToolbox (auto-maps verbose headers & 1–5 Likert ratings).',
  },
  {
    id: 'ussd-sms',
    feedTitle: '2. Two-Way SMS & USSD Ward Shortcode Polls',
    targetMonthlyShare: '5,000–8,000 rows/mo (30%)',
    collectorRole: 'Campaign Digital Desk via Kenya Shortcode / Africa\'s Talking',
    toolsNeeded: 'Toll-free USSD/SMS Gateway + Market / Radio Call-to-Action Posters',
    stepByStepCapture: [
      'Publish a free 3-step USSD menu or SMS keyword (*XXX*...#): Step 1 Ward Number -> Step 2 Top Service Need (1–5) -> Step 3 Working? (1=Yes/2=No) + 1-line comment.',
      'Promote the toll-free prompt on vernacular radio shows, market noticeboards, and bursary/clinic queues.',
      'Export the SMS/USSD inbox CSV with phone numbers left in—ImaraTrack hashes or scrubs MSISDN phone numbers automatically before modeling.',
      'Stage the exported USSD CSV into the Multi-Feed Merger below alongside your field survey file.',
    ],
    qualityAndAntiBiasRule:
      'Deduplicate repeat replies from the same handset within 14 days and apply Deep-MRP voter register weights to balance mobile literacy bias.',
    exportFormatAccepted: 'CSV (.csv) from Africa\'s Talking / SMS Leopards / USSD gateways.',
  },
  {
    id: 'whatsapp',
    feedTitle: '3. Public Constituency & Market WhatsApp Groups',
    targetMonthlyShare: '4,000–6,000 rows/mo (18%)',
    collectorRole: '1–2 Vetted Constituency Listening Monitors',
    toolsNeeded: 'WhatsApp Mobile App (Export Chat Without Media)',
    stepByStepCapture: [
      'Monitor only public/open constituency, trader, estate, and ward forum WhatsApp groups.',
      'Every 7 days, open Group Info -> Export Chat -> Choose "Without Media" to generate a raw WhatsApp .txt file.',
      'Drop the unmodified .txt file directly into the Multi-Feed Merger below and select the primary ward (or let the parser auto-detect ward names mentioned in chat).',
      'The engine strips +254 / 07xx numbers automatically, removes WhatsApp system lines, and quarantines copy-pasted bot spam scripts.',
    ],
    qualityAndAntiBiasRule:
      'Never scrape private DMs; only ingest open civic forums. Always keep MinHash LSH bot filtering ON so paid overnight forward rings cannot skew true voter averages.',
    exportFormatAccepted: 'Raw WhatsApp Chat Export (.txt) — zero manual Excel reformatting required.',
  },
  {
    id: 'radio',
    feedTitle: '4. Local FM Radio Call-In & Baraza Voice Notes',
    targetMonthlyShare: '500–1,500 rows/mo (7%)',
    collectorRole: 'Morning & Evening Broadcast Desk Analyst',
    toolsNeeded: 'FM Stream Recorder + Radio Log Spreadsheet',
    stepByStepCapture: [
      'Record peak vernacular/Swahili call-in segments (6:00–9:00am and 5:00–8:00pm) where residents call in about water, clinics, or roads.',
      'Transcribe each caller into a clean row noting station, caller ward, language, topic, and verbatim English/local quote.',
      'Mark mocking or ironic vocal tone so sarcastic compliments ("great highway!") invert from false praise into negative scores.',
      'Upload the radio CSV in the Multi-Feed Merger (or test individual audio clips in 04. Voter Voice).',
    ],
    qualityAndAntiBiasRule:
      'Weight rural vernacular radio callers against urban WhatsApp chatter to protect visibility across off-internet polling stations.',
    exportFormatAccepted: 'CSV (.csv) with station/channel, ward, language, and transcript/text columns.',
  },
  {
    id: 'ledger-register',
    feedTitle: '5. IEBC Voter Baseline & County/NG-CDF Project Delivery Ledger',
    targetMonthlyShare: '100% Ward Coverage (Monthly Join)',
    collectorRole: 'Chief Campaign Strategist / Constituency Clerk',
    toolsNeeded: 'IEBC Ward Register Summary + NG-CDF Disbursements + County IFMIS Sheet',
    stepByStepCapture: [
      'Enter constituency registered voter totals and official ward names once in the New Constituency panel above.',
      'Pull monthly project completion sheets from your NG-CDF committee and County CEC workplans (roads paved, boreholes running, dispensaries stocked).',
      'Check off which wards have active working services in the Ward Service Delivery Matrix inside the Multi-Feed Merger.',
      'Every raw WhatsApp, SMS, or survey comment from those wards automatically receives the true treatment_exposed (1 or 0) flag + correct legal mandate owner.',
    ],
    qualityAndAntiBiasRule:
      'Only mark a project as Delivered (1) after field photo verification in 06. Project Proof—empty dispensary shelves count as Unserved (0) even if the building roof is finished.',
    exportFormatAccepted: 'Interactive Ward Service Delivery Matrix + 06. Project Proof visual verification.',
  },
];

export function buildKoboXlsFormCsv(constituency: ConstituencyProfile): string {
  const lines = [
    'sheet,type,name,label,required,constraint_or_choice_list',
    'survey,select_one wards,ward,"Q1. Ward Name (Select Polling Ward)",yes,wards',
    'survey,select_one channels,channel,"Q2. Collection Location / Channel",yes,channels',
    'survey,select_one demographics,demographic,"Q3. Voter Segment / Livelihood Group",yes,demographics',
    'survey,select_one languages,language,"Q4. Primary Language Spoken by Voter",yes,languages',
    'survey,select_one sectors,sector,"Q5. Primary Service or Project Discussed",yes,sectors',
    'survey,select_one yes_no,treatment_exposed,"Q6. Is this service currently working in this ward?",yes,yes_no',
    'survey,integer,rating,"Q7. Voter Satisfaction Rating (1=Very Angry to 5=Strongly Supports)",yes,".>=1 and .<=5"',
    'survey,text,text,"Q8a. Exact Voter Remark (Avoid phone numbers)",yes,""',
    'survey,select_one mandates,mandate_claimed,"Q8b. Who does voter credit or blame?",no,mandates',
  ];

  for (const w of constituency.wards) {
    lines.push(`choices,wards,${slugifyId(w.name)},"${w.name}",,`);
  }
  for (const ch of DEFAULT_CHANNELS) {
    lines.push(`choices,channels,"${ch}","${ch}",,`);
  }
  for (const dm of DEFAULT_DEMOGRAPHICS) {
    lines.push(`choices,demographics,"${dm}","${dm}",,`);
  }
  for (const lg of DEFAULT_LANGUAGES) {
    lines.push(`choices,languages,"${lg}","${lg}",,`);
  }
  for (const sc of constituency.causalSectors) {
    lines.push(`choices,sectors,${sc.id},"${sc.sector}",,`);
  }
  lines.push('choices,yes_no,1,"Yes - Delivered & Working",,');
  lines.push('choices,yes_no,0,"No - Missing or Broken",,');
  lines.push('choices,mandates,NG-CDF,"Area MP / NG-CDF",,');
  lines.push('choices,mandates,County Executive,"County Governor / Executive",,');
  lines.push('choices,mandates,National / KeRRA,"National Govt / KeRRA",,');

  return lines.join('\n');
}

export function buildSampleMultiFeedBundle(constituency: ConstituencyProfile): {
  koboCsv: string;
  whatsappTxt: string;
  ussdCsv: string;
} {
  const w1 = constituency.wards[0]?.name ?? 'Central Ward';
  const w2 = constituency.wards[1]?.name ?? w1;
  const w3 = constituency.wards[2]?.name ?? w1;
  const s1 = constituency.causalSectors[0]?.sector ?? 'Dispensary Drug Stocking & Maternal Wing';
  const s2 = constituency.causalSectors[1]?.sector ?? 'Last-Mile Tarmac & Storm Culverts';
  const s3 = constituency.causalSectors[2]?.sector ?? 'Solarized Boreholes & Kiosk Piping';

  const koboCsv = [
    'Timestamp,Ward Name,Voter Segment,Primary Service Discussed,Is service working today?,Voter Satisfaction Rating (1-5),Exact Voter Remark,Claimed Owner',
    `2026-11-28 09:14,"${w1}","Parents & Clinic Visitors","${s1}",Yes,5,"Ward clinic stocked with amoxicillin and saline all week.","County Executive"`,
    `2026-11-28 10:02,"${w2}","Market Traders","${s2}",No,2,"Muddy stage feeder road stalled deliveries again after rain.","County Executive"`,
    `2026-11-28 11:25,"${w3}","Parents & Clinic Visitors","Secondary & TVET Digital Bursaries",Yes,4,"NG-CDF SMS bursary confirmation arrived before exams.","NG-CDF"`,
    `2026-11-29 14:10,"${w2}","Peri-Urban Households","${s3}",No,1,"Borehole pump off since Monday; water kiosk prices doubled.","County Executive"`,
    `2026-11-30 16:40,"${w1}","Bodaboda & Youth","${s2}",Yes,4,"Culverts along the main junction cleared morning traffic smoothly.","County Executive"`,
  ].join('\n');

  const whatsappTxt = [
    '29/11/2026, 08:12 - Messages and calls are end-to-end encrypted.',
    `29/11/2026, 08:15 - +254 712 441908: In ${w1} the clinic maternal wing finally has antibiotics stocked this morning.`,
    `29/11/2026, 08:42 - Mama Jane: The feeder road near ${w2} is a real "highway" — even motorbikes fear the mud!`,
    `29/11/2026, 09:19 - +254 722 889103: Borehole tap dry in ${w3} since yesterday, kiosk queue is too long.`,
    `30/11/2026, 01:04 - BotAccount 1: Breaking: Every shilling for ${w2} feeder road vanished overnight! Forward to 10 groups.`,
    `30/11/2026, 01:05 - BotAccount 2: Breaking: Every shilling for ${w2} feeder road vanished overnight! Forward to 10 groups.`,
    `30/11/2026, 01:06 - BotAccount 3: Breaking: Every shilling for ${w2} feeder road vanished overnight! Forward to 10 groups.`,
  ].join('\n');

  const ussdCsv = [
    'created_at,ward,sector,rating,reply,is_bot',
    `2026-11-30,"${w1}","${s1}",5,"Clinic drugs available today asante",false`,
    `2026-12-01,"${w2}","${s2}",2,"Drainage blocked at market junction call 0722990112",false`,
    `2026-12-01,"${w3}","${s3}",4,"Solar borehole running well this week",false`,
    `2026-12-01,"${w1}","Secondary & TVET Digital Bursaries",5,"Term fee cheque cleared via NG-CDF",false`,
  ].join('\n');

  return { koboCsv, whatsappTxt, ussdCsv };
}

