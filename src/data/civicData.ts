export interface TrajectoryPoint {
  day: number;
  label: string;
  rawPoll: number;
  mrpCorrected: number;
  trollAdjusted: number;
  ciLower95: number;
  ciUpper95: number;
  ciLower50: number;
  ciUpper50: number;
  isForecast: boolean;
}

export interface WardMetric {
  id: string;
  name: string;
  registeredVoters: number;
  swingElasticity: number;
  baselineSupport: number;
  mrpApproval: number;
  bym2SpatialResidual: number;
  topPainPoint: string;
  mandateGap: string;
}

export interface SectorCausalEffect {
  id: string;
  sector: string;
  mandateOwner: 'County Executive' | 'NG-CDF' | 'National / KeRRA';
  modelFamily: string;
  cateVoteLiftPts: number;
  ciLow: number;
  ciHigh: number;
  costPerVoteKes: number;
  minBudgetM: number;
  maxBudgetM: number;
  defaultAllocationM: number;
  diminishingFactor: number;
  eventStudy: { period: string; lift: number; se: number }[];
}

export interface MandateGraphNode {
  id: string;
  label: string;
  aliases: string[];
  role: string;
  statutoryMandate: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  attributedProjects: number;
  hijackedClaims: number;
}

export interface MandateClaimRecord {
  id: string;
  sourceChannel: string;
  timestamp: string;
  rawQuote: string;
  aliasDetected: string;
  resolvedLeader: string;
  claimedOwner: string;
  trueLegalOwner: 'NG-CDF' | 'County Executive' | 'National / KeRRA';
  verdict: 'Verified Credit' | 'Credit Hijacking' | 'Misdirected Blame';
  rotateScore: number;
  legalBasis: string;
}

export interface SpeechUtterance {
  id: string;
  ward: string;
  channel: string;
  languages: string[];
  transcript: string;
  englishGloss: string;
  literalPolarity: number;
  wavlmSarcasmProb: number;
  correctedPolarity: number;
  sarcasmTriggers: string[];
  pitchContour: number[];
  demographicSegment: string;
}

export interface DemographicSpanRow {
  segment: string;
  aspect: string;
  opinionTerm: string;
  sentiment: 'Positive' | 'Negative' | 'Mixed';
  blameTarget: string;
  conformalCoverage: string;
  sampleSharePct: number;
}

export interface TrollCluster {
  id: string;
  clusterName: string;
  lshSignature: string;
  nodeCount: number;
  synchronizedPosts: number;
  dominantNarrative: string;
  rgatAnomalyScore: number;
  labseCrossLingualMatch: number;
  targetEntity: string;
  sentimentSkewPts: number;
  sampleScript: string;
}

export interface SatelliteProjectAudit {
  id: string;
  projectTitle: string;
  ward: string;
  mandateOwner: 'County Executive' | 'NG-CDF';
  contractorClaimPct: number;
  segformerVerifiedPct: number;
  pavedAreaSqm: number;
  roofFootprintSqm: number;
  drainageContinuityPct: number;
  status: 'Verified Complete' | 'Partial Delivery' | 'Discrepancy Alert';
  summary: string;
}

export interface ConstituencyProfile {
  id: string;
  name: string;
  county: string;
  registeredVoters: number;
  discretionaryBudgetM: number;
  baselineApproval: number;
  mrpApproval: number;
  trollAdjustedApproval: number;
  forecast90d: number;
  ldpNoiseSigma: number;
  wards: WardMetric[];
  trajectory: TrajectoryPoint[];
  causalSectors: SectorCausalEffect[];
  mandateNodes: MandateGraphNode[];
  mandateClaims: MandateClaimRecord[];
  speechSamples: SpeechUtterance[];
  demographicSpans: DemographicSpanRow[];
  trollClusters: TrollCluster[];
  satelliteAudits: SatelliteProjectAudit[];
}

export const PARADIGM_MATRIX = [
  {
    paradigm: 'Bayesian Predictive ML',
    models: 'PyMC-BART, BYM2, BSTS',
    job: 'Fixes polling sample bias, removes privacy noise, and projects your 90-day vote share.',
    moduleKey: 'trajectory',
  },
  {
    paradigm: 'Causal AI / Econometrics',
    models: 'Staggered DML-DiD (CatBoost), Causal Forests (GRF)',
    job: 'Measures net votes gained per project and shifts budget to close swing-ward deficits.',
    moduleKey: 'causal',
  },
  {
    paradigm: 'RAG & Knowledge Graphs',
    models: 'BGE-M3 Vector RAG, Neo4j + RotatE',
    job: 'Separates NG-CDF from County mandates so rivals cannot steal your project credit or shift blame.',
    moduleKey: 'mandate',
  },
  {
    paradigm: 'Multimodal Speech AI',
    models: 'Paza Whisper-v3-Turbo, WavLM',
    job: 'Translates local radio call-ins and catches sarcastic voter anger missed by text tools.',
    moduleKey: 'speech',
  },
  {
    paradigm: 'Discriminative Deep NLP',
    models: 'AfroXLMR-Large, SSEGCN, Span-ASTE, Conformal',
    job: 'Splits voter feedback by group (traders vs. parents) so real deficits are never hidden in averages.',
    moduleKey: 'speech',
  },
  {
    paradigm: 'Graph Neural Networks',
    models: 'HTGNN (RGAT), LaBSE, MinHash LSH',
    job: 'Detects and strips out paid bot farms and copy-pasted WhatsApp attack scripts.',
    moduleKey: 'integrity',
  },
  {
    paradigm: 'Computer Vision & VLM',
    models: 'Siamese SegFormer, Gemini Vision / Qwen2.5-VL',
    job: 'Verifies contractor road completion via satellite and clinic medicine stocks via site photos.',
    moduleKey: 'vision',
  },
  {
    paradigm: 'Generative AI (LLMs)',
    models: 'Gemini 4 Hydrogen (responseSchema)',
    job: 'Writes plain-English campaign briefings and ward action lists from verified numbers.',
    moduleKey: 'trajectory',
  },
] as const;

