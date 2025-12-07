import { PrismaClient } from '@prisma/client';
import { GeminiVisionService } from '@isw/core';
import { logger } from '../lib/logger';

const prisma = new PrismaClient();

interface AnalysisResult {
  dialogues: {
    text: string;
    speaker?: string;
    emotion?: string;
    position: { x: number; y: number; width: number; height: number };
  }[];
  characters: {
    name?: string;
    gender?: string;
    emotion?: string;
    position: { x: number; y: number; width: number; height: number };
    facePosition?: { x: number; y: number; width: number; height: number };
  }[];
  sceneDescription: string;
  mood: string;
  suggestedDuration: number;
  suggestedBgmGenre?: string;
  suggestedEffects?: string[];
}

export async function processImageAnalysis(
  panelId: string
): Promise<AnalysisResult> {
  // Fetch panel
  const panel = await prisma.panel.findUnique({
    where: { id: panelId },
    include: {
      project: {
        include: {
          user: true,
        },
      },
    },
  });

  if (!panel) {
    throw new Error('Panel not found');
  }

  logger.info('Processing image analysis', {
    panelId,
    imageUrl: panel.imageUrl,
  });

  // Initialize Gemini Vision
  const gemini = new GeminiVisionService(process.env.GOOGLE_AI_API_KEY!);

  // Analyze image
  const analysisPrompt = `
웹툰 이미지를 분석하여 다음 정보를 JSON 형식으로 추출해주세요:

1. dialogues: 이미지에 있는 모든 대사/텍스트
   - text: 대사 내용
   - speaker: 화자 추정 (캐릭터 외모로 추정)
   - emotion: 감정 (HAPPY, SAD, ANGRY, SURPRISED, FEARFUL, DISGUSTED, NEUTRAL, LOVING, EXCITED, CONFUSED 중 하나)
   - position: 대사 위치 (x, y, width, height - 0~1 비율)

2. characters: 이미지에 등장하는 캐릭터들
   - name: 캐릭터 이름 (추정 가능시)
   - gender: 성별 (MALE, FEMALE, OTHER)
   - emotion: 캐릭터 감정
   - position: 캐릭터 전체 위치 (x, y, width, height - 0~1 비율)
   - facePosition: 얼굴 위치 (x, y, width, height - 0~1 비율)

3. sceneDescription: 장면 설명 (한국어, 2-3문장)

4. mood: 전체적인 분위기 (ROMANTIC, ACTION, HORROR, COMEDY, DRAMATIC, PEACEFUL, TENSE, MYSTERIOUS 중 하나)

5. suggestedDuration: 이 장면에 적절한 영상 길이 (초 단위)

6. suggestedBgmGenre: 추천 배경음악 장르

7. suggestedEffects: 추천 효과 목록 (예: ["zoom_in", "shake", "fade"])

JSON 형식으로만 응답해주세요.
`;

  const analysisResult = await gemini.analyzeImage({
    imageUrl: panel.imageUrl,
    prompt: analysisPrompt,
    maxTokens: 2000,
  });

  // Parse JSON response
  let analysis: AnalysisResult;
  try {
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = analysisResult.text.match(/```json\n?([\s\S]*?)\n?```/) ||
                      analysisResult.text.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    analysis = JSON.parse(jsonStr);
  } catch (error) {
    logger.error('Failed to parse analysis result', {
      panelId,
      error: error instanceof Error ? error.message : 'Unknown error',
      response: analysisResult.text,
    });

    // Return default analysis
    analysis = {
      dialogues: [],
      characters: [],
      sceneDescription: '웹툰 장면',
      mood: 'NEUTRAL',
      suggestedDuration: 3,
    };
  }

  // Update panel with analysis results
  await prisma.panel.update({
    where: { id: panelId },
    data: {
      duration: analysis.suggestedDuration,
      analysisData: JSON.stringify(analysis),
    },
  });

  // Create dialogues from analysis
  for (let i = 0; i < analysis.dialogues.length; i++) {
    const dialogue = analysis.dialogues[i];

    // Find or create character
    let characterId: string | undefined;
    if (dialogue.speaker) {
      const matchingChar = analysis.characters.find(
        (c) => c.name?.toLowerCase().includes(dialogue.speaker?.toLowerCase() || '')
      );

      if (matchingChar) {
        // Check if character already exists in project
        const existingChar = await prisma.character.findFirst({
          where: {
            projectId: panel.projectId,
            name: { contains: matchingChar.name || dialogue.speaker },
          },
        });

        if (existingChar) {
          characterId = existingChar.id;
        } else {
          // Create new character
          const newChar = await prisma.character.create({
            data: {
              projectId: panel.projectId,
              name: matchingChar.name || dialogue.speaker,
              gender: matchingChar.gender as any || 'OTHER',
              voiceId: matchingChar.gender === 'FEMALE'
                ? 'ko-KR-SunHiNeural'
                : 'ko-KR-InJoonNeural',
            },
          });
          characterId = newChar.id;
        }
      }
    }

    // Create dialogue
    await prisma.dialogue.create({
      data: {
        panelId,
        characterId,
        text: dialogue.text,
        emotion: (dialogue.emotion as any) || 'NEUTRAL',
        order: i,
        duration: Math.max(1.5, dialogue.text.length * 0.08), // Estimate duration from text length
      },
    });
  }

  // Create characters that don't have dialogues
  for (const char of analysis.characters) {
    if (char.name) {
      const existingChar = await prisma.character.findFirst({
        where: {
          projectId: panel.projectId,
          name: { contains: char.name },
        },
      });

      if (!existingChar) {
        await prisma.character.create({
          data: {
            projectId: panel.projectId,
            name: char.name,
            gender: (char.gender as any) || 'OTHER',
            voiceId: char.gender === 'FEMALE'
              ? 'ko-KR-SunHiNeural'
              : 'ko-KR-InJoonNeural',
          },
        });
      }
    }
  }

  // Log API usage
  await prisma.apiUsage.create({
    data: {
      userId: panel.project.userId,
      service: 'GEMINI',
      endpoint: 'vision/analyze',
      tokensUsed: analysisResult.tokensUsed || 1000,
      cost: (analysisResult.tokensUsed || 1000) * 0.0001,
    },
  });

  logger.info('Image analysis completed', {
    panelId,
    dialoguesFound: analysis.dialogues.length,
    charactersFound: analysis.characters.length,
  });

  return analysis;
}
