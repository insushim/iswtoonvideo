import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const ttsRequestSchema = z.object({
  provider: z.enum(['edge', 'elevenlabs']).default('edge'),
  voiceId: z.string().optional(),
  settings: z.object({
    pitch: z.number().min(-50).max(50).default(0),
    rate: z.number().min(-50).max(50).default(0),
    volume: z.number().min(0).max(100).default(100),
  }).optional(),
});

// POST /api/projects/[projectId]/dialogues/[dialogueId]/tts
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; dialogueId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId, dialogueId } = await params;

    // Check dialogue access
    const dialogue = await prisma.dialogue.findFirst({
      where: {
        id: dialogueId,
        panel: {
          projectId,
          project: {
            OR: [
              { userId: session.user.id },
              {
                team: {
                  members: {
                    some: { userId: session.user.id },
                  },
                },
              },
            ],
          },
        },
      },
      include: {
        character: true,
        panel: {
          select: {
            project: {
              select: { language: true },
            },
          },
        },
      },
    });

    if (!dialogue) {
      return NextResponse.json(
        { error: '대사를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const body = await request.json();
    const result = ttsRequestSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { provider, voiceId, settings } = result.data;
    const language = dialogue.panel.project.language || 'ko';

    // Check credits for paid providers
    if (provider === 'elevenlabs') {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { credits: true, plan: true },
      });

      if (!user || user.credits < 5) {
        return NextResponse.json(
          { error: 'ElevenLabs TTS를 사용하려면 크레딧이 부족합니다.' },
          { status: 402 }
        );
      }
    }

    let audioUrl: string;
    let duration: number;

    if (provider === 'edge') {
      // Use Edge TTS (free)
      const edgeResult = await generateEdgeTTS(
        dialogue.text,
        voiceId || getDefaultVoice(language, dialogue.character?.gender),
        dialogue.emotion,
        settings
      );
      audioUrl = edgeResult.audioUrl;
      duration = edgeResult.duration;
    } else {
      // Use ElevenLabs (paid)
      const elevenResult = await generateElevenLabsTTS(
        dialogue.text,
        voiceId || dialogue.character?.voiceId || 'default',
        dialogue.emotion,
        settings
      );
      audioUrl = elevenResult.audioUrl;
      duration = elevenResult.duration;

      // Deduct credits
      await prisma.user.update({
        where: { id: session.user.id },
        data: { credits: { decrement: 5 } },
      });

      // Log API usage
      await prisma.apiUsage.create({
        data: {
          userId: session.user.id,
          service: 'elevenlabs',
          operation: 'tts',
          credits: 5,
          projectId,
        },
      });
    }

    // Update dialogue with audio
    const updatedDialogue = await prisma.dialogue.update({
      where: { id: dialogueId },
      data: {
        audioUrl,
        audioDuration: duration,
      },
    });

    return NextResponse.json({
      dialogue: updatedDialogue,
      audioUrl,
      duration,
    });
  } catch (error) {
    console.error('Error generating TTS:', error);
    return NextResponse.json(
      { error: 'TTS 생성에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// Edge TTS implementation
async function generateEdgeTTS(
  text: string,
  voice: string,
  emotion: string,
  settings?: { pitch?: number; rate?: number; volume?: number }
): Promise<{ audioUrl: string; duration: number }> {
  // Apply emotion-based prosody
  const prosody = getEmotionProsody(emotion);
  const pitch = (settings?.pitch ?? 0) + prosody.pitch;
  const rate = (settings?.rate ?? 0) + prosody.rate;

  // Create SSML
  const ssml = `
    <speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR">
      <voice name="${voice}">
        <prosody pitch="${pitch >= 0 ? '+' : ''}${pitch}%" rate="${rate >= 0 ? '+' : ''}${rate}%">
          ${text}
        </prosody>
      </voice>
    </speak>
  `;

  // For now, return a placeholder
  // In production, this would call the actual Edge TTS service
  const estimatedDuration = estimateSpeechDuration(text);

  return {
    audioUrl: `/api/tts/edge?text=${encodeURIComponent(text)}&voice=${voice}&pitch=${pitch}&rate=${rate}`,
    duration: estimatedDuration,
  };
}

// ElevenLabs TTS implementation
async function generateElevenLabsTTS(
  text: string,
  voiceId: string,
  emotion: string,
  settings?: { pitch?: number; rate?: number; volume?: number }
): Promise<{ audioUrl: string; duration: number }> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error('ElevenLabs API key not configured');
  }

  const stability = emotion === 'EXCITED' || emotion === 'ANGRY' ? 0.3 : 0.5;
  const similarityBoost = 0.75;

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability,
          similarity_boost: similarityBoost,
          style: emotion === 'ROMANTIC' ? 0.8 : 0.5,
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error('ElevenLabs API error');
  }

  const audioBuffer = await response.arrayBuffer();

  // In production, upload to cloud storage
  // For now, return estimated duration
  const estimatedDuration = estimateSpeechDuration(text);

  return {
    audioUrl: `data:audio/mpeg;base64,${Buffer.from(audioBuffer).toString('base64')}`,
    duration: estimatedDuration,
  };
}

function getDefaultVoice(language: string, gender?: string | null): string {
  const voices: Record<string, Record<string, string>> = {
    ko: {
      MALE: 'ko-KR-InJoonNeural',
      FEMALE: 'ko-KR-SunHiNeural',
      UNKNOWN: 'ko-KR-SunHiNeural',
    },
    en: {
      MALE: 'en-US-GuyNeural',
      FEMALE: 'en-US-JennyNeural',
      UNKNOWN: 'en-US-JennyNeural',
    },
    ja: {
      MALE: 'ja-JP-KeitaNeural',
      FEMALE: 'ja-JP-NanamiNeural',
      UNKNOWN: 'ja-JP-NanamiNeural',
    },
    zh: {
      MALE: 'zh-CN-YunxiNeural',
      FEMALE: 'zh-CN-XiaoxiaoNeural',
      UNKNOWN: 'zh-CN-XiaoxiaoNeural',
    },
  };

  const langVoices = voices[language] || voices.ko;
  return langVoices[gender || 'UNKNOWN'] || langVoices.UNKNOWN;
}

function getEmotionProsody(emotion: string): { pitch: number; rate: number; volume: number } {
  const prosodyMap: Record<string, { pitch: number; rate: number; volume: number }> = {
    NEUTRAL: { pitch: 0, rate: 0, volume: 100 },
    HAPPY: { pitch: 10, rate: 5, volume: 105 },
    SAD: { pitch: -10, rate: -10, volume: 90 },
    ANGRY: { pitch: 5, rate: 10, volume: 115 },
    SURPRISED: { pitch: 15, rate: 15, volume: 110 },
    FEAR: { pitch: 5, rate: 20, volume: 95 },
    ROMANTIC: { pitch: -5, rate: -10, volume: 90 },
    TENSE: { pitch: 0, rate: 5, volume: 95 },
    EXCITED: { pitch: 15, rate: 15, volume: 110 },
    CONFUSED: { pitch: 5, rate: -5, volume: 95 },
  };

  return prosodyMap[emotion] || prosodyMap.NEUTRAL;
}

function estimateSpeechDuration(text: string): number {
  // Korean: ~4 chars/second
  // English: ~15 chars/second
  const koreanChars = (text.match(/[\uac00-\ud7af]/g) || []).length;
  const otherChars = text.length - koreanChars;

  const koreanDuration = koreanChars / 4;
  const otherDuration = otherChars / 15;

  return Math.max(0.5, koreanDuration + otherDuration);
}
