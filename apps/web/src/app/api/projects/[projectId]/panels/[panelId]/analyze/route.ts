import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

// POST /api/projects/[projectId]/panels/[panelId]/analyze
// Analyze panel using Gemini Vision AI
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; panelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId, panelId } = await params;

    // Check panel access
    const panel = await prisma.panel.findFirst({
      where: {
        id: panelId,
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
      include: {
        project: {
          select: { language: true, genre: true },
        },
      },
    });

    if (!panel) {
      return NextResponse.json(
        { error: '패널을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // Check user credits
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { credits: true },
    });

    if (!user || user.credits < 1) {
      return NextResponse.json(
        { error: '크레딧이 부족합니다.' },
        { status: 402 }
      );
    }

    // Call Gemini Vision API
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'AI 분석 서비스가 설정되지 않았습니다.' },
        { status: 503 }
      );
    }

    const prompt = `
당신은 웹툰 패널 분석 전문가입니다. 이 웹툰 패널 이미지를 분석해주세요.

다음 정보를 JSON 형식으로 추출해주세요:

1. dialogues: 말풍선에 있는 모든 대사 목록
   - text: 대사 텍스트
   - emotion: 감정 (NEUTRAL, HAPPY, SAD, ANGRY, SURPRISED, FEAR, ROMANTIC, TENSE, EXCITED, CONFUSED)
   - speakerDescription: 화자 설명 (외모, 위치 등)
   - position: { x, y, width, height } - 말풍선 위치 (0-1 비율)

2. characters: 등장 캐릭터 목록
   - name: 임시 이름 (캐릭터1, 캐릭터2 등)
   - description: 외모 설명
   - position: { x, y, width, height } - 캐릭터 위치 (0-1 비율)
   - estimatedGender: 추정 성별 (MALE, FEMALE, UNKNOWN)

3. sceneAnalysis:
   - mood: 장면 분위기
   - setting: 배경 설명
   - suggestedBGM: 추천 BGM 장르
   - suggestedTransition: 추천 전환 효과

4. suggestedDuration: 추천 재생 시간 (초)

JSON 형식으로만 응답해주세요.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: 'image/jpeg',
                    data: await fetchImageAsBase64(panel.imageUrl),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      console.error('Gemini API error:', error);
      return NextResponse.json(
        { error: 'AI 분석에 실패했습니다.' },
        { status: 500 }
      );
    }

    const result = await response.json();
    const textContent = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textContent) {
      return NextResponse.json(
        { error: 'AI 응답을 파싱할 수 없습니다.' },
        { status: 500 }
      );
    }

    // Parse JSON from response
    const jsonMatch = textContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: 'AI 응답 형식이 올바르지 않습니다.' },
        { status: 500 }
      );
    }

    const analysisData = JSON.parse(jsonMatch[0]);

    // Update panel with analysis data
    await prisma.panel.update({
      where: { id: panelId },
      data: {
        analysisData,
        duration: analysisData.suggestedDuration || panel.duration,
      },
    });

    // Create dialogues from analysis
    if (analysisData.dialogues && Array.isArray(analysisData.dialogues)) {
      // Delete existing dialogues
      await prisma.dialogue.deleteMany({
        where: { panelId },
      });

      // Create new dialogues
      await prisma.dialogue.createMany({
        data: analysisData.dialogues.map((d: {
          text: string;
          emotion?: string;
          position?: { x?: number; y?: number; width?: number; height?: number };
        }, index: number) => ({
          panelId,
          order: index,
          text: d.text,
          emotion: d.emotion || 'NEUTRAL',
          x: d.position?.x,
          y: d.position?.y,
          width: d.position?.width,
          height: d.position?.height,
        })),
      });
    }

    // Create/update characters from analysis
    if (analysisData.characters && Array.isArray(analysisData.characters)) {
      for (const char of analysisData.characters) {
        // Check if character already exists with similar description
        const existingChar = await prisma.character.findFirst({
          where: {
            projectId,
            description: {
              contains: char.description?.substring(0, 20) || '',
            },
          },
        });

        if (!existingChar) {
          await prisma.character.create({
            data: {
              projectId,
              name: char.name || `캐릭터 ${Date.now()}`,
              description: char.description,
              gender: char.estimatedGender || 'UNKNOWN',
              color: generateRandomColor(),
            },
          });
        }
      }
    }

    // Deduct credit
    await prisma.user.update({
      where: { id: session.user.id },
      data: { credits: { decrement: 1 } },
    });

    // Log API usage
    await prisma.apiUsage.create({
      data: {
        userId: session.user.id,
        service: 'gemini',
        operation: 'analyze',
        credits: 1,
        projectId,
      },
    });

    // Fetch updated panel
    const updatedPanel = await prisma.panel.findUnique({
      where: { id: panelId },
      include: {
        dialogues: {
          orderBy: { order: 'asc' },
        },
      },
    });

    return NextResponse.json({
      panel: updatedPanel,
      analysis: analysisData,
    });
  } catch (error) {
    console.error('Error analyzing panel:', error);
    return NextResponse.json(
      { error: '패널 분석에 실패했습니다.' },
      { status: 500 }
    );
  }
}

async function fetchImageAsBase64(url: string): Promise<string> {
  const response = await fetch(url);
  const buffer = await response.arrayBuffer();
  return Buffer.from(buffer).toString('base64');
}

function generateRandomColor(): string {
  const colors = [
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
    '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
    '#ec4899', '#f43f5e',
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}
