import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const updatePanelSchema = z.object({
  duration: z.number().positive().optional(),
  kenBurns: z.object({
    startScale: z.number(),
    endScale: z.number(),
    startX: z.number(),
    startY: z.number(),
    endX: z.number(),
    endY: z.number(),
  }).optional(),
  transition: z.string().optional(),
  colorGrade: z.record(z.unknown()).optional(),
  expandedUrl: z.string().url().optional(),
});

async function checkPanelAccess(projectId: string, panelId: string, userId: string) {
  const panel = await prisma.panel.findFirst({
    where: {
      id: panelId,
      projectId,
    },
    include: {
      project: {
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
      },
    },
  });

  if (!panel) return null;

  const isOwner = panel.project.userId === userId;
  const teamMember = panel.project.team?.members?.[0];
  const canEdit = isOwner || (teamMember && teamMember.role !== 'VIEWER');

  return { panel, canEdit };
}

// GET /api/projects/[projectId]/panels/[panelId]
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; panelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId, panelId } = await params;
    const access = await checkPanelAccess(projectId, panelId, session.user.id);

    if (!access) {
      return NextResponse.json(
        { error: '패널을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const panel = await prisma.panel.findUnique({
      where: { id: panelId },
      include: {
        dialogues: {
          orderBy: { order: 'asc' },
          include: {
            character: true,
          },
        },
      },
    });

    return NextResponse.json(panel);
  } catch (error) {
    console.error('Error fetching panel:', error);
    return NextResponse.json(
      { error: '패널을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// PATCH /api/projects/[projectId]/panels/[panelId]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; panelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId, panelId } = await params;
    const access = await checkPanelAccess(projectId, panelId, session.user.id);

    if (!access) {
      return NextResponse.json(
        { error: '패널을 찾을 수 없습니다.' },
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
    const result = updatePanelSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const updateData: any = { ...result.data };
    if (result.data.kenBurns) {
      updateData.kenBurns = result.data.kenBurns;
    }
    if (result.data.colorGrade) {
      updateData.colorGrade = result.data.colorGrade;
    }

    const updatedPanel = await prisma.panel.update({
      where: { id: panelId },
      data: updateData,
    });

    // If duration changed, recalculate start times for subsequent panels
    if (result.data.duration !== undefined) {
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
    }

    return NextResponse.json(updatedPanel);
  } catch (error) {
    console.error('Error updating panel:', error);
    return NextResponse.json(
      { error: '패널 수정에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/[projectId]/panels/[panelId]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; panelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId, panelId } = await params;
    const access = await checkPanelAccess(projectId, panelId, session.user.id);

    if (!access) {
      return NextResponse.json(
        { error: '패널을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (!access.canEdit) {
      return NextResponse.json(
        { error: '패널을 삭제할 권한이 없습니다.' },
        { status: 403 }
      );
    }

    const deletedPanel = await prisma.panel.delete({
      where: { id: panelId },
    });

    // Reorder remaining panels
    const remainingPanels = await prisma.panel.findMany({
      where: { projectId },
      orderBy: { order: 'asc' },
      select: { id: true, duration: true },
    });

    let startTime = 0;
    await prisma.$transaction(
      remainingPanels.map((panel, index) => {
        const update = prisma.panel.update({
          where: { id: panel.id },
          data: { order: index, startTime },
        });
        startTime += panel.duration;
        return update;
      })
    );

    return NextResponse.json({ success: true, deletedId: deletedPanel.id });
  } catch (error) {
    console.error('Error deleting panel:', error);
    return NextResponse.json(
      { error: '패널 삭제에 실패했습니다.' },
      { status: 500 }
    );
  }
}
