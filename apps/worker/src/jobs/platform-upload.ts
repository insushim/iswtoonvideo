import { PrismaClient } from '@prisma/client';
import {
  YouTubeService,
  TikTokService,
  InstagramService,
} from '@isw/core';
import { logger } from '../lib/logger';

const prisma = new PrismaClient();

type Platform = 'YOUTUBE' | 'YOUTUBE_SHORTS' | 'TIKTOK' | 'INSTAGRAM_REELS';

interface UploadOptions {
  title: string;
  description: string;
  tags: string[];
  visibility: 'public' | 'private' | 'unlisted';
  thumbnail?: string;
  scheduledTime?: Date;
  // YouTube specific
  category?: string;
  // TikTok specific
  allowComments?: boolean;
  allowDuet?: boolean;
  allowStitch?: boolean;
  // Instagram specific
  shareToFeed?: boolean;
}

export async function processPlatformUpload(
  exportId: string,
  platform: Platform,
  options: UploadOptions
): Promise<{ platformUrl: string; platformVideoId: string }> {
  // Fetch export
  const exportRecord = await prisma.export.findUnique({
    where: { id: exportId },
    include: {
      project: {
        include: {
          user: true,
        },
      },
    },
  });

  if (!exportRecord) {
    throw new Error('Export not found');
  }

  if (!exportRecord.videoUrl) {
    throw new Error('No video URL available for upload');
  }

  const user = exportRecord.project.user;

  logger.info('Processing platform upload', {
    exportId,
    platform,
    videoUrl: exportRecord.videoUrl,
  });

  let platformUrl: string;
  let platformVideoId: string;

  switch (platform) {
    case 'YOUTUBE':
    case 'YOUTUBE_SHORTS': {
      // Get user's YouTube OAuth token
      const account = await prisma.account.findFirst({
        where: {
          userId: user.id,
          provider: 'google',
        },
      });

      if (!account?.access_token) {
        throw new Error('YouTube account not connected');
      }

      const youtube = new YouTubeService({
        accessToken: account.access_token,
        refreshToken: account.refresh_token || undefined,
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      });

      const result = await youtube.uploadVideo({
        videoUrl: exportRecord.videoUrl,
        title: options.title,
        description: options.description,
        tags: options.tags,
        categoryId: options.category || '22', // Entertainment
        privacyStatus: options.visibility,
        thumbnailUrl: options.thumbnail,
        isShort: platform === 'YOUTUBE_SHORTS',
        scheduledStartTime: options.scheduledTime,
      });

      platformUrl = result.url;
      platformVideoId = result.videoId;
      break;
    }

    case 'TIKTOK': {
      // Get user's TikTok OAuth token
      const account = await prisma.account.findFirst({
        where: {
          userId: user.id,
          provider: 'tiktok',
        },
      });

      if (!account?.access_token) {
        throw new Error('TikTok account not connected');
      }

      const tiktok = new TikTokService({
        accessToken: account.access_token,
        refreshToken: account.refresh_token || undefined,
        clientKey: process.env.TIKTOK_CLIENT_KEY!,
        clientSecret: process.env.TIKTOK_CLIENT_SECRET!,
      });

      const result = await tiktok.uploadVideo({
        videoUrl: exportRecord.videoUrl,
        title: options.title,
        description: options.description,
        privacyLevel: options.visibility === 'public' ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY',
        disableComment: !options.allowComments,
        disableDuet: !options.allowDuet,
        disableStitch: !options.allowStitch,
        scheduledPublishTime: options.scheduledTime
          ? Math.floor(options.scheduledTime.getTime() / 1000)
          : undefined,
      });

      platformUrl = result.url;
      platformVideoId = result.videoId;
      break;
    }

    case 'INSTAGRAM_REELS': {
      // Get user's Instagram OAuth token
      const account = await prisma.account.findFirst({
        where: {
          userId: user.id,
          provider: 'facebook', // Instagram uses Facebook OAuth
        },
      });

      if (!account?.access_token) {
        throw new Error('Instagram account not connected');
      }

      const instagram = new InstagramService({
        accessToken: account.access_token,
        userId: account.providerAccountId,
      });

      const result = await instagram.uploadReels({
        videoUrl: exportRecord.videoUrl,
        caption: `${options.title}\n\n${options.description}\n\n${options.tags.map(t => `#${t}`).join(' ')}`,
        shareToFeed: options.shareToFeed,
        thumbnailUrl: options.thumbnail,
      });

      platformUrl = result.url;
      platformVideoId = result.mediaId;
      break;
    }

    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }

  // Update export record
  await prisma.export.update({
    where: { id: exportId },
    data: {
      platform,
      platformUrl,
      platformVideoId,
      status: 'COMPLETED',
      uploadedAt: new Date(),
    },
  });

  // Update project analytics
  await prisma.projectAnalytics.upsert({
    where: { projectId: exportRecord.projectId },
    create: {
      projectId: exportRecord.projectId,
      totalExports: 1,
      platformBreakdown: JSON.stringify({ [platform]: 1 }),
    },
    update: {
      totalExports: { increment: 1 },
      platformBreakdown: {
        // Note: In production, use proper JSON update
        set: JSON.stringify({
          [platform]: 1,
        }),
      },
    },
  });

  logger.info('Platform upload completed', {
    exportId,
    platform,
    platformUrl,
    platformVideoId,
  });

  return { platformUrl, platformVideoId };
}
