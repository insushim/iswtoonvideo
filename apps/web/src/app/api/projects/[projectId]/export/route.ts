import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

const exportRequestSchema = z.object({
  platform: z.enum(['DOWNLOAD', 'YOUTUBE', 'YOUTUBE_SHORTS', 'TIKTOK', 'INSTAGRAM_REELS']),
  format: z.enum(['mp4', 'webm']).default('mp4'),
  resolution: z.enum(['720p', '1080p', '4k']).default('1080p'),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
  youtubeData: z.object({
    title: z.string().max(100),
    description: z.string().max(5000),
    tags: z.array(z.string()).max(500),
    categoryId: z.string(),
    privacyStatus: z.enum(['private', 'unlisted', 'public']).default('private'),
    scheduledPublishTime: z.string().optional(),
  }).optional(),
});

// POST /api/projects/[projectId]/export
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
    });

    if (!project) {
      return NextResponse.json(
        { error: '프로젝트를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    if (!project.videoUrl) {
      return NextResponse.json(
        { error: '영상이 생성되지 않았습니다. 먼저 영상을 생성해주세요.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const result = exportRequestSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { platform, format, resolution, aspectRatio, youtubeData } = result.data;

    // Determine aspect ratio based on platform if not specified
    let finalAspectRatio = aspectRatio;
    if (!finalAspectRatio) {
      switch (platform) {
        case 'YOUTUBE':
        case 'DOWNLOAD':
          finalAspectRatio = '16:9';
          break;
        case 'YOUTUBE_SHORTS':
        case 'TIKTOK':
        case 'INSTAGRAM_REELS':
          finalAspectRatio = '9:16';
          break;
      }
    }

    // Create export record
    const exportRecord = await prisma.export.create({
      data: {
        projectId,
        platform,
        format,
        resolution,
        aspectRatio: finalAspectRatio!,
        status: 'PENDING',
      },
    });

    // For YouTube upload, check if user has connected account
    if (platform === 'YOUTUBE' || platform === 'YOUTUBE_SHORTS') {
      const account = await prisma.account.findFirst({
        where: {
          userId: session.user.id,
          provider: 'google',
        },
      });

      if (!account?.access_token) {
        return NextResponse.json(
          { error: 'YouTube 계정을 연결해주세요.' },
          { status: 400 }
        );
      }
    }

    // Create export job
    const job = await prisma.job.create({
      data: {
        type: 'export',
        payload: {
          exportId: exportRecord.id,
          projectId,
          userId: session.user.id,
          platform,
          format,
          resolution,
          aspectRatio: finalAspectRatio,
          youtubeData,
          sourceVideoUrl: project.videoUrl,
        },
      },
    });

    // Update export status
    await prisma.export.update({
      where: { id: exportRecord.id },
      data: { status: 'PROCESSING' },
    });

    // Simulate export process
    simulateExport(job.id, exportRecord.id, platform);

    return NextResponse.json({
      exportId: exportRecord.id,
      jobId: job.id,
      status: 'processing',
      message: `${getPlatformName(platform)} 내보내기가 시작되었습니다.`,
    });
  } catch (error) {
    console.error('Error starting export:', error);
    return NextResponse.json(
      { error: '내보내기 시작에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// GET /api/projects/[projectId]/export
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

    const exports = await prisma.export.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(exports);
  } catch (error) {
    console.error('Error fetching exports:', error);
    return NextResponse.json(
      { error: '내보내기 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

function getPlatformName(platform: string): string {
  const names: Record<string, string> = {
    DOWNLOAD: '다운로드',
    YOUTUBE: 'YouTube',
    YOUTUBE_SHORTS: 'YouTube Shorts',
    TIKTOK: 'TikTok',
    INSTAGRAM_REELS: 'Instagram Reels',
  };
  return names[platform] || platform;
}

// Simulate export process
async function simulateExport(jobId: string, exportId: string, platform: string) {
  const stages = [
    { progress: 20, status: 'PROCESSING' },
    { progress: 40, status: 'PROCESSING' },
    { progress: 60, status: 'PROCESSING' },
    { progress: 80, status: 'PROCESSING' },
    { progress: 100, status: 'COMPLETED' },
  ];

  for (const stage of stages) {
    await new Promise((resolve) => setTimeout(resolve, 1500));

    await prisma.job.update({
      where: { id: jobId },
      data: {
        progress: stage.progress,
        status: stage.status as 'PROCESSING' | 'COMPLETED',
      },
    });

    await prisma.export.update({
      where: { id: exportId },
      data: {
        progress: stage.progress,
        status: stage.status as 'PROCESSING' | 'COMPLETED',
        videoUrl: stage.progress === 100 ? '/exports/video.mp4' : undefined,
        platformUrl:
          stage.progress === 100 && platform.includes('YOUTUBE')
            ? 'https://youtube.com/watch?v=example'
            : undefined,
      },
    });
  }
}
