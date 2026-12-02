import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const PRESET_ASSETS: Record<string, { file: string; mimeType: string }> = {
  field_clinic_stockout: {
    file: 'field_clinic_stockout_1796216337040.jpg',
    mimeType: 'image/jpeg',
  },
  satellite_before_road: {
    file: 'satellite_before_road_1796216338172.jpg',
    mimeType: 'image/jpeg',
  },
  satellite_after_road: {
    file: 'satellite_after_road_1796216337230.jpg',
    mimeType: 'image/jpeg',
  },
};

function resolvePresetImageBase64(assetKey: string): { data: string; mimeType: string } | null {
  const entry = PRESET_ASSETS[assetKey];
  if (!entry) return null;

  const candidates = [
    path.resolve(__dirname, 'src', 'assets', 'images', entry.file),
    path.resolve(__dirname, 'dist', 'src', 'assets', 'images', entry.file),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const buffer = fs.readFileSync(candidate);
      return {
        data: buffer.toString('base64'),
        mimeType: entry.mimeType,
      };
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'imaratrack-civicpulse' });
  });

  app.post('/api/briefing', async (req, res) => {
    try {
      const { constituency, epsilonLdp, trollNeutralized, metricsSnapshot } = req.body ?? {};
      if (!constituency || !metricsSnapshot) {
        res.status(400).json({ error: 'Missing constituency or metricsSnapshot payload.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `You are the Chief Electoral & Civic Intelligence Advisor for ImaraTrack CivicPulse v3.0 in Kenya.`,
        `Analyze the scrubbed quantitative telemetry below for ${String(constituency)} and produce a concise, factual plain-English executive tactical briefing.`,
        `Privacy & Integrity Context: epsilon-LDP privacy parameter = ${String(epsilonLdp ?? 1.2)}, HTGNN Troll Neutralization active = ${Boolean(trollNeutralized)}.`,
        `Telemetry Snapshot JSON:`,
        JSON.stringify(metricsSnapshot, null, 2),
        `Ensure recommendations distinguish clearly between NG-CDF mandates (bursaries, national primary/secondary schools, security posts) and County Executive mandates (dispensary drug supply, feeder roads, water boreholes, market sheds).`,
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Produce crisp, sober, institutional civic intelligence briefings grounded strictly in the provided telemetry numbers. Never invent polling figures outside the snapshot.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'One concise executive headline under 14 words.' },
              executiveSummary: {
                type: Type.STRING,
                description: 'Plain-English 2-3 sentence tactical synthesis covering 90-day trajectory, causal lift, and troll adjustment.',
              },
              priorityActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    ward: { type: Type.STRING },
                    sector: { type: Type.STRING },
                    action: { type: Type.STRING },
                    projectedLiftPts: { type: Type.NUMBER },
                    mandateOwner: { type: Type.STRING },
                  },
                  required: ['ward', 'sector', 'action', 'projectedLiftPts', 'mandateOwner'],
                },
              },
              attributionRisks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    claim: { type: Type.STRING },
                    trueOwner: { type: Type.STRING },
                    riskLevel: { type: Type.STRING },
                    mitigation: { type: Type.STRING },
                  },
                  required: ['claim', 'trueOwner', 'riskLevel', 'mitigation'],
                },
              },
              watchFlags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['headline', 'executiveSummary', 'priorityActions', 'attributionRisks', 'watchFlags'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate tactical briefing.';
      console.error('/api/briefing error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/extract', async (req, res) => {
    try {
      const { rawText, sourceChannel } = req.body ?? {};
      if (!rawText || typeof rawText !== 'string' || rawText.trim().length < 5) {
        res.status(400).json({ error: 'Provide at least 5 characters of civic text to extract.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `Source Channel: ${String(sourceChannel ?? 'WhatsApp Civic Baraza')}`,
        `Raw Kenyan Civic Text (may contain Swahili, Sheng, English, or local nicknames):`,
        rawText.slice(0, 3000),
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are the PII-scrubbing civic NLP & Kenyan statutory mandate extraction engine for ImaraTrack CivicPulse v3.0. Redact any phone numbers or personal IDs in scrubbedText. Resolve officeholder references (e.g., Area MP / NG-CDF Patron, County Governor / Executive, National Ministry / KeRRA) and determine true legal funding ownership under Kenya Constitution 2010 Fourth Schedule and the NG-CDF Act in clear, direct English.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scrubbedText: { type: Type.STRING },
              detectedLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
              resolvedEntity: { type: Type.STRING },
              aliasUsed: { type: Type.STRING },
              fundingMandate: { type: Type.STRING },
              attributionStatus: { type: Type.STRING },
              sarcasmDetected: { type: Type.BOOLEAN },
              trueSentimentScore: { type: Type.NUMBER },
              rationale: { type: Type.STRING },
            },
            required: [
              'scrubbedText',
              'detectedLanguages',
              'resolvedEntity',
              'aliasUsed',
              'fundingMandate',
              'attributionStatus',
              'sarcasmDetected',
              'trueSentimentScore',
              'rationale',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to extract structured civic claims.';
      console.error('/api/extract error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/vision-audit', async (req, res) => {
    try {
      const { imageBase64, mimeType, presetAsset, projectClaim, ward } = req.body ?? {};

      let resolvedData: { data: string; mimeType: string } | null = null;
      if (typeof presetAsset === 'string' && presetAsset.length > 0) {
        resolvedData = resolvePresetImageBase64(presetAsset);
        if (!resolvedData) {
          res.status(400).json({ error: 'Unknown preset asset reference.' });
          return;
        }
      } else if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
        const cleaned = imageBase64.replace(/^data:[^;]+;base64,/, '');
        resolvedData = {
          data: cleaned,
          mimeType: typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
        };
      }

      if (!resolvedData) {
        res.status(400).json({ error: 'Provide either a presetAsset or an uploaded image.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: resolvedData.mimeType,
                data: resolvedData.data,
              },
            },
            {
              text: `Audit this civic infrastructure or public facility photo from ${String(ward ?? 'Target Ward')} against the official claim: "${String(projectClaim ?? 'Completed county public works milestone')}". Assess physical completion, visible stockout/defect evidence, and return structured audit findings.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are a remote-sensing and civic field-inspection vision auditor for ImaraTrack CivicPulse v3.0. Be precise, objective, and cite concrete visual evidence from the image.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assetType: { type: Type.STRING },
              verificationStatus: { type: Type.STRING },
              completionEstimatePct: { type: Type.NUMBER },
              observedEvidence: { type: Type.ARRAY, items: { type: Type.STRING } },
              stockoutOrDefectFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
              executiveRecommendation: { type: Type.STRING },
            },
            required: [
              'assetType',
              'verificationStatus',
              'completionEstimatePct',
              'observedEvidence',
              'stockoutOrDefectFlags',
              'executiveRecommendation',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to run Gemini Vision audit.';
      console.error('/api/vision-audit error:', err);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ImaraTrack CivicPulse v3.0 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
