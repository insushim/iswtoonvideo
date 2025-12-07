import { PrismaClient } from '@prisma/client';
import { EdgeTTSService, ElevenLabsService, TTSOptions } from '@isw/core';
import { logger } from '../lib/logger';

const prisma = new PrismaClient();

interface TTSGenerationOptions {
  provider: 'edge' | 'elevenlabs';
  voice: string;
  speed: number;
  pitch: number;
  emotion?: string;
  customVoiceId?: string;
}

export async function processTtsGeneration(
  dialogueId: string,
  options: TTSGenerationOptions
): Promise<{ audioUrl: string; duration: number }> {
  // Fetch dialogue
  const dialogue = await prisma.dialogue.findUnique({
    where: { id: dialogueId },
    include: {
      character: true,
      panel: {
        include: {
          project: {
            include: {
              user: true,
            },
          },
        },
      },
    },
  });

  if (!dialogue) {
    throw new Error('Dialogue not found');
  }

  const { text, emotion, character } = dialogue;
  const user = dialogue.panel.project.user;

  logger.info('Processing TTS generation', {
    dialogueId,
    text: text.substring(0, 50),
    provider: options.provider,
    voice: options.voice,
  });

  let audioBuffer: Buffer;
  let duration: number;

  // Map emotion to prosody settings
  const emotionProsody = getEmotionProsody(emotion || options.emotion);

  if (options.provider === 'elevenlabs') {
    // Check if user has premium plan
    if (user.plan !== 'PREMIUM' && user.plan !== 'ENTERPRISE') {
      throw new Error('ElevenLabs TTS requires Premium or Enterprise plan');
    }

    // Check credits
    const creditsNeeded = Math.ceil(text.length / 100);
    if (user.credits < creditsNeeded) {
      throw new Error('Insufficient credits for ElevenLabs TTS');
    }

    const elevenLabs = new ElevenLabsService(process.env.ELEVENLABS_API_KEY!);

    // Use custom voice if specified
    const voiceId = options.customVoiceId || options.voice;

    const result = await elevenLabs.synthesize({
      text,
      voiceId,
      modelId: 'eleven_multilingual_v2',
      stability: 0.5,
      similarityBoost: 0.75,
      style: emotionProsody.style,
      useSpeakerBoost: true,
    });

    audioBuffer = result.audio;
    duration = result.duration;

    // Deduct credits
    await prisma.user.update({
      where: { id: user.id },
      data: {
        credits: { decrement: creditsNeeded },
      },
    });

    // Log API usage
    await prisma.apiUsage.create({
      data: {
        userId: user.id,
        service: 'ELEVENLABS',
        endpoint: 'text-to-speech',
        tokensUsed: text.length,
        cost: creditsNeeded * 0.001, // Example cost per credit
      },
    });
  } else {
    // Use Edge TTS (free)
    const edgeTts = new EdgeTTSService();

    const result = await edgeTts.synthesize({
      text,
      voice: options.voice || getDefaultVoice(character?.gender),
      rate: options.speed ? `${(options.speed - 1) * 100}%` : emotionProsody.rate,
      pitch: options.pitch ? `${(options.pitch - 1) * 100}Hz` : emotionProsody.pitch,
      volume: '+0%',
    });

    audioBuffer = result.audio;
    duration = result.duration;
  }

  // Upload audio to storage
  const audioUrl = await uploadToStorage(
    audioBuffer,
    `audio/dialogues/${dialogueId}.mp3`
  );

  // Update dialogue with audio URL and duration
  await prisma.dialogue.update({
    where: { id: dialogueId },
    data: {
      audioUrl,
      duration,
    },
  });

  logger.info('TTS generation completed', {
    dialogueId,
    duration,
    audioUrl,
  });

  return { audioUrl, duration };
}

function getDefaultVoice(gender?: string): string {
  // Korean voices
  if (gender === 'FEMALE') {
    return 'ko-KR-SunHiNeural';
  }
  return 'ko-KR-InJoonNeural';
}

function getEmotionProsody(emotion?: string): {
  rate: string;
  pitch: string;
  style: number;
} {
  const prosodyMap: Record<string, { rate: string; pitch: string; style: number }> = {
    HAPPY: { rate: '+10%', pitch: '+5Hz', style: 0.8 },
    SAD: { rate: '-10%', pitch: '-5Hz', style: 0.3 },
    ANGRY: { rate: '+15%', pitch: '+10Hz', style: 0.9 },
    SURPRISED: { rate: '+20%', pitch: '+15Hz', style: 0.7 },
    FEARFUL: { rate: '+5%', pitch: '+10Hz', style: 0.4 },
    DISGUSTED: { rate: '-5%', pitch: '-3Hz', style: 0.5 },
    NEUTRAL: { rate: '+0%', pitch: '+0Hz', style: 0.5 },
    LOVING: { rate: '-5%', pitch: '+3Hz', style: 0.6 },
    EXCITED: { rate: '+25%', pitch: '+15Hz', style: 0.9 },
    CONFUSED: { rate: '-5%', pitch: '+5Hz', style: 0.4 },
  };

  return prosodyMap[emotion || 'NEUTRAL'] || prosodyMap.NEUTRAL;
}

async function uploadToStorage(buffer: Buffer, key: string): Promise<string> {
  // TODO: Implement actual storage upload (S3, GCS, etc.)
  const baseUrl = process.env.STORAGE_URL || 'https://storage.example.com';
  return `${baseUrl}/${key}`;
}
