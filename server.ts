import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const fishAudioApiKey = process.env.FISHAUDIO_API_KEY?.trim() || '';

const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
const ttsAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const VALID_CRUISE_MODES = ['NORMAL_CRUISE', 'AUTO_CRUISE', 'PURSUIT'] as const;
const VALID_SUBSYSTEMS = [
  'AIR',
  'OIL',
  'S1',
  'S2',
  'P1_TURBO_BOOST',
  'P2_SKI_MODE',
  'P3_MICRO_JAM',
  'P4_SUPER_PURSUIT',
  'ALT',
  'OIL_PRESS',
  'OIL_TEMP',
  'EGT',
  'FUEL',
  'AUX',
  'SAT_COMM',
  'ACC',
  'RADAR',
  'MPI',
] as const;

const VALID_CAMERA_ACTIONS = [
  'OPEN_CAMERA',
  'OPEN_REAR_CAMERA',
  'OPEN_USB_CAMERA',
  'CLOSE_CAMERA',
  'SWITCH_CAMERA',
  'TAKE_PHOTO',
  'START_RECORDING',
  'STOP_RECORDING',
  'OPEN_ARCHIVE',
  'CLOSE_ARCHIVE',
] as const;

const VALID_GEMINI_VOICES = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'] as const;

const fishAudioCache = new Map<string, Buffer>();
const MAX_SERVER_AUDIO_CACHE = 24;