export const CONSTITUENCIES: ConstituencyProfile[] = [
  {
    id: 'kajiado-north',
    name: 'Kajiado North',
    county: 'Kajiado County',
    registeredVoters: 148420,
    discretionaryBudgetM: 185,
    baselineApproval: 46.2,
    mrpApproval: 51.8,
    trollAdjustedApproval: 54.4,
    forecast90d: 57.6,
    ldpNoiseSigma: 2.1,
    wards: [
      {
        id: 'ongata-rongai',
        name: 'Ongata Rongai',
        registeredVoters: 52180,
        swingElasticity: 0.84,
        baselineSupport: 44.5,
        mrpApproval: 50.9,
        bym2SpatialResidual: 1.8,
        topPainPoint: 'Feeder road drainage & stage congestion',
        mandateGap: 'County vs. KeRRA road attribution overlap',
      },
      {
        id: 'ngong',
        name: 'Ngong',
        registeredVoters: 38910,
        swingElasticity: 0.72,
        baselineSupport: 49.8,
        mrpApproval: 54.2,
        bym2SpatialResidual: 2.4,
        topPainPoint: 'Dispensary antibiotic & pediatric stockouts',
        mandateGap: 'County Health supply chain visibility',
      },
      {
        id: 'nkaimurunya',
        name: 'Nkaimurunya',
        registeredVoters: 29450,
        swingElasticity: 0.91,
        baselineSupport: 41.3,
        mrpApproval: 47.8,
        bym2SpatialResidual: -1.4,
        topPainPoint: 'Borehole pump downtime & high kiosk tariffs',
        mandateGap: 'NG-CDF school tank claimed by Ward MCA',
      },
      {
        id: 'oloolua',
        name: 'Oloolua',
        registeredVoters: 15240,
        swingElasticity: 0.65,
        baselineSupport: 51.2,
        mrpApproval: 55.6,
        bym2SpatialResidual: 1.1,
        topPainPoint: 'Secondary bursary disbursement delays',
        mandateGap: 'NG-CDF portal verification backlog',
      },
      {
        id: 'olkeri',
        name: 'Olkeri',
        registeredVoters: 12640,
        swingElasticity: 0.79,
        baselineSupport: 45.1,
        mrpApproval: 49.5,
        bym2SpatialResidual: -0.6,
        topPainPoint: 'Market shed solar lighting & security',
        mandateGap: 'County Trade Dept maintenance lag',
      },
    ],
    trajectory: [
      { day: -60, label: 'T-60d', rawPoll: 44.1, mrpCorrected: 48.9, trollAdjusted: 50.4, ciLower95: 46.8, ciUpper95: 54.0, ciLower50: 49.0, ciUpper50: 51.8, isForecast: false },
      { day: -45, label: 'T-45d', rawPoll: 43.2, mrpCorrected: 49.4, trollAdjusted: 51.2, ciLower95: 47.6, ciUpper95: 54.8, ciLower50: 49.8, ciUpper50: 52.6, isForecast: false },
      { day: -30, label: 'T-30d', rawPoll: 41.8, mrpCorrected: 49.8, trollAdjusted: 52.5, ciLower95: 48.9, ciUpper95: 56.1, ciLower50: 51.1, ciUpper50: 53.9, isForecast: false },
      { day: -15, label: 'T-15d', rawPoll: 44.9, mrpCorrected: 50.9, trollAdjusted: 53.4, ciLower95: 49.9, ciUpper95: 56.9, ciLower50: 52.1, ciUpper50: 54.7, isForecast: false },
      { day: 0, label: 'Today', rawPoll: 46.2, mrpCorrected: 51.8, trollAdjusted: 54.4, ciLower95: 51.0, ciUpper95: 57.8, ciLower50: 53.1, ciUpper50: 55.7, isForecast: false },
      { day: 30, label: '+30d', rawPoll: 47.0, mrpCorrected: 52.9, trollAdjusted: 55.5, ciLower95: 51.1, ciUpper95: 59.9, ciLower50: 53.9, ciUpper50: 57.1, isForecast: true },
      { day: 60, label: '+60d', rawPoll: 48.1, mrpCorrected: 54.0, trollAdjusted: 56.6, ciLower95: 51.2, ciUpper95: 62.0, ciLower50: 54.6, ciUpper50: 58.6, isForecast: true },
      { day: 90, label: '+90d', rawPoll: 49.0, mrpCorrected: 55.1, trollAdjusted: 57.6, ciLower95: 51.0, ciUpper95: 64.2, ciLower50: 55.1, ciUpper50: 60.1, isForecast: true },
    ],
    causalSectors: [
      {
        id: 'dispensaries',
        sector: 'Dispensary Drug Stocking & Maternal Wing',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 4.8,
        ciLow: 3.4,
        ciHigh: 6.2,
        costPerVoteKes: 1420,
        minBudgetM: 15,
        maxBudgetM: 65,
        defaultAllocationM: 42,
        diminishingFactor: 0.72,
        eventStudy: [
          { period: 't-3', lift: -0.2, se: 0.5 },
          { period: 't-2', lift: 0.1, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.4, se: 0.5 },
          { period: 't+1', lift: 3.1, se: 0.6 },
          { period: 't+2', lift: 4.5, se: 0.6 },
          { period: 't+3', lift: 4.8, se: 0.7 },
        ],
      },
      {
        id: 'feeder-roads',
        sector: 'Last-Mile Tarmac & Storm Culverts',
        mandateOwner: 'County Executive',
        modelFamily: 'Staggered DML-DiD (CatBoost)',
        cateVoteLiftPts: 3.9,
        ciLow: 2.6,
        ciHigh: 5.2,
        costPerVoteKes: 2180,
        minBudgetM: 25,
        maxBudgetM: 90,
        defaultAllocationM: 58,
        diminishingFactor: 0.68,
        eventStudy: [
          { period: 't-3', lift: 0.3, se: 0.6 },
          { period: 't-2', lift: -0.1, se: 0.5 },
          { period: 't-1', lift: 0.0, se: 0.5 },
          { period: 't0', lift: 0.9, se: 0.5 },
          { period: 't+1', lift: 2.4, se: 0.6 },
          { period: 't+2', lift: 3.6, se: 0.7 },
          { period: 't+3', lift: 3.9, se: 0.7 },
        ],
      },
      {
        id: 'water-boreholes',
        sector: 'Solarized Boreholes & Kiosk Piping',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 4.1,
        ciLow: 2.9,
        ciHigh: 5.3,
        costPerVoteKes: 1650,
        minBudgetM: 15,
        maxBudgetM: 60,
        defaultAllocationM: 38,
        diminishingFactor: 0.74,
        eventStudy: [
          { period: 't-3', lift: -0.3, se: 0.5 },
          { period: 't-2', lift: 0.0, se: 0.5 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.8, se: 0.5 },
          { period: 't+1', lift: 3.2, se: 0.6 },
          { period: 't+2', lift: 3.9, se: 0.6 },
          { period: 't+3', lift: 4.1, se: 0.6 },
        ],
      },
      {
        id: 'bursaries',
        sector: 'Secondary & TVET Digital Bursaries',
        mandateOwner: 'NG-CDF',
        modelFamily: 'Staggered DML-DiD (CatBoost)',
        cateVoteLiftPts: 3.2,
        ciLow: 2.1,
        ciHigh: 4.3,
        costPerVoteKes: 1290,
        minBudgetM: 15,
        maxBudgetM: 50,
        defaultAllocationM: 28,
        diminishingFactor: 0.65,
        eventStudy: [
          { period: 't-3', lift: 0.1, se: 0.4 },
          { period: 't-2', lift: 0.2, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 2.1, se: 0.5 },
          { period: 't+1', lift: 2.9, se: 0.5 },
          { period: 't+2', lift: 3.1, se: 0.6 },
          { period: 't+3', lift: 3.2, se: 0.6 },
        ],
      },
      {
        id: 'market-sheds',
        sector: 'Solar Market Sheds & Floodlights',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 2.6,
        ciLow: 1.5,
        ciHigh: 3.7,
        costPerVoteKes: 1890,
        minBudgetM: 10,
        maxBudgetM: 45,
        defaultAllocationM: 19,
        diminishingFactor: 0.62,
        eventStudy: [
          { period: 't-3', lift: 0.0, se: 0.5 },
          { period: 't-2', lift: -0.2, se: 0.5 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 0.8, se: 0.5 },
          { period: 't+1', lift: 1.7, se: 0.5 },
          { period: 't+2', lift: 2.3, se: 0.6 },
          { period: 't+3', lift: 2.6, se: 0.6 },
        ],
      },
    ],
    mandateNodes: [
      {
        id: 'mp-kajiado-n',
        label: 'Area MP (Kajiado North)',
        aliases: ['Constituency MP', 'NG-CDF Patron'],
        role: 'Constituency MP & NG-CDF Patron',
        statutoryMandate: 'NG-CDF',
        attributedProjects: 18,
        hijackedClaims: 2,
      },
      {
        id: 'gov-kajiado',
        label: 'County Governor & Executive',
        aliases: ['County Government', 'County Health CEC'],
        role: 'County Governor & Executive Cabinet',
        statutoryMandate: 'County Executive',
        attributedProjects: 27,
        hijackedClaims: 5,
      },
      {
        id: 'kerra-region',
        label: 'KeRRA / National Roads',
        aliases: ['National Government', 'KeRRA'],
        role: 'National Trunk & Class C Roads',
        statutoryMandate: 'National / KeRRA',
        attributedProjects: 6,
        hijackedClaims: 3,
      },
    ],
    mandateClaims: [
      {
        id: 'mc-1',
        sourceChannel: 'Rongai Traders Forum',
        timestamp: '2h ago',
        rawQuote: '"The Constituency MP built Maasai Lodge feeder road and solar market stalls while the County did nothing."',
        aliasDetected: 'Constituency MP',
        resolvedLeader: 'Area MP (Kajiado North)',
        claimedOwner: 'NG-CDF',
        trueLegalOwner: 'County Executive',
        verdict: 'Credit Hijacking',
        rotateScore: 0.91,
        legalBasis: 'Fourth Schedule Part 2(5): County access roads and trade markets are funded solely by County Government.',
      },
      {
        id: 'mc-2',
        sourceChannel: 'Ngong FM Call-in',
        timestamp: '5h ago',
        rawQuote: '"The County Governor failed to disburse secondary school bursaries to Oloolua Polytechnic students this term."',
        aliasDetected: 'County Governor',
        resolvedLeader: 'County Governor & Executive',
        claimedOwner: 'County Executive',
        trueLegalOwner: 'NG-CDF',
        verdict: 'Misdirected Blame',
        rotateScore: 0.87,
        legalBasis: 'NG-CDF Act §24: Constituency bursary funds are administered by the Area MP / NG-CDF Committee.',
      },
      {
        id: 'mc-3',
        sourceChannel: 'Nkaimurunya Town Hall',
        timestamp: '1d ago',
        rawQuote: '"Amoxicillin stock at Ngong Dispensary has been depleted for two weeks; County Health must restock."',
        aliasDetected: 'County Health',
        resolvedLeader: 'County Governor & Executive',
        claimedOwner: 'County Executive',
        trueLegalOwner: 'County Executive',
        verdict: 'Verified Credit',
        rotateScore: 0.96,
        legalBasis: 'Constitution Art. 186 / Fourth Schedule Part 2(2): County health facilities and pharmacies.',
      },
    ],
    speechSamples: [
      {
        id: 'sp-1',
        ward: 'Ongata Rongai',
        channel: 'Morning Radio Call-In',
        languages: ['Translated from Sheng / Swahili'],
        transcript: '"Honestly, this Laiser Hill road is a real \'highway\' — even motorbike riders are afraid of the mud!"',
        englishGloss: 'Mocking vocal tone turns the positive word "highway" into a sharp complaint about flooded mud.',
        literalPolarity: 0.58,
        wavlmSarcasmProb: 0.94,
        correctedPolarity: -0.76,
        sarcasmTriggers: ['"highway" pitch drop (-38Hz)', 'ironic pause before "afraid of the mud"'],
        pitchContour: [152, 168, 174, 134, 128, 186, 179, 142, 118, 112],
        demographicSegment: 'Bodaboda & Youth Riders',
      },
      {
        id: 'sp-2',
        ward: 'Ngong',
        channel: 'Community Voice Note',
        languages: ['Translated from Swahili'],
        transcript: '"Parents see medicines missing at the dispensary, though the new Kiserian market lighting helps late traders."',
        englishGloss: 'Clear split verdict: angry at health stockouts, satisfied with evening market floodlights.',
        literalPolarity: -0.05,
        wavlmSarcasmProb: 0.11,
        correctedPolarity: -0.18,
        sarcasmTriggers: ['steady modal tone', 'contrast marker ("though")'],
        pitchContour: [140, 144, 142, 138, 145, 148, 144, 146, 142, 139],
        demographicSegment: 'Parents & Market Traders',
      },
      {
        id: 'sp-3',
        ward: 'Nkaimurunya',
        channel: 'Ward Town Hall Audio',
        languages: ['Translated from Maa / Swahili'],
        transcript: '"The borehole water has been off since Monday, yet the kiosk tariff is still excessively high."',
        englishGloss: 'Direct water access complaint driving immediate vote erosion in Nkaimurunya.',
        literalPolarity: -0.68,
        wavlmSarcasmProb: 0.18,
        correctedPolarity: -0.74,
        sarcasmTriggers: ['emphatic vocal stress on "excessively high"'],
        pitchContour: [135, 142, 149, 155, 151, 162, 170, 176, 168, 160],
        demographicSegment: 'Peri-Urban Households',
      },
    ],
    demographicSpans: [
      {
        segment: 'Market Traders',
        aspect: 'Solar Market Sheds & Floodlights',
        opinionTerm: 'safe late evening trading until 9pm',
        sentiment: 'Positive',
        blameTarget: 'County Trade Dept (Credit)',
        conformalCoverage: '95% set: {Positive}',
        sampleSharePct: 28,
      },
      {
        segment: 'Parents & Clinic Visitors',
        aspect: 'Dispensary Antibiotic Stock',
        opinionTerm: 'empty shelves / buying outside',
        sentiment: 'Negative',
        blameTarget: 'County Health Supply (Blame)',
        conformalCoverage: '95% set: {Negative}',
        sampleSharePct: 34,
      },
      {
        segment: 'Bodaboda & Commuters',
        aspect: 'Feeder Road Drainage',
        opinionTerm: 'muddy / sarcastic "highway"',
        sentiment: 'Negative',
        blameTarget: 'County Works & KeRRA (Split)',
        conformalCoverage: '95% set: {Negative}',
        sampleSharePct: 24,
      },
      {
        segment: 'Youth & TVET Applicants',
        aspect: 'Digital Bursary Portal',
        opinionTerm: 'cheque delayed / pending review',
        sentiment: 'Mixed',
        blameTarget: 'NG-CDF Committee (Blame)',
        conformalCoverage: '95% set: {Mixed, Negative}',
        sampleSharePct: 14,
      },
    ],
    trollClusters: [
      {
        id: 'tc-1',
        clusterName: 'Ring Alpha-04 (Rongai Culvert Attack)',
        lshSignature: 'LSH-9f2a8c10',
        nodeCount: 42,
        synchronizedPosts: 618,
        dominantNarrative: 'False claim that 100% of Rongai culvert funds were diverted.',
        rgatAnomalyScore: 0.96,
        labseCrossLingualMatch: 0.93,
        targetEntity: 'County Executive',
        sentimentSkewPts: -1.8,
        sampleScript: '"Breaking: County Government diverted every shilling of Rongai culvert funds! Share before deleted."',
      },
      {
        id: 'tc-2',
        clusterName: 'Ring Beta-11 (Credit-Transfer Echo)',
        lshSignature: 'LSH-4d17e0a2',
        nodeCount: 27,
        synchronizedPosts: 394,
        dominantNarrative: 'Copy-pasted praise attributing County market sheds to the Area MP.',
        rgatAnomalyScore: 0.91,
        labseCrossLingualMatch: 0.89,
        targetEntity: 'Area MP (Kajiado North)',
        sentimentSkewPts: 1.1,
        sampleScript: '"Thank you Area MP for building the new solar market shed in Kajiado North! Keep going."',
      },
      {
        id: 'tc-3',
        clusterName: 'Ring Gamma-02 (Recycled Clinic Photo)',
        lshSignature: 'LSH-7c03b91f',
        nodeCount: 19,
        synchronizedPosts: 214,
        dominantNarrative: 'Recycles a 2023 drought photo as a current Ngong Hospital outage.',
        rgatAnomalyScore: 0.88,
        labseCrossLingualMatch: 0.86,
        targetEntity: 'County Health',
        sentimentSkewPts: -0.9,
        sampleScript: '"Look at Ngong clinic today — zero water and collapsed roof since 2026 started!"',
      },
    ],
    satelliteAudits: [
      {
        id: 'sat-1',
        projectTitle: 'Kiserian–Nkaimurunya Feeder Tarmac & Market Shed',
        ward: 'Nkaimurunya',
        mandateOwner: 'County Executive',
        contractorClaimPct: 100,
        segformerVerifiedPct: 92,
        pavedAreaSqm: 14820,
        roofFootprintSqm: 1140,
        drainageContinuityPct: 84,
        status: 'Verified Complete',
        summary: 'Satellite scan confirms 2.1 km fresh asphalt, roadside concrete channels, and solarized market roof.',
      },
      {
        id: 'sat-2',
        projectTitle: 'Ngong Sub-County Dispensary Essential Drug Store',
        ward: 'Ngong',
        mandateOwner: 'County Executive',
        contractorClaimPct: 95,
        segformerVerifiedPct: 48,
        pavedAreaSqm: 0,
        roofFootprintSqm: 410,
        drainageContinuityPct: 71,
        status: 'Discrepancy Alert',
        summary: 'Building exterior is complete, but field inspection photo shows severe Amoxicillin and saline stockouts.',
      },
    ],
  },
  {
    id: 'kisumu-central',
    name: 'Kisumu Central',
    county: 'Kisumu County',
    registeredVoters: 132890,
    discretionaryBudgetM: 165,
    baselineApproval: 52.4,
    mrpApproval: 56.1,
    trollAdjustedApproval: 58.9,
    forecast90d: 61.8,
    ldpNoiseSigma: 1.9,
    wards: [
      {
        id: 'kondele',
        name: 'Kondele',
        registeredVoters: 36400,
        swingElasticity: 0.88,
        baselineSupport: 50.2,
        mrpApproval: 54.6,
        bym2SpatialResidual: 1.9,
        topPainPoint: 'Market flood drainage & cold-chain power',
        mandateGap: 'County vs. KURA roundabout upkeep',
      },
      {
        id: 'migosi',
        name: 'Migosi',
        registeredVoters: 28120,
        swingElasticity: 0.76,
        baselineSupport: 54.8,
        mrpApproval: 58.3,
        bym2SpatialResidual: 2.1,
        topPainPoint: 'Clinic lab reagent stockouts',
        mandateGap: 'KEMSA vs. County buffer procurement',
      },
      {
        id: 'nyalenda-b',
        name: 'Nyalenda B',
        registeredVoters: 31800,
        swingElasticity: 0.93,
        baselineSupport: 48.7,
        mrpApproval: 53.9,
        bym2SpatialResidual: -0.9,
        topPainPoint: 'Standpipe water pressure & waste skips',
        mandateGap: 'KIWASCO tariff vs. Ward CDF tanks',
      },
      {
        id: 'shaurimoyo',
        name: 'Shaurimoyo Kaloleni',
        registeredVoters: 21450,
        swingElasticity: 0.71,
        baselineSupport: 53.9,
        mrpApproval: 57.1,
        bym2SpatialResidual: 1.3,
        topPainPoint: 'Primary classroom roof repairs',
        mandateGap: 'NG-CDF vs. County ECDE overlap',
      },
    ],
    trajectory: [
      { day: -60, label: 'T-60d', rawPoll: 49.5, mrpCorrected: 53.1, trollAdjusted: 54.8, ciLower95: 51.4, ciUpper95: 58.2, ciLower50: 53.4, ciUpper50: 56.2, isForecast: false },
      { day: -45, label: 'T-45d', rawPoll: 50.1, mrpCorrected: 54.0, trollAdjusted: 55.9, ciLower95: 52.5, ciUpper95: 59.3, ciLower50: 54.6, ciUpper50: 57.2, isForecast: false },
      { day: -30, label: 'T-30d', rawPoll: 48.8, mrpCorrected: 54.5, trollAdjusted: 57.0, ciLower95: 53.6, ciUpper95: 60.4, ciLower50: 55.7, ciUpper50: 58.3, isForecast: false },
      { day: -15, label: 'T-15d', rawPoll: 51.2, mrpCorrected: 55.3, trollAdjusted: 58.1, ciLower95: 54.8, ciUpper95: 61.4, ciLower50: 56.8, ciUpper50: 59.4, isForecast: false },
      { day: 0, label: 'Today', rawPoll: 52.4, mrpCorrected: 56.1, trollAdjusted: 58.9, ciLower95: 55.7, ciUpper95: 62.1, ciLower50: 57.6, ciUpper50: 60.2, isForecast: false },
      { day: 30, label: '+30d', rawPoll: 53.2, mrpCorrected: 57.2, trollAdjusted: 59.9, ciLower95: 55.6, ciUpper95: 64.2, ciLower50: 58.3, ciUpper50: 61.5, isForecast: true },
      { day: 60, label: '+60d', rawPoll: 54.0, mrpCorrected: 58.3, trollAdjusted: 60.9, ciLower95: 55.5, ciUpper95: 66.3, ciLower50: 58.9, ciUpper50: 62.9, isForecast: true },
      { day: 90, label: '+90d', rawPoll: 54.7, mrpCorrected: 59.1, trollAdjusted: 61.8, ciLower95: 55.2, ciUpper95: 68.4, ciLower50: 59.3, ciUpper50: 64.3, isForecast: true },
    ],
    causalSectors: [
      {
        id: 'dispensaries',
        sector: 'Dispensary Drug Stocking & Maternal Wing',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 4.5,
        ciLow: 3.1,
        ciHigh: 5.9,
        costPerVoteKes: 1380,
        minBudgetM: 15,
        maxBudgetM: 55,
        defaultAllocationM: 38,
        diminishingFactor: 0.74,
        eventStudy: [
          { period: 't-3', lift: 0.1, se: 0.4 },
          { period: 't-2', lift: -0.1, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.6, se: 0.5 },
          { period: 't+1', lift: 3.0, se: 0.5 },
          { period: 't+2', lift: 4.1, se: 0.6 },
          { period: 't+3', lift: 4.5, se: 0.6 },
        ],
      },
      {
        id: 'water-boreholes',
        sector: 'Lakeside Standpipes & Solar Boreholes',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 4.3,
        ciLow: 3.0,
        ciHigh: 5.6,
        costPerVoteKes: 1510,
        minBudgetM: 15,
        maxBudgetM: 55,
        defaultAllocationM: 36,
        diminishingFactor: 0.71,
        eventStudy: [
          { period: 't-3', lift: -0.2, se: 0.4 },
          { period: 't-2', lift: 0.2, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.5, se: 0.5 },
          { period: 't+1', lift: 2.9, se: 0.5 },
          { period: 't+2', lift: 3.9, se: 0.6 },
          { period: 't+3', lift: 4.3, se: 0.6 },
        ],
      },
      {
        id: 'feeder-roads',
        sector: 'Urban Drainage & Estate Access Tarmac',
        mandateOwner: 'County Executive',
        modelFamily: 'Staggered DML-DiD (CatBoost)',
        cateVoteLiftPts: 3.7,
        ciLow: 2.4,
        ciHigh: 5.0,
        costPerVoteKes: 2050,
        minBudgetM: 20,
        maxBudgetM: 75,
        defaultAllocationM: 46,
        diminishingFactor: 0.67,
        eventStudy: [
          { period: 't-3', lift: 0.2, se: 0.5 },
          { period: 't-2', lift: 0.0, se: 0.5 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.1, se: 0.5 },
          { period: 't+1', lift: 2.3, se: 0.6 },
          { period: 't+2', lift: 3.3, se: 0.6 },
          { period: 't+3', lift: 3.7, se: 0.7 },
        ],
      },
      {
        id: 'bursaries',
        sector: 'Secondary & TVET Digital Bursaries',
        mandateOwner: 'NG-CDF',
        modelFamily: 'Staggered DML-DiD (CatBoost)',
        cateVoteLiftPts: 3.4,
        ciLow: 2.2,
        ciHigh: 4.6,
        costPerVoteKes: 1210,
        minBudgetM: 12,
        maxBudgetM: 45,
        defaultAllocationM: 25,
        diminishingFactor: 0.66,
        eventStudy: [
          { period: 't-3', lift: 0.0, se: 0.4 },
          { period: 't-2', lift: 0.1, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 2.2, se: 0.5 },
          { period: 't+1', lift: 3.0, se: 0.5 },
          { period: 't+2', lift: 3.3, se: 0.5 },
          { period: 't+3', lift: 3.4, se: 0.6 },
        ],
      },
      {
        id: 'market-sheds',
        sector: 'Cold-Chain Fish & Produce Market Sheds',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 3.1,
        ciLow: 1.9,
        ciHigh: 4.3,
        costPerVoteKes: 1620,
        minBudgetM: 10,
        maxBudgetM: 40,
        defaultAllocationM: 20,
        diminishingFactor: 0.69,
        eventStudy: [
          { period: 't-3', lift: -0.1, se: 0.4 },
          { period: 't-2', lift: 0.0, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.0, se: 0.5 },
          { period: 't+1', lift: 2.1, se: 0.5 },
          { period: 't+2', lift: 2.8, se: 0.6 },
          { period: 't+3', lift: 3.1, se: 0.6 },
        ],
      },
    ],
    mandateNodes: [
      {
        id: 'mp-kisumu-c',
        label: 'Area MP (Kisumu Central)',
        aliases: ['Constituency MP', 'NG-CDF Office'],
        role: 'Constituency MP & NG-CDF Patron',
        statutoryMandate: 'NG-CDF',
        attributedProjects: 15,
        hijackedClaims: 1,
      },
      {
        id: 'gov-kisumu',
        label: 'County Executive (City & Health)',
        aliases: ['County Governor', 'Kisumu City Board'],
        role: 'County Governor & City Management',
        statutoryMandate: 'County Executive',
        attributedProjects: 31,
        hijackedClaims: 4,
      },
    ],
    mandateClaims: [
      {
        id: 'kc-1',
        sourceChannel: 'Kondele Market Forum',
        timestamp: '3h ago',
        rawQuote: '"The Constituency MP built the Kibuye solar fish sheds and drainage while the County just collects fees."',
        aliasDetected: 'Constituency MP',
        resolvedLeader: 'Area MP (Kisumu Central)',
        claimedOwner: 'NG-CDF',
        trueLegalOwner: 'County Executive',
        verdict: 'Credit Hijacking',
        rotateScore: 0.93,
        legalBasis: 'Urban Areas & Cities Act / Fourth Schedule: Municipal markets & storm drains are County assets.',
      },
      {
        id: 'kc-2',
        sourceChannel: 'Nyalenda Radio Call',
        timestamp: '9h ago',
        rawQuote: '"Shaurimoyo Primary new tuition block roof was funded cleanly through NG-CDF allocation."',
        aliasDetected: 'NG-CDF',
        resolvedLeader: 'Area MP (Kisumu Central)',
        claimedOwner: 'NG-CDF',
        trueLegalOwner: 'NG-CDF',
        verdict: 'Verified Credit',
        rotateScore: 0.97,
        legalBasis: 'NG-CDF Act: Public primary & secondary school infrastructure.',
      },
    ],
    speechSamples: [
      {
        id: 'sp-kc-1',
        ward: 'Kondele',
        channel: 'Local Morning Show',
        languages: ['Translated from Dholuo / Sheng'],
        transcript: '"There is zero tap water in Nyalenda at all, yet officials keep bragging about a \'smart city\'!"',
        englishGloss: 'Mocking vocal emphasis on "smart city" signals acute water-supply anger.',
        literalPolarity: 0.22,
        wavlmSarcasmProb: 0.91,
        correctedPolarity: -0.79,
        sarcasmTriggers: ['"smart city" mocking falsetto lift (+44Hz)', 'contrastive pause'],
        pitchContour: [138, 145, 139, 132, 128, 179, 188, 140, 125, 118],
        demographicSegment: 'Nyalenda Renters & Youth',
      },
      {
        id: 'sp-kc-2',
        ward: 'Migosi',
        channel: 'WhatsApp Voice Note',
        languages: ['Translated from Swahili'],
        transcript: '"Kibuye market floodlights have helped women sell until 9pm safely without muggings."',
        englishGloss: 'Genuine praise from evening traders tied directly to County lighting.',
        literalPolarity: 0.78,
        wavlmSarcasmProb: 0.06,
        correctedPolarity: 0.76,
        sarcasmTriggers: ['steady affirmative cadence'],
        pitchContour: [148, 152, 155, 154, 150, 153, 156, 152, 149, 147],
        demographicSegment: 'Women Market Vendors',
      },
    ],
    demographicSpans: [
      {
        segment: 'Women Market Vendors',
        aspect: 'Kibuye Solar Lighting & Sheds',
        opinionTerm: 'sell until 9pm safely',
        sentiment: 'Positive',
        blameTarget: 'County City Board (Credit)',
        conformalCoverage: '95% set: {Positive}',
        sampleSharePct: 33,
      },
      {
        segment: 'Nyalenda Households',
        aspect: 'Water Standpipe Pressure',
        opinionTerm: 'zero water / mocking "smart city"',
        sentiment: 'Negative',
        blameTarget: 'County Water / KIWASCO (Blame)',
        conformalCoverage: '95% set: {Negative}',
        sampleSharePct: 38,
      },
    ],
    trollClusters: [
      {
        id: 'tc-kc-1',
        clusterName: 'Ring Lake-09 (Kondele Cess Bots)',
        lshSignature: 'LSH-2b88c41d',
        nodeCount: 34,
        synchronizedPosts: 412,
        dominantNarrative: 'Synchronized false claim that County closed all Kondele clinics.',
        rgatAnomalyScore: 0.94,
        labseCrossLingualMatch: 0.90,
        targetEntity: 'County Executive',
        sentimentSkewPts: -2.8,
        sampleScript: '"Kondele clinics shut completely since last week! Zero nurses on duty #KisumuAlert"',
      },
    ],
    satelliteAudits: [
      {
        id: 'sat-kc-1',
        projectTitle: 'Kibuye–Kondele Solar Market Roof & Access Tarmac',
        ward: 'Kondele',
        mandateOwner: 'County Executive',
        contractorClaimPct: 100,
        segformerVerifiedPct: 95,
        pavedAreaSqm: 16200,
        roofFootprintSqm: 1480,
        drainageContinuityPct: 89,
        status: 'Verified Complete',
        summary: 'Satellite scan confirms full solar array installation and continuous storm drainage.',
      },
    ],
  },
  {
    id: 'nakuru-town-east',
    name: 'Nakuru Town East',
    county: 'Nakuru County',
    registeredVoters: 141200,
    discretionaryBudgetM: 175,
    baselineApproval: 48.1,
    mrpApproval: 52.3,
    trollAdjustedApproval: 55.1,
    forecast90d: 58.4,
    ldpNoiseSigma: 2.0,
    wards: [
      {
        id: 'biashara',
        name: 'Biashara',
        registeredVoters: 39200,
        swingElasticity: 0.86,
        baselineSupport: 47.4,
        mrpApproval: 52.1,
        bym2SpatialResidual: 1.5,
        topPainPoint: 'CBD parking fees vs. market stalls',
        mandateGap: 'County Finance vs. Trade Dept messaging',
      },
      {
        id: 'flamingo',
        name: 'Flamingo',
        registeredVoters: 34100,
        swingElasticity: 0.89,
        baselineSupport: 45.9,
        mrpApproval: 50.6,
        bym2SpatialResidual: -0.8,
        topPainPoint: 'Maternal dispensary drug stockouts',
        mandateGap: 'County Health supply lag',
      },
      {
        id: 'menengai',
        name: 'Menengai',
        registeredVoters: 36800,
        swingElasticity: 0.77,
        baselineSupport: 50.8,
        mrpApproval: 54.4,
        bym2SpatialResidual: 2.0,
        topPainPoint: 'Peri-urban borehole electrification',
        mandateGap: 'County Water vs. REREC coordination',
      },
    ],
    trajectory: [
      { day: -60, label: 'T-60d', rawPoll: 46.0, mrpCorrected: 49.8, trollAdjusted: 51.6, ciLower95: 48.0, ciUpper95: 55.2, ciLower50: 50.2, ciUpper50: 53.0, isForecast: false },
      { day: -45, label: 'T-45d', rawPoll: 46.5, mrpCorrected: 50.5, trollAdjusted: 52.5, ciLower95: 48.9, ciUpper95: 56.1, ciLower50: 51.1, ciUpper50: 53.9, isForecast: false },
      { day: -30, label: 'T-30d', rawPoll: 45.1, mrpCorrected: 51.0, trollAdjusted: 53.4, ciLower95: 49.8, ciUpper95: 57.0, ciLower50: 52.0, ciUpper50: 54.8, isForecast: false },
      { day: -15, label: 'T-15d', rawPoll: 47.3, mrpCorrected: 51.7, trollAdjusted: 54.3, ciLower95: 50.8, ciUpper95: 57.8, ciLower50: 52.9, ciUpper50: 55.7, isForecast: false },
      { day: 0, label: 'Today', rawPoll: 48.1, mrpCorrected: 52.3, trollAdjusted: 55.1, ciLower95: 51.7, ciUpper95: 58.5, ciLower50: 53.7, ciUpper50: 56.5, isForecast: false },
      { day: 30, label: '+30d', rawPoll: 48.9, mrpCorrected: 53.5, trollAdjusted: 56.3, ciLower95: 52.0, ciUpper95: 60.6, ciLower50: 54.7, ciUpper50: 57.9, isForecast: true },
      { day: 60, label: '+60d', rawPoll: 49.7, mrpCorrected: 54.6, trollAdjusted: 57.4, ciLower95: 52.1, ciUpper95: 62.7, ciLower50: 55.4, ciUpper50: 59.4, isForecast: true },
      { day: 90, label: '+90d', rawPoll: 50.5, mrpCorrected: 55.6, trollAdjusted: 58.4, ciLower95: 51.9, ciUpper95: 64.9, ciLower50: 55.9, ciUpper50: 60.9, isForecast: true },
    ],
    causalSectors: [
      {
        id: 'dispensaries',
        sector: 'Dispensary Drug Stocking & Maternal Wing',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 4.9,
        ciLow: 3.5,
        ciHigh: 6.3,
        costPerVoteKes: 1350,
        minBudgetM: 15,
        maxBudgetM: 60,
        defaultAllocationM: 40,
        diminishingFactor: 0.73,
        eventStudy: [
          { period: 't-3', lift: -0.1, se: 0.4 },
          { period: 't-2', lift: 0.1, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.7, se: 0.5 },
          { period: 't+1', lift: 3.2, se: 0.6 },
          { period: 't+2', lift: 4.4, se: 0.6 },
          { period: 't+3', lift: 4.9, se: 0.7 },
        ],
      },
      {
        id: 'feeder-roads',
        sector: 'Last-Mile Tarmac & Storm Culverts',
        mandateOwner: 'County Executive',
        modelFamily: 'Staggered DML-DiD (CatBoost)',
        cateVoteLiftPts: 4.0,
        ciLow: 2.7,
        ciHigh: 5.3,
        costPerVoteKes: 2090,
        minBudgetM: 25,
        maxBudgetM: 85,
        defaultAllocationM: 52,
        diminishingFactor: 0.69,
        eventStudy: [
          { period: 't-3', lift: 0.2, se: 0.5 },
          { period: 't-2', lift: 0.0, se: 0.5 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.0, se: 0.5 },
          { period: 't+1', lift: 2.6, se: 0.6 },
          { period: 't+2', lift: 3.7, se: 0.6 },
          { period: 't+3', lift: 4.0, se: 0.7 },
        ],
      },
      {
        id: 'water-boreholes',
        sector: 'Solarized Boreholes & Kiosk Piping',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 3.8,
        ciLow: 2.6,
        ciHigh: 5.0,
        costPerVoteKes: 1710,
        minBudgetM: 15,
        maxBudgetM: 55,
        defaultAllocationM: 35,
        diminishingFactor: 0.70,
        eventStudy: [
          { period: 't-3', lift: 0.0, se: 0.4 },
          { period: 't-2', lift: -0.2, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 1.4, se: 0.5 },
          { period: 't+1', lift: 2.8, se: 0.5 },
          { period: 't+2', lift: 3.5, se: 0.6 },
          { period: 't+3', lift: 3.8, se: 0.6 },
        ],
      },
      {
        id: 'bursaries',
        sector: 'Secondary & TVET Digital Bursaries',
        mandateOwner: 'NG-CDF',
        modelFamily: 'Staggered DML-DiD (CatBoost)',
        cateVoteLiftPts: 3.3,
        ciLow: 2.1,
        ciHigh: 4.5,
        costPerVoteKes: 1260,
        minBudgetM: 15,
        maxBudgetM: 45,
        defaultAllocationM: 28,
        diminishingFactor: 0.66,
        eventStudy: [
          { period: 't-3', lift: 0.1, se: 0.4 },
          { period: 't-2', lift: 0.1, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 2.0, se: 0.5 },
          { period: 't+1', lift: 2.8, se: 0.5 },
          { period: 't+2', lift: 3.1, se: 0.5 },
          { period: 't+3', lift: 3.3, se: 0.6 },
        ],
      },
      {
        id: 'market-sheds',
        sector: 'Solar Market Sheds & Floodlights',
        mandateOwner: 'County Executive',
        modelFamily: 'Causal Forest (GRF)',
        cateVoteLiftPts: 2.9,
        ciLow: 1.8,
        ciHigh: 4.0,
        costPerVoteKes: 1780,
        minBudgetM: 10,
        maxBudgetM: 40,
        defaultAllocationM: 20,
        diminishingFactor: 0.64,
        eventStudy: [
          { period: 't-3', lift: -0.1, se: 0.4 },
          { period: 't-2', lift: 0.0, se: 0.4 },
          { period: 't-1', lift: 0.0, se: 0.4 },
          { period: 't0', lift: 0.9, se: 0.5 },
          { period: 't+1', lift: 1.9, se: 0.5 },
          { period: 't+2', lift: 2.6, se: 0.6 },
          { period: 't+3', lift: 2.9, se: 0.6 },
        ],
      },
    ],
    mandateNodes: [
      {
        id: 'mp-nakuru-e',
        label: 'Area MP (Nakuru Town East)',
        aliases: ['Constituency MP', 'NG-CDF Patron'],
        role: 'Constituency MP & NG-CDF Patron',
        statutoryMandate: 'NG-CDF',
        attributedProjects: 16,
        hijackedClaims: 2,
      },
      {
        id: 'gov-nakuru',
        label: 'County Executive (Nakuru City)',
        aliases: ['County Governor', 'City Hall Nakuru'],
        role: 'County Governor & City Management',
        statutoryMandate: 'County Executive',
        attributedProjects: 29,
        hijackedClaims: 3,
      },
    ],
    mandateClaims: [
      {
        id: 'nk-1',
        sourceChannel: 'Biashara Traders Forum',
        timestamp: '4h ago',
        rawQuote: '"The Constituency MP gave us Wakulima Market floodlights, not City Hall."',
        aliasDetected: 'Constituency MP',
        resolvedLeader: 'Area MP (Nakuru Town East)',
        claimedOwner: 'NG-CDF',
        trueLegalOwner: 'County Executive',
        verdict: 'Credit Hijacking',
        rotateScore: 0.89,
        legalBasis: 'Fourth Schedule Part 2(7): Trade development, markets & street lighting belong to County Govt.',
      },
    ],
    speechSamples: [
      {
        id: 'sp-nk-1',
        ward: 'Flamingo',
        channel: 'Local Radio Call-in',
        languages: ['Translated from Kikuyu / Swahili'],
        transcript: '"There is no medicine at Flamingo clinic, yet \'health revolution\' billboards are on every corner!"',
        englishGloss: 'Sarcastic emphasis on "health revolution" confirms high voter frustration with clinic stockouts.',
        literalPolarity: 0.12,
        wavlmSarcasmProb: 0.92,
        correctedPolarity: -0.81,
        sarcasmTriggers: ['"health revolution" nasal stress (+32Hz)', 'contrast shift'],
        pitchContour: [144, 149, 141, 136, 178, 184, 132, 127, 121, 116],
        demographicSegment: 'Flamingo Parents',
      },
    ],
    demographicSpans: [
      {
        segment: 'Biashara Wholesalers',
        aspect: 'Wakulima Market Sheds',
        opinionTerm: 'roofed stalls / dry produce',
        sentiment: 'Positive',
        blameTarget: 'County Trade Dept (Credit)',
        conformalCoverage: '95% set: {Positive}',
        sampleSharePct: 36,
      },
      {
        segment: 'Flamingo Parents',
        aspect: 'Clinic Essential Drugs',
        opinionTerm: 'stockouts / billboard contrast',
        sentiment: 'Negative',
        blameTarget: 'County Health Dept (Blame)',
        conformalCoverage: '95% set: {Negative}',
        sampleSharePct: 41,
      },
    ],
    trollClusters: [
      {
        id: 'tc-nk-1',
        clusterName: 'Ring Rift-07 (CBD Cess Amplification)',
        lshSignature: 'LSH-5a12f90e',
        nodeCount: 31,
        synchronizedPosts: 380,
        dominantNarrative: 'Amplifies fake 400% market fee hike notice.',
        rgatAnomalyScore: 0.92,
        labseCrossLingualMatch: 0.88,
        targetEntity: 'County Executive',
        sentimentSkewPts: -2.8,
        sampleScript: '"Confirmed: Nakuru County triples market stall rent starting Monday! Share to every trader group."',
      },
    ],
    satelliteAudits: [
      {
        id: 'sat-nk-1',
        projectTitle: 'Menengai Feeder Road Asphalt & Market Annex',
        ward: 'Menengai',
        mandateOwner: 'County Executive',
        contractorClaimPct: 100,
        segformerVerifiedPct: 91,
        pavedAreaSqm: 13900,
        roofFootprintSqm: 980,
        drainageContinuityPct: 86,
        status: 'Verified Complete',
        summary: 'Satellite scan confirms newly paved 1.9 km corridor and roofed market annex.',
      },
    ],
  },
];
