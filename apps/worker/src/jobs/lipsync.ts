import { PrismaClient } from '@prisma/client';
import { SadTalkerService, Wav2LipService } from '@isw/core';
import { logger } from '../lib/logger';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';

const prisma = new PrismaClient();

interface LipsyncOptions {
  provider: 'sadtalker' | 'wav2lip';
  enhanceFace: boolean;
  stillMode: boolean;
  expressionScale: number;
  poseStyle: number;
}

export async function processLipsync(
  panelId: string,
  audioUrl: string,
  options: LipsyncOptions,
  onProgress: (progress: number) => void
): Promise<{ videoUrl: string; duration: number }> {
  const tempDir = path.join(os.tmpdir(), `lipsync-${panelId}-${Date.now()}`);

  try {
    await fs.mkdir(tempDir, { recursive: true });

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

    const user = panel.project.user;

    // Check user plan for premium features
    if (user.plan !== 'PREMIUM' && user.plan !== 'ENTERPRISE') {
      throw new Error('Lip-sync feature requires Premium or Enterprise plan');
    }

    // Check credits
    const creditsNeeded = 10; // Lipsync is expensive
    if (user.credits < creditsNeeded) {
      throw new Error('Insufficient credits for lip-sync processing');
    }

    logger.info('Processing lipsync', {
      panelId,
      provider: options.provider,
      audioUrl,
    });

    onProgress(5);

    // Download image and audio
    const imagePath = path.join(tempDir, 'source.jpg');
    const audioPath = path.join(tempDir, 'audio.mp3');
    const outputPath = path.join(tempDir, 'output.mp4');

    await downloadFile(panel.imageUrl, imagePath);
    await downloadFile(audioUrl, audioPath);

    onProgress(15);

    let videoBuffer: Buffer;
    let duration: number;

    if (options.provider === 'sadtalker') {
      const sadtalker = new SadTalkerService({
        apiUrl: process.env.SADTALKER_API_URL!,
        apiKey: process.env.SADTALKER_API_KEY,
      });

      const result = await sadtalker.generate({
        imagePath,
        audioPath,
        outputPath,
        stillMode: options.stillMode,
        expressionScale: options.expressionScale,
        poseStyle: options.poseStyle,
        enhanceFace: options.enhanceFace,
        onProgress: (progress) => {
          onProgress(15 + Math.floor(progress * 0.7));
        },
      });

      videoBuffer = result.video;
      duration = result.duration;
    } else {
      // Wav2Lip
      const wav2lip = new Wav2LipService({
        apiUrl: process.env.WAV2LIP_API_URL!,
        apiKey: process.env.WAV2LIP_API_KEY,
      });

      const result = await wav2lip.generate({
        imagePath,
        audioPath,
        outputPath,
        enhanceFace: options.enhanceFace,
        onProgress: (progress) => {
          onProgress(15 + Math.floor(progress * 0.7));
        },
      });

      videoBuffer = result.video;
      duration = result.duration;
    }

    onProgress(85);

    // Upload to storage
    const videoUrl = await uploadToStorage(
      videoBuffer,
      `videos/lipsync/${panelId}.mp4`
    );

    onProgress(95);

    // Update panel with lipsync video
    await prisma.panel.update({
      where: { id: panelId },
      data: {
        lipsyncVideoUrl: videoUrl,
        lipsyncDuration: duration,
      },
    });

    // Deduct credits
    await prisma.user.update({
      where: { id: user.id },
      data: {
        credits: { decrement: creditsNeeded },
      },
    });

    // Log API usage
    await prisma.apiUsage.create({
      data: {
        userId: user.id,
        service: options.provider === 'sadtalker' ? 'SADTALKER' : 'WAV2LIP',
        endpoint: 'generate',
        tokensUsed: Math.ceil(duration),
        cost: creditsNeeded * 0.01,
      },
    });

    onProgress(100);

    // Cleanup
    await fs.rm(tempDir, { recursive: true, force: true });

    logger.info('Lipsync completed', {
      panelId,
      duration,
      videoUrl,
    });

    return { videoUrl, duration };
  } catch (error) {
    // Cleanup on error
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

async function downloadFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download file: ${url}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(destPath, buffer);
}

async function uploadToStorage(buffer: Buffer, key: string): Promise<string> {
  // TODO: Implement actual storage upload
  const baseUrl = process.env.STORAGE_URL || 'https://storage.example.com';
  return `${baseUrl}/${key}`;
}
