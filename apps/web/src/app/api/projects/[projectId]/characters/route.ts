import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const createCharacterSchema = z.object({
  name: z.string().min(1, '이름을 입력해주세요.').max(50),
  description: z.string().max(200).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'UNKNOWN']).default('UNKNOWN'),
  voiceId: z.string().optional(),
  voiceProvider: z.enum(['edge', 'elevenlabs', 'custom']).default('edge'),
  voiceSettings: z.object({
    pitch: z.number().optional(),
    rate: z.number().optional(),
    volume: z.number().optional(),
  }).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

const updateCharacterSchema = createCharacterSchema.partial();

async function checkProjectAccess(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      team: {
        include: {
          members: {
            where: { userId },
            select: { role: true },
          },
        },
      },
    },
  });

  if (!project) return null;

  const isOwner = project.userId === userId;
  const teamMember = project.team?.members?.[0];
  const canEdit = isOwner || (teamMember && teamMember.role !== 'VIEWER');

  return { project, canEdit };
}

// GET /api/projects/[projectId]/characters
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId } = await params;
    const access = await checkProjectAccess(projectId, session.user.id);

    if (!access) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const characters = await prisma.character.findMany({
      where: { projectId },
      orderBy: { name: 'asc' },
      include: {
        customVoice: {
          select: { id: true, name: true },
        },
        _count: {
          select: { dialogues: true },
        },
      },
    });

    return NextResponse.json(characters);
  } catch (error) {
    console.error('Error fetching characters:', error);
    return NextResponse.json(
      { error: '캐릭터를 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST /api/projects/[projectId]/characters
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId } = await params;
    const access = await checkProjectAccess(projectId, session.user.id);

    if (!access) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (!access.canEdit) {
      return NextResponse.json(
        { error: '캐릭터를 추가할 권한이 없습니다.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const result = createCharacterSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    // Generate random color if not provided
    const data = result.data;
    if (!data.color) {
      data.color = generateRandomColor();
    }

    // Set default voice based on gender and language
    if (!data.voiceId && data.voiceProvider === 'edge') {
      data.voiceId = getDefaultVoice(access.project.language, data.gender);
    }

    const character = await prisma.character.create({
      data: {
        ...data,
        projectId,
      },
    });

    return NextResponse.json(character, { status: 201 });
  } catch (error) {
    console.error('Error creating character:', error);
    return NextResponse.json(
      { error: '캐릭터 생성에 실패했습니다.' },
      { status: 500 }
    );
  }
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

function getDefaultVoice(language: string, gender: string): string {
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
  return langVoices[gender] || langVoices.UNKNOWN;
}
