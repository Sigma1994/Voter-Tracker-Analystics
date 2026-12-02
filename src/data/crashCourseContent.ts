export type InteractiveLabKey =
  | 'stack'
  | 'privacy_ldp'
  | 'lightgbm_gain'
  | 'dml_causal'
  | 'mrp_segments'
  | 'nlp_tester'
  | 'bot_lsh'
  | 'dual_synthesis';

export interface CrashCourseSection {
  heading: string;
  paragraphs: string[];
  formulaOrSpec?: {
    label: string;
    expression: string;
    plainEnglish: string;
  };
  keyTakeaway?: string;
}

export interface CrashCourseQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CrashCourseChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  targetModuleKey:
    | 'live'
    | 'dataset'
    | 'trajectory'
    | 'causal'
    | 'mandate'
    | 'speech'
    | 'integrity'
    | 'vision';
  targetModuleLabel: string;
  technologies: string[];
  readingMinutes: number;
  interactiveLab: InteractiveLabKey;
  executiveHook: string;
  sections: CrashCourseSection[];
  checklist: string[];
  quiz: CrashCourseQuiz;
}

export const CRASH_COURSE_CHAPTERS: CrashCourseChapter[] = [
  {
    id: 'ch-01-why-campaigns-miscalculate',
    number: 'Chapter 01',
    title: 'Why Political Campaigns Misread the Electorate',
    subtitle: 'Anatomy of Signal Distortion, Echo Chambers, and Credit Hijacking',
    targetModuleKey: 'trajectory',
    targetModuleLabel: '02. Winning Hearts & Forecast',
    technologies: ['Signal-to-Noise Auditing', 'Kenya Constitution Fourth Schedule', 'NG-CDF Act'],
    readingMinutes: 3,
    interactiveLab: 'stack',
    executiveHook:
      'Most incumbents lose seats not because they failed to build projects, but because they campaigned on noisy averages while ignoring silent swing voters and misattributed credit.',
    sections: [
      {
        heading: '1.1 The Four Blind Spots of Traditional Constituency Tracking',
        paragraphs: [
          'Every campaign office generates thousands of daily signals: ward coordinators calling in updates from markets, WhatsApp group screenshots forwarded at midnight, SMS complaints sent to a hotline, and callers phoning into vernacular morning radio shows. Without structured statistical engineering, leadership teams fall into four costly traps that repeatedly decide Kenyan parliamentary, gubernatorial, and MCA elections.',
          'First is channel selection bias. Young urban men and partisan coordinators dominate public WhatsApp groups and social timelines, whereas rural mothers visiting dispensaries, elderly smallholders, and market mama-mbogas rarely post online. When an office measures raw sentiment by counting visible social media praise or noisy WhatsApp forwards, it severely overweights an unrepresentative sliver of the voter register and misses quiet dissatisfaction building across decisive polling stations.',
          'Second is arithmetic averaging across opposing voter segments. Suppose two hundred market traders applaud a newly roofed shed while two hundred parents in the very same ward are furious about drug stockouts at the local dispensary. A naive dashboard reports 50 percent balanced approval and moves on. In reality, zero voters are mildly neutral: you are losing an entire parent voting bloc while mistakenly believing the ward sits safely at parity.',
          'Third is literal surface reading of East African civic speech. Kenyan voters routinely deploy warm sarcasm in Swahili, Sheng, English, and local vernaculars when public services fail—praising an unfinished bridge as an indoor swimming pool or thanking a leader for delivering invisible medicine. Basic keyword counters mistake those literal positive tokens for praise, inflating headline approval right up until ballot boxes are opened.',
        ],
      },
      {
        heading: '1.2 Legal Mandate Confusion and Coordinated Disinformation',
        paragraphs: [
          'The fourth distortion is uniquely structural under Kenya’s devolved governance framework. Voters experience roads, clinics, bursaries, markets, and rural electrification as a single government delivery stream, even though the Constitution of Kenya (2010) Fourth Schedule and the NG-CDF Act legally split responsibilities between County Executives, Area MPs managing NG-CDF allocations, and National Ministries or agencies such as KeRRA and KURA.',
          'When an opponent hires thirty operators with recycled copy-paste scripts overnight or falsely blames an MP for a county dispensary drug shortage, uncleaned dashboards collapse. Coordinated troll scripts drag down raw scores overnight, panicking candidates into abandoning effective projects to chase phantom online outrage.',
          'ImaraTrack CivicPulse resolves these failure modes as an end-to-end decision pipeline. Every raw message passes through deduplication, PII scrubbing, trainable text classification, propensity-weighted causal inference, and post-stratified electorate forecasting before a single recommendation reaches an executive briefing.',
        ],
        formulaOrSpec: {
          label: 'Core Estimation Separation',
          expression: 'Reported Approval -> Clean Bot & Sarcasm -> MRP Demographic Weight -> DML Causal Lift',
          plainEnglish:
            'Every headline metric tracks four distinct stages so coordinators can audit exactly how many percentage points came from removing bots, flipping sarcastic text, and weighting real wards.',
        },
        keyTakeaway:
          'Never optimize a campaign budget around raw message volume; optimize strictly around post-stratified, bot-free, causally validated voter lift.',
      },
    ],
    checklist: [
      'Separate raw message positivity from demographic-weighted electorate approval.',
      'Audit whether high positivity in one sector hides severe anger among parents or commuters.',
      'Cross-check citizen complaints against true statutory ownership under the Fourth Schedule and NG-CDF Act.',
    ],
    quiz: {
      question:
        'Why can a 50% average approval score inside a single ward hide a dangerous electoral deficit?',
      options: [
        'Because 50% means half of voters did not answer the survey.',
        'Because intense praise from one subgroup (e.g., traders) can cancel out intense anger from another (e.g., parents) in a simple average.',
        'Because averaging violates Kenya Constitution Fourth Schedule reporting rules.',
      ],
      correctIndex: 1,
      explanation:
        'Disaggregated subgroup scoring prevents polarized segments from masking acute service failures inside an innocent-looking mean.',
    },
  },
  {
    id: 'ch-02-ingestion-hygiene-privacy',
    number: 'Chapter 02',
    title: 'Multi-Feed Data Ingestion, Hygiene, and Privacy Engineering',
    subtitle: 'From Raw WhatsApp Exports & KoboCollect Surveys to Scrubbed Analytical Records',
    targetModuleKey: 'dataset',
    targetModuleLabel: '01. Data & Cleaning',
    technologies: [
      'RFC-4180 CSV & WhatsApp TXT Parsers',
      'Kobo XLSForm Blueprint',
      'Regex PII Redaction',
      'ε-Local Differential Privacy',
    ],
    readingMinutes: 4,
    interactiveLab: 'privacy_ldp',
    executiveHook:
      'Garbage in, election loss out: clean models require standardized multi-channel collection backed by strict automatic scrubbing of phone numbers and missing ward tags.',
    sections: [
      {
        heading: '2.1 Standardized Multi-Channel Collection Architecture',
        paragraphs: [
          'A constituency tracking engine only stays accurate when field teams can ingest messy real-world exports without manual spreadsheet re-typing. ImaraTrack therefore unifies five complementary collection pipelines inside the Data & Cleaning workbench: ward canvasser forms built for offline Android collection (KoboCollect and Google Forms), two-way SMS or USSD shortcodes from rural markets, plain-text public WhatsApp group exports without media, morning/evening vernacular FM radio call-in logs, and the official IEBC ward voter baseline paired with County and NG-CDF delivery ledgers.',
          'Each channel solves a specific coverage gap. Offline KoboCollect XLSForms allow foot canvassers in low-connectivity rural pockets to record structured eight-question interviews capturing ward, primary service issue, 1-to-5 satisfaction score, whether the project is physically working, and verbatim quotes. Two-way SMS and USSD polls reach feature-phone voters who never join smartphone groups, while public WhatsApp group exports capture spontaneous unprompted complaints as issues erupt in real time.',
          'Rather than demanding rigid pre-coded column headers, the ingestion parser inspects column aliases flexibly. Verbose Google Form question strings, 1-to-5 Likert scales, text dates, Android WhatsApp timestamps, and iOS bracketed timestamps are normalized into one strict analytical record schema.',
        ],
      },
      {
        heading: '2.2 Service Delivery Ledger Join and Automatic Hygiene Cleaning',
        paragraphs: [
          'A citizen posting in a WhatsApp group rarely writes whether their ward officially received a completed project in a binary treatment column. During multi-feed merging, ImaraTrack joins incoming citizen messages against the coordinator-maintained Ward Service Delivery Ledger. If ward officials mark water boreholes as delivered in Ongata Rongai and uncompleted in Nkaimurunya, every WhatsApp, SMS, and radio mention referencing water inherits its exact treatment status automatically.',
          'Before any record enters downstream machine learning or cloud persistence, four hygiene gates execute deterministically in milliseconds. First, Kenyan mobile numbers matching local formats are detected and scrubbed into [REDACTED_PHONE] tokens so raw voter phone identities never travel to generative APIs or Firestore collections. Second, missing ward hints are imputed to match nearest geographical routing context while flagging the missing metadata rate. Third, extreme outliers and copy-paste bursts across feeds are isolated. Fourth, epsilon Local Differential Privacy perturbs sensitive survey response indicators before aggregate transmission.',
        ],
        formulaOrSpec: {
          label: 'Randomized Response Mechanism (ε-LDP)',
          expression: 'P(Keep True Vote) = e^ε / (e^ε + 1),   ε ∈ [0.4, 3.0]',
          plainEnglish:
            'At ε = 1.2, each individual binary vote label stays truthful roughly 76.9% of the time and flips 23.1% of the time, protecting individual respondent deniability while letting analysts mathematically invert the noise accurately across thousands of records.',
        },
        keyTakeaway:
          'Standardized 8-question field capture paired with automated PII redaction and delivery-ledger joins lets campaigns safely blend messy grassroots text with structured surveys daily.',
      },
    ],
    checklist: [
      'Always export WhatsApp groups "Without Media" and map missing ward context in the Multi-Feed Merger.',
      'Maintain the Ward Service Delivery Ledger accurately so causal models know which wards actually received services.',
      'Verify zero unredacted phone numbers appear in the preview table prior to cloud sync or briefing generation.',
    ],
    quiz: {
      question:
        'How does ImaraTrack turn a raw WhatsApp group export that has no "delivered" column into causal treatment data?',
      options: [
        'It assumes every positive comment means a project was delivered.',
        'It joins each message by ward and detected service topic against the coordinator’s Ward Service Delivery Ledger.',
        'It sends an automated reply to every WhatsApp sender asking for an invoice.',
      ],
      correctIndex: 1,
      explanation:
        'Cross-referencing ward + topic against actual project completion records creates verified treatment vs. control cohorts without manual spreadsheet editing.',
    },
  },
  {
    id: 'ch-03-lightgbm-predictive-engine',
    number: 'Chapter 03',
    title: 'Trainable Histogram Leaf-Wise LightGBM Predictive Modeling',
    subtitle: 'Inside the In-Browser Gradient Boosted Trees Running Real Holdout Validation',
    targetModuleKey: 'trajectory',
    targetModuleLabel: '02. Winning Hearts & Forecast',
    technologies: [
      'HistogramLightGBM Engine',
      '16-Bin Quantile Sketching',
      'Newton-Raphson Gradients & Hessians',
      '80/20 Validation Split',
    ],
    readingMinutes: 5,
    interactiveLab: 'lightgbm_gain',
    executiveHook:
      'Large language models never compute your vote forecasts—genuine gradient-boosted decision trees train directly on your records in milliseconds with auditable holdout metrics.',
    sections: [
      {
        heading: '3.1 Why Gradient-Boosted Decision Trees Beat Guesswork and LLMs on Tabular Polling',
        paragraphs: [
          'Politicians frequently ask whether an AI chat model is guessing the percentage numbers displayed on a dashboard. In ImaraTrack CivicPulse, generative language models perform zero numerical estimation. Every approval probability, propensity score, treatment residual, and 90-day trajectory projection is computed mathematically by custom Histogram Leaf-Wise Gradient Boosted Decision Trees (HistogramLightGBM) compiled directly in TypeScript and accelerated over flat Float64Array buffers.',
          'Unlike simple linear regression, which assumes a single straight-line relationship across all wards, gradient-boosted trees capture sharp non-linear interactions: for instance, how an unstocked clinic hurts parent support twice as steeply in high-elasticity peri-urban swing wards compared with rural strongholds, or how vernacular radio sarcasm flips apparent support only in specific channels.',
          'First, each continuous feature across the 11-column voter feature matrix—including service exposure, ward baseline support, swing elasticity, health or water sector flags, channel sarcasm exposure, demographic flags, timeline offset, channel reliability, and demographic survey weight—is quantized into 16 rank-ordered histogram bins. Binning turns tens of thousands of candidate thresholds into fast integer lookups, cutting tree split scan complexity dramatically so retraining 24,000+ records completes interactively in browser memory.',
        ],
      },
      {
        heading: '3.2 Leaf-Wise Tree Growth, L2 Regularization, and Three-Model Architecture',
        paragraphs: [
          'Traditional decision tree engines grow level-by-level, wasting capacity splitting low-variance branches. Following LightGBM’s leaf-wise architecture, our trainer maintains a priority list of active leaf nodes and expands exclusively whichever single leaf yields the highest second-order Newton gain above a strict minimum gain threshold. Every candidate split balances the sum of squared gradients against sum of Hessians plus L2 lambda regularization, preventing overfitting on sparse ward subgroups.',
          'Three distinct LightGBM models train on an 80/20 stratified holdout split whenever data updates. Model 1 is a binary log-loss Outcome Classifier learning support probability P(Support = 1 | Features, Treatment). Model 2 is a Propensity Classifier excluding the treatment indicator to predict which wards and citizens were most likely to receive projects in the first place. Model 3 is an L2 Squared-Error Trajectory Regressor fit across time-bucketed ward observations to project forward +30, +60, and +90 day vote trajectories alongside residual RMSE.',
          'Holdout metrics—ROC-AUC, Binary LogLoss, Brier Calibration Score, Regression R², and Gain-Weighted Feature Importances—are computed strictly on the unseen 20 percent validation fold rather than memorized training data.',
        ],
        formulaOrSpec: {
          label: 'Newton Split Gain & Optimal Leaf Weight',
          expression: 'Gain = 0.5 * [ G_L^2/(H_L + λ) + G_R^2/(H_R + λ) - (G_L+G_R)^2/(H_L+H_R+λ) ]',
          plainEnglish:
            'A tree only splits a voter group into two sub-branches when dividing them reduces prediction error by more than the complexity penalty, guaranteeing clean generalization on unseen wards.',
        },
        keyTakeaway:
          'Because every prediction comes from quantile-binned LightGBM trees validated on a 20% unseen holdout split, campaign teams can adjust tree depth and learning rate and verify AUC before trusting any forecast.',
      },
    ],
    checklist: [
      'Inspect holdout ROC-AUC and LogLoss in Module 02 after changing cleaning rules or uploading new constituency records.',
      'Use Feature Gain rankings to confirm whether actual project delivery outranks static ward baseline.',
      'Avoid excessive maxLeaves on small datasets (<500 records) so trees do not overfit noise.',
    ],
    quiz: {
      question:
        'Why does ImaraTrack separate training (80%) and validation (20%) records when computing ROC-AUC and R²?',
      options: [
        'To reduce browser memory usage by discarding 20% of voter messages.',
        'To ensure accuracy metrics reflect how well LightGBM predicts unseen voters rather than memorizing training rows.',
        'Because LightGBM requires an even multiple of 80 trees.',
      ],
      correctIndex: 1,
      explanation:
        'Out-of-sample holdout validation proves the model actually learns durable voter patterns instead of overfitting noise.',
    },
  },
  {
    id: 'ch-04-causal-ai-dml-allocator',
    number: 'Chapter 04',
    title: 'Causal Econometrics: Proving Which Services Win Votes Per Shilling',
    subtitle: 'Double/Debiased Machine Learning (DML-DiD) and Discretionary Budget Optimization',
    targetModuleKey: 'causal',
    targetModuleLabel: '03. Service ROI & Budget',
    technologies: [
      'Double/Debiased ML (DML)',
      'Frisch-Waugh-Lovell Orthogonalization',
      'Propensity Residualization',
      'Marginal ROI Knapsack Allocator',
    ],
    readingMinutes: 4,
    interactiveLab: 'dml_causal',
    executiveHook:
      'Never confuse friendly wards with effective projects: Double Machine Learning strips baseline ward wealth and bias to measure true net votes gained per KES 10 million.',
    sections: [
      {
        heading: '4.1 The Confounding Trap in Public Service Evaluation',
        paragraphs: [
          'Imagine an administration builds tarmac feeder roads largely inside supportive urban wards that already loved the governor at 65 percent, while placing water kiosks slowly in lagging arid wards sitting at 41 percent. Comparing raw approval directly makes tarmac look wildly popular while water looks ineffective—even if stalled urban commuters barely moved their vote whereas thirsty rural households swung dramatically by +12 percentage points once a solar borehole opened.',
          'To discover which services genuinely win hearts and minds, a campaign cannot rely on raw treated-minus-control correlations. We need counterfactual causality: comparing voters who received a working service against statistically matched twins sharing the exact same baseline ward sentiment, swing elasticity, channel trust, and demographic profile.',
        ],
      },
      {
        heading: '4.2 Orthogonalized Holdout Residuals and Vote-Yield Budget Allocation',
        paragraphs: [
          'ImaraTrack implements Chernozhukov’s Double/Debiased Machine Learning (DML) directly on top of the holdout LightGBM nuisances. On the validation fold, we obtain two orthogonal residuals for every voter record. First is the outcome residual: true support minus predicted baseline support ignoring treatment. Second is the treatment residual: actual project exposure minus predicted propensity to receive that project given confounding factors.',
          'Regressing outcome residuals against treatment residuals inside each service sector removes confounding selection bias mathematically via the Frisch-Waugh-Lovell theorem. Each sector emerges with an unbiased Conditional Average Treatment Effect (CATE vote lift in percentage points), standard error bounds, p-value statistical significance, and **Net Votes Won per KES 10 Million** computed against real ward unit delivery costs.',
          'Module 03 then turns causal ROI directly into discretionary budget allocation. Using ward population size and swing elasticity alongside diminishing-returns curves, the interactive budget optimizer lets leaders compare equal splits against targeted swing-ward weighting on essential sectors such as dispensary drugs, boreholes, and bursaries.',
        ],
        formulaOrSpec: {
          label: 'DML Causal Treatment Estimator (θ_CATE)',
          expression: 'θ_sector = Σ[(Y_i - m0(X_i)) · (T_i - e(X_i))] / Σ[(T_i - e(X_i))^2]',
          plainEnglish:
            'By correlating only the surprise in voter support with the surprise in project delivery after removing confounding expectations, DML isolates real causal persuasion.',
        },
        keyTakeaway:
          'DML shifts budget planning from guesswork and loud lobbying toward auditable, shilling-for-shilling vote returns backed by statistical confidence intervals.',
      },
    ],
    checklist: [
      'Rank infrastructure vs. recurrent delivery (such as clinic drugs) by Votes per KES 10M, not headline contract value.',
      'Check p-values (<0.05) and 95% confidence bounds before scaling a sector budget.',
      'Model budget shifts across high-elasticity swing wards where uncommitted voters actually decide margins.',
    ],
    quiz: {
      question:
        'Why does Double Machine Learning subtract predicted propensity e(X) from treatment exposure T?',
      options: [
        'To hide which wards received funding from campaign coordinators.',
        'To strip predictable ward wealth and baseline favoritism so only quasi-random delivery differences measure true causal lift.',
        'To convert Kenyan Shillings into US Dollars.',
      ],
      correctIndex: 1,
      explanation:
        'Removing the predictable component of project placement eliminates selection bias, isolating the pure causal impact of delivering the service.',
    },
  },
  {
    id: 'ch-05-deep-mrp-subgroup-splits',
    number: 'Chapter 05',
    title: 'Post-Stratification (MRP) and Demographic Subgroup Disaggregation',
    subtitle: 'Preventing Vocal Echo Chambers from Masking Silent Swing Blocs',
    targetModuleKey: 'speech',
    targetModuleLabel: '05. Voter Voice & Priorities',
    technologies: [
      'Multilevel Post-Stratification (MRP)',
      'IEBC Demographic Cell Weighting',
      'Subgroup Sentiment Polarity',
      'Conformal Uncertainty Bounds',
    ],
    readingMinutes: 4,
    interactiveLab: 'mrp_segments',
    executiveHook:
      'An unrepresentative SMS sample is dangerous until weighted to the true census and voter register structure of each ward.',
    sections: [
      {
        heading: '5.1 How Post-Stratification Balances Loud vs. Quiet Constituents',
        paragraphs: [
          'Even after removing bots, organic feedback skews heavily toward whoever happened to own a smartphone, listen to morning radio, or attend a market baraza. Multilevel Regression and Post-Stratification (MRP) resolves this mismatch by uniting two steps: predictive modeling of subgroup behavior and demographic re-weighting to the real electorate.',
          'First, our trained LightGBM outcome classifier predicts expected support across every intersection of ward characteristics, demographic cell, and service exposure status. Second, rather than simply averaging incoming poll respondents equally, ImaraTrack re-weights each cell by its registered voter population shares from the IEBC ward baseline and KNBS census structure—such as Parents & Clinic Visitors (34%), Market Traders (28%), Youth & Boda Riders (22%), and Peri-Urban Households (16%).',
          'Consequently, if Youth & Boda Riders flooded a constituency chat channel with 60 percent of all messages during a single week, their voice remains clearly visible inside their segment chart without distorting total constituency vote projections out of proportion to their actual share of ballot cast.',
        ],
      },
      {
        heading: '5.2 Subgroup Polarization and Aspect-Based Pairing',
        paragraphs: [
          'Alongside MRP ward totals, Module 05 pairs every complaint and compliment directly to the service aspect mentioned—such as maternal ward staffing, drug shelves, culvert drainage, or bursary verification—segmented cleanly by voter identity. Whenever one voter group scores strongly positive while another group in the same ward turns negative, the system flags a hidden demographic split.',
          'Critically, low-sample wards never masquerade as precise certainties. Conformal prediction intervals widen automatically wherever valid sample sizes drop below threshold or disagreement spikes, showing planners honestly when to dispatch extra KoboCollect canvassers before committing capital.',
        ],
        formulaOrSpec: {
          label: 'Post-Stratified Ward Approval Estimate',
          expression: 'MRP_ward = Σ_d w_d * P_LightGBM(Support = 1 | ward, demographic_d, delivery_rate)',
          plainEnglish:
            'Each demographic voter segment contributes to the final ward score strictly in proportion to its verified size on the voter register.',
        },
        keyTakeaway:
          'MRP gives campaigns realistic ballot-box projections while subgroup disaggregation reveals exactly which voter groups require targeted intervention.',
      },
    ],
    checklist: [
      'Compare Raw Unweighted Approval vs. MRP-Weighted Approval to spot echo-chamber exaggeration.',
      'Check subgroup rows in every target ward before assuming a project benefits everyone equally.',
      'Deploy field canvassers wherever Conformal confidence intervals remain wide.',
    ],
    quiz: {
      question:
        'What problem does Multilevel Post-Stratification (MRP) solve in daily constituency SMS and WhatsApp tracking?',
      options: [
        'It translates Kikuyu audio files into PDF reports.',
        'It re-weights skewed feedback channels to match actual registered voter demographic proportions in every ward.',
        'It automatically blocks duplicate SMS messages from the same phone.',
      ],
      correctIndex: 1,
      explanation:
        'MRP prevents active online subgroups from distorting projections away from true ballot-box demographics.',
    },
  },
  {
    id: 'ch-06-trainable-nlp-speech-mandate',
    number: 'Chapter 06',
    title: 'Trainable Civic NLP, Sarcasm Reversal, and Statutory Mandate Auditing',
    subtitle: 'Decoding Swahili, Sheng, Sarcastic Praise, and Constitutional Ownership',
    targetModuleKey: 'mandate',
    targetModuleLabel: '04. Credit & Mandate Audit',
    technologies: [
      'Multinomial Naive Bayes (TF-IDF N-Grams)',
      'Sarcasm Polarity Reversal',
      'Statutory Knowledge Rules',
      'Code-Switched Keyword Extraction',
    ],
    readingMinutes: 4,
    interactiveLab: 'nlp_tester',
    executiveHook:
      'Words alone deceive: trainable n-gram classifiers and sarcasm checks separate sincere applause from biting ridicule and expose opponents claiming false project credit.',
    sections: [
      {
        heading: '6.1 Live-Trained Multinomial N-Gram Classifiers for Civic Sentiment and Mandate',
        paragraphs: [
          'Every time ImaraTrack ingests a constituency corpus, it does not merely scan static hardcoded dictionaries. Our in-browser NLP engine trains two fresh Multinomial Naive Bayes models directly on labeled unigrams and bigrams from your active corpus: one classifier predicting true civic sentiment polarity and a second three-class classifier separating NG-CDF, County Executive, and National/KeRRA legal mandates.',
          'Training computes smooth TF-IDF log-likelihood ratios across thousands of scrubbed excerpts. Words and short phrases such as "bursary", "form four", "classroom", or "cdf" accumulate sharp positive log-odds toward NG-CDF ownership, whereas "antibiotics", "dispensary shelves", "market stalls", or "borehole kiosk" weigh overwhelmingly toward County Executive mandates, and "highway" or "kerra bridge" indicate National roads.',
          'Holdout NLP accuracy and top weighted discriminative tokens appear live inside Module 04 and inside the interactive sandbox in this guide, allowing campaign analysts to inspect the exact phrase weights driving every classification.',
        ],
      },
      {
        heading: '6.2 Prosodic & Contextual Sarcasm Inversion Plus Credit-Hijacking Audits',
        paragraphs: [
          'East African political discourse is rich with ironic praise—phrases like "Asante sana" followed by descriptions of mud roads, empty medicine shelves, or perpetual darkness at solar streetlights. When sarcasm probability crosses 0.60, raw literal polarity flips sign and compresses toward dissatisfaction so false compliments never pad ward optimism.',
          'Simultaneously, Module 04 cross-references the entity blamed or credited in citizen speech against true constitutional mandate under Kenya’s Fourth Schedule and the NG-CDF Act. Whenever rival politicians claim credit for another office’s bursary or tarmac, or citizens wrongly blame an MP for a county clinic failure, the system logs an Attribution Mismatch Risk alongside ready-to-deploy town-hall clarification scripts.',
        ],
        formulaOrSpec: {
          label: 'Multinomial Log-Odds Text Score',
          expression: 'Score(class c | doc) = log P(c) + Σ_{t ∈ n-grams} count(t) · log[(tf_{t,c} + α) / (Σ tf_{c} + α|V|)]',
          plainEnglish:
            'Every unigram and two-word phrase votes mathematically for a mandate and sentiment class based on how strongly it appeared in clean training examples.',
        },
        keyTakeaway:
          'Combining trainable n-gram classifiers with sarcasm flipping and constitutional attribution turns messy bilingual citizen text into clear communication strategy.',
      },
    ],
    checklist: [
      'Audit high-mismatch sectors in Module 04 before launching weekly radio talking points.',
      'Re-read verbatim sarcasm flips in local radio logs to spot simmering local humor turned sour.',
      'Arm ward coordinators with factual funding receipts whenever opponents hijack credit.',
    ],
    quiz: {
      question:
        'Under Kenya’s statutory framework audited in Module 04, which office legally owns secondary school bursaries and classroom construction vs. dispensary medicine supply?',
      options: [
        'County Executives own secondary bursaries, while NG-CDF stocks county clinics.',
        'NG-CDF funds national primary/secondary school classrooms and bursaries; County Executives fund public dispensaries, drug supplies, and county feeder roads.',
        'KeRRA manages both clinic drugs and secondary school fees.',
      ],
      correctIndex: 1,
      explanation:
        'Accurate statutory disambiguation prevents false blame from sinking campaign approval and exposes rival credit-hijacking.',
    },
  },
  {
    id: 'ch-07-integrity-bots-vision-audit',
    number: 'Chapter 07',
    title: 'Troll Farm Neutralization and Visual Project Proof Auditing',
    subtitle: 'Quarantining Copy-Paste Bot Blasts and Checking Physical Delivery Before Campaigning',
    targetModuleKey: 'integrity',
    targetModuleLabel: '06. Bot & Attack Filter',
    technologies: [
      'MinHash LSH Duplicate Clustering',
      'Cross-Feed Burst Quarantine',
      'Temporal Anomaly Screening',
      'Gemini Vision Field & Satellite Audit',
    ],
    readingMinutes: 4,
    interactiveLab: 'bot_lsh',
    executiveHook:
      'Coordinated digital noise and unbuilt contractor promises share one weakness: both collapse immediately under structural verification.',
    sections: [
      {
        heading: '7.1 Neutralizing Coordinated Bot Rings with Shingled LSH Fingerprints',
        paragraphs: [
          'During Kenyan campaign seasons, coordinated troll operations repeatedly blast identical slogans or slightly reworded smear scripts across dozens of local WhatsApp groups within narrow nighttime windows. Counting each pasted forward as an independent voter opinion hands digital strategists total control over your perception dashboard.',
          'ImaraTrack’s integrity filter generates normalized text shingles and cross-feed similarity hashes across ingested channels. When matching messages cluster tightly in time across multiple forwarded sources, the engine assigns an LSH quarantine cluster tag and excludes those rows when "Bot & Attack Neutralization" is enabled.',
          'Rather than silently deleting bot attacks, Module 06 displays raw vs. organic approval side by side, exposes the exact repeated scripts, and shows which wards suffered the sharpest artificial manipulation—giving principals calm confidence to ignore noise and avoid reactive panic.',
        ],
      },
      {
        heading: '7.2 Physical Site & Satellite Auditing Before Taking Credit Publicly',
        paragraphs: [
          'Equally damaging as troll bots is publicly celebrating a contractor milestone that voters know is broken on the ground. Before an officeholder goes on radio or holds a baraza praising a newly funded market road, borehole, or clinic maternity wing, Module 07 supports visual verification against coordinator smartphone photos and satellite before-and-after pairs.',
          'Using Gemini Vision multimodal inspection or structured checklist verification, ImaraTrack evaluates visible tarmac completion percentages, roof structure coverage, or open clinic medicine shelves against contractor payment claims—surfacing defect or stockout flags early so teams fix physical bottlenecks before turning up the megaphone.',
        ],
        formulaOrSpec: {
          label: 'Troll Distortion Gap',
          expression: 'Manipulation Skew = Approval(Organic Voters) - Approval(All Raw Messages Including Bots)',
          plainEnglish:
            'Seeing both raw and clean approval simultaneously proves visually how much artificial negativity or fake praise came solely from coordinated copy-paste scripts.',
        },
        keyTakeaway:
          'Never campaign on an unverified site or panic over an overnight bot spike—verify physical assets visually and isolate copy-paste rings mathematically.',
      },
    ],
    checklist: [
      'Toggle Bot Neutralization on and off in Module 06 whenever sudden negative swings appear overnight.',
      'Export flagged copy-paste scripts as evidence for ward communication leads.',
      'Run site-photo verification on dispensary drug stockouts before scheduling ward tours.',
    ],
    quiz: {
      question:
        'Why should campaigns inspect both Raw Approval and Troll-Adjusted Approval rather than deleting bot logs blindly?',
      options: [
        'Because seeing the gap exposes which wards opponents are actively targeting with fake scripts while keeping strategy grounded strictly in real voters.',
        'Because bot accounts still vote at IEBC polling stations.',
        'Because Firestore cannot delete documents.',
      ],
      correctIndex: 0,
      explanation:
        'Keeping flagged bots in an isolated audit view exposes rival disinformation tactics without contaminating LightGBM forecasts or causal estimates.',
    },
  },
  {
    id: 'ch-08-dual-synthesis-live-architecture',
    number: 'Chapter 08',
    title: 'Full-Stack Cloud Architecture, Live Firestore Sync, and Dual-Mode Briefings',
    subtitle: 'Connecting Real-Time Analytics, Zero-Trust Database Rules, and Dual Executive Engines',
    targetModuleKey: 'live',
    targetModuleLabel: '00. Live Analytics & DB',
    technologies: [
      'React 19 + TypeScript + Tailwind v4',
      'Firebase Firestore (onSnapshot)',
      'Eight-Pillar Security Rules',
      'Express + Gemini 4 Hydrogen Structured API',
    ],
    readingMinutes: 4,
    interactiveLab: 'dual_synthesis',
    executiveHook:
      'Clean math needs resilient engineering: real-time Firestore sync keeps ward operations live daily, while dual local/cloud synthesis guarantees tactical orders never stall.',
    sections: [
      {
        heading: '8.1 Local LightGBM Synthesis vs. Structured Gemini Cloud Briefings',
        paragraphs: [
          'Every campaign environment fluctuates between reliable office broadband and spotty upcountry mobile reception. ImaraTrack therefore operates two complementary briefing modes fed by the identical quantitative pipeline. In Local LightGBM Mode, deterministic executive orders compile in zero milliseconds inside browser memory straight from fitted tree gains, top causal sector ROI rankings, ward swing gaps, and attribution risk alerts.',
          'When broadband is available and teams switch to Gemini Cloud Mode, the browser posts strictly scrubbed numerical telemetry and ward summaries—never raw phone numbers or voter identities—to a server-side Express route (/api/briefing). Gemini 4 Hydrogen processes that snapshot under a strict JSON responseSchema and returns crisp plain-English cabinet briefings ready to share and automatically archived to Firestore.',
        ],
      },
      {
        heading: '8.2 Real-Time Firebase Firestore Sync and Eight-Pillar Security Rules',
        paragraphs: [
          'For continuous daily tracking on a zero-cost Spark foundation, ImaraTrack persists workspaces, scrubbed live voter observations, daily LightGBM checkpoints, and archived briefings inside Firebase Firestore using live onSnapshot listeners. When coordinators save an observation in Module 00 or merge a KoboCollect batch upload, every chart, filter, and prediction refreshes automatically without page reloads.',
          'Security enforces a zero-trust Eight-Pillar architecture audited by the Firebase Security Rules ESLint plugin. Every collection blocks anonymous reads and writes globally, mandates Google authentication with verified email ownership matching ownerUid, bounds string and array sizes against resource exhaustion, validates ISO dates and status enums, locks verified or quarantined observations against silent tampering, and relies strictly on server timestamps.',
          'Combined, React 19, Vite, Express, Float64Array LightGBM trees, DML econometrics, trainable NLP, and live Firestore persistence transform disjointed constituency chatter into an auditable electoral compass.',
        ],
        formulaOrSpec: {
          label: 'Zero-Trust Access Gate (Firestore Rules)',
          expression: 'allow access: if isSignedIn() && email_verified && isValidId() && isValidSchema() && ownerUid == auth.uid',
          plainEnglish:
            'Every single database document check requires verified sign-in, schema bounds validation, server timestamps, and strict document ownership.',
        },
        keyTakeaway:
          'You now have the full architecture: standardized field collection -> hygiene & privacy scrubbing -> LightGBM & DML causal scoring -> real-time Firestore tracking -> clear daily executive orders.',
      },
    ],
    checklist: [
      'Sign in with verified Google Auth inside 00. Live Analytics & DB to turn on real-time cloud persistence.',
      'Save one Daily Snapshot after reviewing each day’s updated field feed for longitudinal comparisons.',
      'Use Local LightGBM Mode anytime in low-connectivity wards, and Gemini Cloud Mode for executive cabinet memos.',
    ],
    quiz: {
      question:
        'What data is transmitted to the server-side Gemini API when generating a Cloud Tactical Briefing?',
      options: [
        'Raw voter phone numbers and full uncleaned WhatsApp exports.',
        'Only scrubbed numerical LightGBM/DML aggregates, sector ROI metrics, and anonymized ward risk summaries.',
        'Your private Firebase database credentials.',
      ],
      correctIndex: 1,
      explanation:
        'PII stays completely isolated client-side; only clean statistical aggregates reach the server-side synthesis endpoint.',
    },
  },
];
