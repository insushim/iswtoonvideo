import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const createProjectSchema = z.object({
  title: z.string().min(1, '제목을 입력해주세요.').max(100),
  description: z.string().max(500).optional(),
  genre: z.enum([
    'ROMANCE',
    'ACTION',
    'HORROR',
    'COMEDY',
    'DRAMA',
    'FANTASY',
    'THRILLER',
    'SLICE_OF_LIFE',
    'SPORTS',
    'HISTORICAL',
  ]).default('DRAMA'),
  language: z.string().default('ko'),
  teamId: z.string().optional(),
});

// GET /api/projects - List user's projects
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '12');
    const status = searchParams.get('status');
    const teamId = searchParams.get('teamId');

    const where: Record<string, unknown> = {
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
    };

    if (status) {
      where.status = status;
    }

    if (teamId) {
      where.teamId = teamId;
    }

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: { id: true, name: true, image: true },
          },
          team: {
            select: { id: true, name: true, avatarUrl: true },
          },
          panels: {
            take: 1,
            select: { imageUrl: true },
          },
          _count: {
            select: { panels: true, characters: true },
          },
        },
      }),
      prisma.project.count({ where }),
    ]);

    return NextResponse.json({
      projects,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching projects:', error);
    return NextResponse.json(
      { error: '프로젝트 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST /api/projects - Create new project
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const body = await request.json();
    const result = createProjectSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { title, description, genre, language, teamId } = result.data;

    // If teamId provided, verify user is a member
    if (teamId) {
      const membership = await prisma.teamMember.findUnique({
        where: {
          userId_teamId: {
            userId: session.user.id,
            teamId,
          },
        },
      });

      if (!membership) {
        return NextResponse.json(
          { error: '팀 멤버만 프로젝트를 생성할 수 있습니다.' },
          { status: 403 }
        );
      }
    }

    const project = await prisma.project.create({
      data: {
        title,
        description,
        genre,
        language,
        userId: session.user.id,
        teamId,
        settings: {
          autoAnalyze: true,
          autoTTS: true,
          ttsProvider: 'edge',
          enableLipSync: false,
          enableOutpainting: false,
        },
      },
      include: {
        user: {
          select: { id: true, name: true, image: true },
        },
      },
    });

    // Create analytics record
    await prisma.projectAnalytics.create({
      data: {
        projectId: project.id,
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error('Error creating project:', error);
    return NextResponse.json(
      { error: '프로젝트 생성에 실패했습니다.' },
      { status: 500 }
    );
  }
}