function cacheFishAudio(key: string, buf: Buffer) {
  if (fishAudioCache.size >= MAX_SERVER_AUDIO_CACHE) {
    const oldest = fishAudioCache.keys().next().value;
    if (oldest) fishAudioCache.delete(oldest);
  }
  fishAudioCache.set(key, buf);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/config/status', (_req, res) => {
    res.json({
      geminiConfigured: Boolean(geminiApiKey),
      fishAudioConfigured: Boolean(
        fishAudioApiKey && fishAudioApiKey !== 'MY_FISHAUDIO_API_KEY'
      ),
    });
  });

  app.post('/api/kitt/ask', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY não configurada no ambiente do servidor. Configure a chave em Settings > Secrets.',
      });
      return;
    }

    const { prompt, currentMode, telemetry, activeSubsystems } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Comando vazio.' });
      return;
    }

    const systemInstruction = `Você é K.I.T.T. (Knight Industries Two Thousand), a inteligência artificial avançada de bordo integrada a um cockpit estilo Tesla-Knight em português brasileiro.
Personalidade: cortês, preciso, leal ao motorista (Senhor Romildo / Michael), levemente irônico e técnico.
Responda em 1 a 3 frases curtas, diretas e naturais para leitura por voz (sem markdown, sem asteriscos, sem emojis).
Com base no pedido do motorista e na telemetria atual, preencha os campos de controle do veículo quando aplicável:
- requestedMode: "NORMAL_CRUISE", "AUTO_CRUISE" ou "PURSUIT" (somente se o motorista pedir para trocar o modo de condução; caso contrário null).
- toggleSubsystem: um dos IDs válidos (${VALID_SUBSYSTEMS.join(', ')}) somente se o motorista pedir para ligar/desligar/consultar um subsistema específico; caso contrário null.
- activateTurboBoost: true apenas se o motorista pedir Turbo Boost, salto ou potência máxima imediata (P1).
- cameraAction: um dos valores (${VALID_CAMERA_ACTIONS.join(', ')}) somente se o motorista pedir para abrir/fechar/trocar câmera, câmera USB, tirar foto, gravar vídeo ou abrir arquivo; caso contrário null.`;

    const contextPrompt = `Estado atual do veículo:
- Modo de condução: ${currentMode ?? 'NORMAL_CRUISE'}
- Velocidade: ${telemetry?.speedKmh ?? 68} km/h, RPM: ${telemetry?.rpm ?? 2400}, Boost: ${telemetry?.boostBar ?? 0.25} BAR
- Bateria/Célula: ${telemetry?.batteryPercent ?? 94}%, Óleo: ${telemetry?.oilTempC ?? 92} °C / ${telemetry?.oilPressPsi ?? 64} PSI, EGT: ${telemetry?.egtTempC ?? 540} °C, Cabine: ${telemetry?.cabinTempC ?? 21.5} °C
- Subsistemas iluminados: ${Array.isArray(activeSubsystems) ? activeSubsystems.join(', ') : 'padrão'}

Comando do motorista: "${prompt.trim()}"`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: contextPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: {
                type: Type.STRING,
                description: 'Resposta falada de K.I.T.T. em português brasileiro.',
              },
              requestedMode: {
                type: Type.STRING,
                nullable: true,
                description: 'NORMAL_CRUISE, AUTO_CRUISE, PURSUIT ou null',
              },
              toggleSubsystem: {
                type: Type.STRING,
                nullable: true,
                description: 'ID do subsistema a alternar/focar ou null',
              },
              activateTurboBoost: {
                type: Type.BOOLEAN,
                description: 'true para acionar descarga P1 Turbo Boost',
              },
              cameraAction: {
                type: Type.STRING,
                nullable: true,
                description: 'Ação de câmera ou arquivo solicitada, ou null',
              },
            },
            required: ['replyText', 'activateTurboBoost'],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        replyText?: string;
        requestedMode?: string | null;
        toggleSubsystem?: string | null;
        activateTurboBoost?: boolean;
        cameraAction?: string | null;
      };

      const requestedMode = VALID_CRUISE_MODES.includes(
        parsed.requestedMode as (typeof VALID_CRUISE_MODES)[number]
      )
        ? parsed.requestedMode
        : null;

      const toggleSubsystem = VALID_SUBSYSTEMS.includes(
        parsed.toggleSubsystem as (typeof VALID_SUBSYSTEMS)[number]
      )
        ? parsed.toggleSubsystem
        : null;

      const cameraAction = VALID_CAMERA_ACTIONS.includes(
        parsed.cameraAction as (typeof VALID_CAMERA_ACTIONS)[number]
      )
        ? parsed.cameraAction
        : null;

      res.json({
        replyText:
          parsed.replyText?.trim() ||
          'Sistemas sincronizados, motorista. Estou pronto para suas instruções.',
        requestedMode,
        toggleSubsystem,
        activateTurboBoost: Boolean(parsed.activateTurboBoost),
        cameraAction,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao consultar Gemini API.';
      console.error('[KITT Gemini Error]', err);
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/tts/fishaudio', async (req, res) => {
    if (!fishAudioApiKey || fishAudioApiKey === 'MY_FISHAUDIO_API_KEY') {
      res.status(503).json({
        error: 'FISHAUDIO_API_KEY não configurada no painel Secrets do AI Studio.',
      });
      return;
    }

    const { text, referenceId, model } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texto vazio para síntese.' });
      return;
    }

    const cleanModel =
      typeof model === 'string' && model.trim() ? model.trim() : 's3-pro';
    const cleanRef =
      typeof referenceId === 'string' && referenceId.trim()
        ? referenceId.trim()
        : undefined;
    const cacheKey = `${cleanModel}|${cleanRef ?? ''}|${text.trim()}`;

    const cached = fishAudioCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.send(cached);
      return;
    }

    try {
      const upstream = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${fishAudioApiKey}`,
          'Content-Type': 'application/json',
          model: cleanModel,
        },
        body: JSON.stringify({
          text: text.trim(),
          reference_id: cleanRef,
          format: 'mp3',
        }),
      });

      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        res.status(upstream.status).json({
          error: errText.slice(0, 160) || `FishAudio HTTP ${upstream.status}`,
        });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length === 0) {
        res.status(502).json({ error: 'FishAudio retornou áudio vazio.' });
        return;
      }

      cacheFishAudio(cacheKey, buf);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.send(buf);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Falha de rede ao conectar ao FishAudio.';
      console.error('[FishAudio Proxy Error]', err);
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/tts/gemini', async (req, res) => {
    if (!ttsAi) {
      res.status(503).json({
        error: 'GEMINI_API_KEY não configurada para Gemini TTS.',
      });
      return;
    }

    const { text, voiceName } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texto vazio para síntese.' });
      return;
    }

    const chosenVoice = VALID_GEMINI_VOICES.includes(
      voiceName as (typeof VALID_GEMINI_VOICES)[number]
    )
      ? voiceName
      : 'Charon';

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style:
                    'Calm, articulate, authoritative Knight Rider AI vehicle onboard computer in Brazilian Portuguese',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Gemini TTS não retornou dados de áudio.' });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      res.setHeader('Content-Type', 'audio/wav');
      res.send(wavBuffer);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao sintetizar áudio com Gemini TTS.';
      console.error('[Gemini TTS Error]', err);
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Knight AI Cockpit listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
