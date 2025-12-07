import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const createPanelSchema = z.object({
  imageUrl: z.string().url(),
  imageWidth: z.number().int().positive(),
  imageHeight: z.number().int().positive(),
  order: z.number().int().min(0).optional(),
  duration: z.number().positive().default(5),
});

const reorderPanelsSchema = z.object({
  panelIds: z.array(z.string()),
});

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

// GET /api/projects/[projectId]/panels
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

    const panels = await prisma.panel.findMany({
      where: { projectId },
      orderBy: { order: 'asc' },
      include: {
        dialogues: {
          orderBy: { order: 'asc' },
          include: {
            character: {
              select: { id: true, name: true, color: true },
            },
          },
        },
      },
    });

    return NextResponse.json(panels);
  } catch (error) {
    console.error('Error fetching panels:', error);
    return NextResponse.json(
      { error: '패널을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST /api/projects/[projectId]/panels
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
        { error: '패널을 추가할 권한이 없습니다.' },
        { status: 403 }
      );
    }

    const body = await request.json();

    // Handle bulk upload
    if (Array.isArray(body)) {
      const panels = body.map((p, index) => {
        const result = createPanelSchema.safeParse(p);
        if (!result.success) {
          throw new Error(`패널 ${index + 1}: ${result.error.errors[0].message}`);
        }
        return result.data;
      });

      // Get current max order
      const maxOrder = await prisma.panel.aggregate({
        where: { projectId },
        _max: { order: true },
      });

      const startOrder = (maxOrder._max.order ?? -1) + 1;

      const createdPanels = await prisma.$transaction(
        panels.map((panel, index) =>
          prisma.panel.create({
            data: {
              ...panel,
              order: panel.order ?? startOrder + index,
              projectId,
            },
          })
        )
      );

      return NextResponse.json(createdPanels, { status: 201 });
    }

    // Single panel upload
    const result = createPanelSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    // Get next order
    let order = result.data.order;
    if (order === undefined) {
      const maxOrder = await prisma.panel.aggregate({
        where: { projectId },
        _max: { order: true },
      });
      order = (maxOrder._max.order ?? -1) + 1;
    }

    const panel = await prisma.panel.create({
      data: {
        ...result.data,
        order,
        projectId,
      },
    });

    return NextResponse.json(panel, { status: 201 });
  } catch (error) {
    console.error('Error creating panel:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '패널 생성에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// PUT /api/projects/[projectId]/panels - Reorder panels
export async function PUT(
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
        { error: '패널을 수정할 권한이 없습니다.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const result = reorderPanelsSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { panelIds } = result.data;

    // Update all panel orders in a transaction
    await prisma.$transaction(
      panelIds.map((id, index) =>
        prisma.panel.update({
          where: { id, projectId },
          data: { order: index },
        })
      )
    );

    // Recalculate start times
    const panels = await prisma.panel.findMany({
      where: { projectId },
      orderBy: { order: 'asc' },
      select: { id: true, duration: true },
    });

    let startTime = 0;
    await prisma.$transaction(
      panels.map((panel) => {
        const update = prisma.panel.update({
          where: { id: panel.id },
          data: { startTime },
        });
        startTime += panel.duration;
        return update;
      })
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error reordering panels:', error);
    return NextResponse.json(
      { error: '패널 순서 변경에 실패했습니다.' },
      { status: 500 }
    );
  }
}
