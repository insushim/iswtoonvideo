import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const updateProjectSchema = z.object({
  title: z.string().min(1).max(100).optional(),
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
  ]).optional(),
  language: z.string().optional(),
  status: z.enum(['DRAFT', 'PROCESSING', 'READY', 'PUBLISHED', 'ARCHIVED']).optional(),
  settings: z.record(z.unknown()).optional(),
});

async function getProjectWithAccess(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      user: {
        select: { id: true, name: true, image: true },
      },
      team: {
        include: {
          members: {
            where: { userId },
            select: { role: true },
          },
        },
      },
      panels: {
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
      },
      characters: {
        orderBy: { name: 'asc' },
      },
      bgmTracks: {
        orderBy: { startTime: 'asc' },
      },
      _count: {
        select: { panels: true, characters: true, exports: true },
      },
    },
  });

  if (!project) {
    return null;
  }

  // Check access
  const isOwner = project.userId === userId;
  const isTeamMember = project.team?.members && project.team.members.length > 0;

  if (!isOwner && !isTeamMember) {
    return null;
  }

  return {
    ...project,
    canEdit: isOwner || (project.team?.members?.[0]?.role !== 'VIEWER'),
  };
}

// GET /api/projects/[projectId]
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
    const project = await getProjectWithAccess(projectId, session.user.id);

    if (!project) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    return NextResponse.json(project);
  } catch (error) {
    console.error('Error fetching project:', error);
    return NextResponse.json(
      { error: '프로젝트를 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// PATCH /api/projects/[projectId]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId } = await params;
    const project = await getProjectWithAccess(projectId, session.user.id);

    if (!project) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (!project.canEdit) {
      return NextResponse.json(
        { error: '프로젝트를 수정할 권한이 없습니다.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const result = updateProjectSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const updateData: any = { ...result.data };
    if (result.data.settings) {
      updateData.settings = { ...(project.settings as object), ...result.data.settings };
    }

    const updatedProject = await prisma.project.update({
      where: { id: projectId },
      data: updateData,
    });

    return NextResponse.json(updatedProject);
  } catch (error) {
    console.error('Error updating project:', error);
    return NextResponse.json(
      { error: '프로젝트 수정에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/[projectId]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { projectId } = await params;

    // Only owner can delete
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { userId: true },
    });

    if (!project) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (project.userId !== session.user.id) {
      return NextResponse.json(
        { error: '프로젝트를 삭제할 권한이 없습니다.' },
        { status: 403 }
      );
    }

    await prisma.project.delete({
      where: { id: projectId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting project:', error);
    return NextResponse.json(
      { error: '프로젝트 삭제에 실패했습니다.' },
      { status: 500 }
    );
  }
}
