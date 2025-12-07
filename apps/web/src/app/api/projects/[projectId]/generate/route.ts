import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const generateRequestSchema = z.object({
  quality: z.enum(['draft', 'standard', 'high']).default('standard'),
  resolution: z.enum(['720p', '1080p', '4k']).default('1080p'),
  includeSubtitles: z.boolean().default(true),
  includeBGM: z.boolean().default(true),
  enableLipSync: z.boolean().default(false),
  enableOutpainting: z.boolean().default(false),
});

// POST /api/projects/[projectId]/generate
// Start video generation job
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

    // Check project access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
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
      include: {
        panels: {
          orderBy: { order: 'asc' },
          include: {
            dialogues: {
              orderBy: { order: 'asc' },
            },
          },
        },
        bgmTracks: true,
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (project.panels.length === 0) {
      return NextResponse.json(
        { error: '패널이 없습니다. 이미지를 먼저 업로드해주세요.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const result = generateRequestSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const options = result.data;

    // Check credits for premium features
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { credits: true, plan: true },
    });

    let requiredCredits = 0;
    if (options.enableLipSync) requiredCredits += project.panels.length * 10;
    if (options.enableOutpainting) requiredCredits += project.panels.length * 5;
    if (options.quality === 'high') requiredCredits += 10;
    if (options.resolution === '4k') requiredCredits += 20;

    if (requiredCredits > 0 && (!user || user.credits < requiredCredits)) {
      return NextResponse.json(
        {
          error: `크레딧이 부족합니다. (필요: ${requiredCredits}, 보유: ${user?.credits ?? 0})`,
          requiredCredits,
          currentCredits: user?.credits ?? 0,
        },
        { status: 402 }
      );
    }

    // Create generation job
    const job = await prisma.job.create({
      data: {
        type: 'video_generation',
        payload: {
          projectId,
          userId: session.user.id,
          options,
          panelCount: project.panels.length,
        },
        priority: user?.plan === 'ENTERPRISE' ? 10 : user?.plan === 'PRO' ? 5 : 0,
      },
    });

    // Update project status
    await prisma.project.update({
      where: { id: projectId },
      data: { status: 'PROCESSING' },
    });

    // Deduct credits
    if (requiredCredits > 0) {
      await prisma.user.update({
        where: { id: session.user.id },
        data: { credits: { decrement: requiredCredits } },
      });

      await prisma.apiUsage.create({
        data: {
          userId: session.user.id,
          service: 'video_generation',
          operation: 'generate',
          credits: requiredCredits,
          projectId,
        },
      });
    }

    // In production, this would trigger the worker
    // For now, simulate progress
    simulateVideoGeneration(job.id, projectId);

    return NextResponse.json({
      jobId: job.id,
      status: 'processing',
      message: '영상 생성이 시작되었습니다.',
      estimatedTime: estimateGenerationTime(project.panels.length, options),
    });
  } catch (error) {
    console.error('Error starting generation:', error);
    return NextResponse.json(
      { error: '영상 생성 시작에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// GET /api/projects/[projectId]/generate
// Get generation status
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

    // Get latest job for this project
    const job = await prisma.job.findFirst({
      where: {
        type: 'video_generation',
        payload: {
          path: ['projectId'],
          equals: projectId,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!job) {
      return NextResponse.json({ status: 'none' });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { videoUrl: true, thumbnailUrl: true, duration: true, status: true },
    });

    return NextResponse.json({
      jobId: job.id,
      status: job.status.toLowerCase(),
      progress: job.progress,
      error: job.error,
      result: job.result,
      videoUrl: project?.videoUrl,
      thumbnailUrl: project?.thumbnailUrl,
      duration: project?.duration,
    });
  } catch (error) {
    console.error('Error getting generation status:', error);
    return NextResponse.json(
      { error: '상태 조회에 실패했습니다.' },
      { status: 500 }
    );
  }
}

function estimateGenerationTime(
  panelCount: number,
  options: { enableLipSync: boolean; enableOutpainting: boolean; quality: string }
): number {
  let seconds = panelCount * 5; // Base: 5 seconds per panel
  if (options.enableLipSync) seconds += panelCount * 30;
  if (options.enableOutpainting) seconds += panelCount * 20;
  if (options.quality === 'high') seconds *= 1.5;
  return Math.ceil(seconds);
}

// Simulate video generation (in production, this would be handled by a worker)
async function simulateVideoGeneration(jobId: string, projectId: string) {
  const stages = [
    { progress: 10, message: '패널 분석 중...' },
    { progress: 30, message: 'TTS 음성 생성 중...' },
    { progress: 50, message: '영상 합성 중...' },
    { progress: 70, message: 'BGM 믹싱 중...' },
    { progress: 90, message: '최종 렌더링 중...' },
    { progress: 100, message: '완료!' },
  ];

  for (const stage of stages) {
    await new Promise((resolve) => setTimeout(resolve, 2000));

    await prisma.job.update({
      where: { id: jobId },
      data: {
        progress: stage.progress,
        status: stage.progress === 100 ? 'COMPLETED' : 'PROCESSING',
        result: stage.progress === 100 ? { message: stage.message } : undefined,
      },
    });

    if (stage.progress === 100) {
      // Update project with placeholder video
      await prisma.project.update({
        where: { id: projectId },
        data: {
          status: 'READY',
          videoUrl: '/placeholder-video.mp4',
          duration: 60,
        },
      });
    }
  }
}
