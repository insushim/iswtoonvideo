import { PrismaClient } from '@prisma/client';
import { StabilityAIService, ReplicateService } from '@isw/core';
import { logger } from '../lib/logger';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';

const prisma = new PrismaClient();

interface OutpaintingOptions {
  provider: 'stability' | 'replicate';
  targetAspectRatio: '16:9' | '9:16' | '1:1';
  style?: string;
  prompt?: string;
  negativePrompt?: string;
  strength: number;
  steps: number;
}

export async function processOutpainting(
  panelId: string,
  options: OutpaintingOptions,
  onProgress: (progress: number) => void
): Promise<{ imageUrl: string; width: number; height: number }> {
  const tempDir = path.join(os.tmpdir(), `outpaint-${panelId}-${Date.now()}`);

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

    // Check user plan
    if (user.plan !== 'PREMIUM' && user.plan !== 'ENTERPRISE') {
      throw new Error('AI outpainting requires Premium or Enterprise plan');
    }

    // Check credits
    const creditsNeeded = 5;
    if (user.credits < creditsNeeded) {
      throw new Error('Insufficient credits for outpainting');
    }

    logger.info('Processing outpainting', {
      panelId,
      provider: options.provider,
      targetAspectRatio: options.targetAspectRatio,
    });

    onProgress(5);

    // Download source image
    const sourcePath = path.join(tempDir, 'source.jpg');
    await downloadFile(panel.imageUrl, sourcePath);

    onProgress(10);

    // Get image dimensions
    const sourceBuffer = await fs.readFile(sourcePath);
    const dimensions = await getImageDimensions(sourceBuffer);

    // Calculate target dimensions
    const targetDims = calculateTargetDimensions(
      dimensions.width,
      dimensions.height,
      options.targetAspectRatio
    );

    onProgress(15);

    let resultBuffer: Buffer;

    if (options.provider === 'stability') {
      const stability = new StabilityAIService(process.env.STABILITY_API_KEY!);

      // Generate outpainting prompt
      const analysisData = panel.analysisData
        ? JSON.parse(panel.analysisData as string)
        : null;

      const prompt = options.prompt ||
        `Extend this webtoon scene seamlessly. ${analysisData?.sceneDescription || ''} ${options.style || 'anime style, high quality'}`;

      const negativePrompt = options.negativePrompt ||
        'blurry, distorted, low quality, watermark, text, logo';

      resultBuffer = await stability.outpaint({
        image: sourceBuffer,
        prompt,
        negativePrompt,
        left: Math.max(0, (targetDims.width - dimensions.width) / 2),
        right: Math.max(0, (targetDims.width - dimensions.width) / 2),
        top: Math.max(0, (targetDims.height - dimensions.height) / 2),
        bottom: Math.max(0, (targetDims.height - dimensions.height) / 2),
        steps: options.steps,
        cfgScale: 7,
        onProgress: (progress) => {
          onProgress(15 + Math.floor(progress * 0.7));
        },
      });
    } else {
      // Replicate (SDXL Outpainting)
      const replicate = new ReplicateService(process.env.REPLICATE_API_TOKEN!);

      const analysisData = panel.analysisData
        ? JSON.parse(panel.analysisData as string)
        : null;

      const prompt = options.prompt ||
        `Extend this webtoon scene. ${analysisData?.sceneDescription || ''} ${options.style || 'anime style'}`;

      resultBuffer = await replicate.outpaint({
        image: sourceBuffer,
        prompt,
        targetWidth: targetDims.width,
        targetHeight: targetDims.height,
        strength: options.strength,
        steps: options.steps,
        onProgress: (progress) => {
          onProgress(15 + Math.floor(progress * 0.7));
        },
      });
    }

    onProgress(85);

    // Upload result
    const imageUrl = await uploadToStorage(
      resultBuffer,
      `images/outpainted/${panelId}.jpg`
    );

    onProgress(95);

    // Update panel with expanded image
    await prisma.panel.update({
      where: { id: panelId },
      data: {
        expandedImageUrl: imageUrl,
        expandedWidth: targetDims.width,
        expandedHeight: targetDims.height,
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
        service: options.provider === 'stability' ? 'STABILITY_AI' : 'REPLICATE',
        endpoint: 'outpaint',
        tokensUsed: 1,
        cost: creditsNeeded * 0.01,
      },
    });

    onProgress(100);

    // Cleanup
    await fs.rm(tempDir, { recursive: true, force: true });

    logger.info('Outpainting completed', {
      panelId,
      imageUrl,
      dimensions: targetDims,
    });

    return {
      imageUrl,
      width: targetDims.width,
      height: targetDims.height,
    };
  } catch (error) {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore
    }
    throw error;
  }
}

function calculateTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetRatio: '16:9' | '9:16' | '1:1'
): { width: number; height: number } {
  const ratios = {
    '16:9': 16 / 9,
    '9:16': 9 / 16,
    '1:1': 1,
  };

  const targetAR = ratios[targetRatio];
  const sourceAR = sourceWidth / sourceHeight;

  let targetWidth: number;
  let targetHeight: number;

  if (targetAR > sourceAR) {
    // Need to expand width
    targetHeight = sourceHeight;
    targetWidth = Math.round(targetHeight * targetAR);
  } else {
    // Need to expand height
    targetWidth = sourceWidth;
    targetHeight = Math.round(targetWidth / targetAR);
  }

  // Ensure dimensions are divisible by 8 (for AI models)
  targetWidth = Math.ceil(targetWidth / 8) * 8;
  targetHeight = Math.ceil(targetHeight / 8) * 8;

  return { width: targetWidth, height: targetHeight };
}

async function getImageDimensions(buffer: Buffer): Promise<{ width: number; height: number }> {
  // Simple JPEG/PNG dimension parser
  // For production, use a proper image library like sharp

  // Check for JPEG
  if (buffer[0] === 0xFF && buffer[1] === 0xD8) {
    let offset = 2;
    while (offset < buffer.length) {
      if (buffer[offset] !== 0xFF) break;
      const marker = buffer[offset + 1];
      if (marker === 0xC0 || marker === 0xC2) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        return { width, height };
      }
      const segmentLength = buffer.readUInt16BE(offset + 2);
      offset += 2 + segmentLength;
    }
  }

  // Check for PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    return { width, height };
  }

  // Default fallback
  return { width: 1024, height: 1024 };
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
  const baseUrl = process.env.STORAGE_URL || 'https://storage.example.com';
  return `${baseUrl}/${key}`;
}
