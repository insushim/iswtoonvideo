// ============================================================
// WebtoonCinema Pro - AI Outpainting System
// Stability AI + Replicate + GetImg.ai
// 웹툰 패널을 16:9 시네마틱 비율로 확장
// ============================================================

import axios from 'axios';
import * as fs from 'fs/promises';
import * as path from 'path';
import FormData from 'form-data';
import Replicate from 'replicate';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { OutpaintProvider, AspectRatio } from '../../types';

// ============================================================
// 설정
// ============================================================

const STABILITY_API_KEY = process.env.STABILITY_API_KEY;
const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
const GETIMG_API_KEY = process.env.GETIMG_API_KEY;

// ============================================================
// 타입 정의
// ============================================================

export interface OutpaintOptions {
  imagePath: string;
  outputPath: string;
  targetAspectRatio: AspectRatio;
  provider: OutpaintProvider;
  expandDirection?: 'auto' | 'horizontal' | 'vertical' | 'all';
  stylePrompt?: string;
  negativePrompt?: string;
  creativity?: number; // 0-1, AI 창의성 정도
  preserveContent?: boolean; // 원본 콘텐츠 보존 강도
}

export interface StabilityOutpaintOptions extends OutpaintOptions {
  outputFormat?: 'png' | 'jpeg' | 'webp';
}

export interface ReplicateOutpaintOptions extends OutpaintOptions {
  model?: string;
  numInferenceSteps?: number;
  guidanceScale?: number;
}

export interface GetImgOutpaintOptions extends OutpaintOptions {
  model?: string;
  steps?: number;
}

export interface OutpaintResult {
  expandedImagePath: string;
  originalWidth: number;
  originalHeight: number;
  expandedWidth: number;
  expandedHeight: number;
  provider: OutpaintProvider;
  expansion: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
}

// ============================================================
// 확장 영역 계산
// ============================================================

export interface ExpansionCalculation {
  targetWidth: number;
  targetHeight: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  scaledOriginalWidth: number;
  scaledOriginalHeight: number;
}

export function calculateExpansion(
  originalWidth: number,
  originalHeight: number,
  targetAspectRatio: AspectRatio,
  expandDirection: 'auto' | 'horizontal' | 'vertical' | 'all' = 'auto'
): ExpansionCalculation {
  // 목표 비율 파싱
  const [ratioW, ratioH] = targetAspectRatio.split(':').map(Number);
  const targetRatio = ratioW / ratioH;
  const originalRatio = originalWidth / originalHeight;

  let targetWidth: number;
  let targetHeight: number;
  let left = 0, right = 0, top = 0, bottom = 0;

  // 확장 방향에 따른 처리
  if (expandDirection === 'horizontal' || (expandDirection === 'auto' && originalRatio < targetRatio)) {
    // 가로 확장 필요
    targetHeight = originalHeight;
    targetWidth = Math.round(targetHeight * targetRatio);
    const totalHorizontalExpand = targetWidth - originalWidth;
    left = Math.floor(totalHorizontalExpand / 2);
    right = totalHorizontalExpand - left;
  } else if (expandDirection === 'vertical' || (expandDirection === 'auto' && originalRatio > targetRatio)) {
    // 세로 확장 필요
    targetWidth = originalWidth;
    targetHeight = Math.round(targetWidth / targetRatio);
    const totalVerticalExpand = targetHeight - originalHeight;
    top = Math.floor(totalVerticalExpand / 2);
    bottom = totalVerticalExpand - top;
  } else {
    // all 또는 이미 맞는 비율
    targetWidth = originalWidth;
    targetHeight = originalHeight;

    if (originalRatio !== targetRatio) {
      // 둘 다 확장
      if (originalRatio < targetRatio) {
        targetWidth = Math.round(originalHeight * targetRatio);
        const hExpand = targetWidth - originalWidth;
        left = Math.floor(hExpand / 2);
        right = hExpand - left;
      } else {
        targetHeight = Math.round(originalWidth / targetRatio);
        const vExpand = targetHeight - originalHeight;
        top = Math.floor(vExpand / 2);
        bottom = vExpand - top;
      }
    }
  }

  return {
    targetWidth,
    targetHeight,
    left,
    right,
    top,
    bottom,
    scaledOriginalWidth: originalWidth,
    scaledOriginalHeight: originalHeight,
  };
}

// ============================================================
// Stability AI Outpainting
// ============================================================

export async function outpaintWithStability(
  options: StabilityOutpaintOptions
): Promise<OutpaintResult> {
  if (!STABILITY_API_KEY) {
    throw new Error('Stability API key not configured');
  }

  const {
    imagePath,
    outputPath,
    targetAspectRatio,
    expandDirection = 'auto',
    stylePrompt = '',
    negativePrompt = '',
    outputFormat = 'png',
  } = options;

  // 원본 이미지 정보 가져오기
  const imageBuffer = await fs.readFile(imagePath);
  const metadata = await sharp(imageBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error('Failed to get image dimensions');
  }

  // 확장 영역 계산
  const expansion = calculateExpansion(
    metadata.width,
    metadata.height,
    targetAspectRatio,
    expandDirection
  );

  // 확장이 필요 없는 경우
  if (expansion.left === 0 && expansion.right === 0 &&
      expansion.top === 0 && expansion.bottom === 0) {
    await fs.copyFile(imagePath, outputPath);
    return {
      expandedImagePath: outputPath,
      originalWidth: metadata.width,
      originalHeight: metadata.height,
      expandedWidth: metadata.width,
      expandedHeight: metadata.height,
      provider: 'stability',
      expansion: { left: 0, right: 0, top: 0, bottom: 0 },
    };
  }

  try {
    const formData = new FormData();
    formData.append('image', imageBuffer, {
      filename: path.basename(imagePath),
      contentType: `image/${path.extname(imagePath).slice(1)}`,
    });
    formData.append('left', expansion.left.toString());
    formData.append('right', expansion.right.toString());
    formData.append('up', expansion.top.toString());
    formData.append('down', expansion.bottom.toString());
    formData.append('output_format', outputFormat);

    if (stylePrompt) {
      formData.append('prompt', stylePrompt);
    }

    const response = await axios.post(
      'https://api.stability.ai/v2beta/stable-image/edit/outpaint',
      formData,
      {
        headers: {
          Authorization: `Bearer ${STABILITY_API_KEY}`,
          Accept: 'image/*',
          ...formData.getHeaders(),
        },
        responseType: 'arraybuffer',
        timeout: 120000, // 2분 타임아웃
      }
    );

    await fs.writeFile(outputPath, Buffer.from(response.data));

    return {
      expandedImagePath: outputPath,
      originalWidth: metadata.width,
      originalHeight: metadata.height,
      expandedWidth: expansion.targetWidth,
      expandedHeight: expansion.targetHeight,
      provider: 'stability',
      expansion: {
        left: expansion.left,
        right: expansion.right,
        top: expansion.top,
        bottom: expansion.bottom,
      },
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorMessage = error.response?.data
        ? Buffer.from(error.response.data).toString()
        : error.message;
      throw new Error(`Stability Outpainting failed: ${errorMessage}`);
    }
    throw error;
  }
}

// ============================================================
// Replicate Outpainting (Stable Diffusion Inpainting)
// ============================================================

export async function outpaintWithReplicate(
  options: ReplicateOutpaintOptions
): Promise<OutpaintResult> {
  if (!REPLICATE_API_TOKEN) {
    throw new Error('Replicate API token not configured');
  }

  const {
    imagePath,
    outputPath,
    targetAspectRatio,
    expandDirection = 'auto',
    stylePrompt = 'high quality, detailed background, seamless extension',
    negativePrompt = 'blurry, low quality, distorted',
    numInferenceSteps = 25,
    guidanceScale = 7.5,
  } = options;

  const replicate = new Replicate({
    auth: REPLICATE_API_TOKEN,
  });

  // 원본 이미지 정보
  const imageBuffer = await fs.readFile(imagePath);
  const metadata = await sharp(imageBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error('Failed to get image dimensions');
  }

  // 확장 영역 계산
  const expansion = calculateExpansion(
    metadata.width,
    metadata.height,
    targetAspectRatio,
    expandDirection
  );

  // 캔버스 생성 (확장된 크기, 원본을 중앙에 배치)
  const canvas = await sharp({
    create: {
      width: expansion.targetWidth,
      height: expansion.targetHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: imageBuffer,
        left: expansion.left,
        top: expansion.top,
      },
    ])
    .png()
    .toBuffer();

  // 마스크 생성 (원본 영역 외에는 흰색)
  const mask = await sharp({
    create: {
      width: expansion.targetWidth,
      height: expansion.targetHeight,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite([
      {
        input: await sharp({
          create: {
            width: metadata.width,
            height: metadata.height,
            channels: 3,
            background: { r: 0, g: 0, b: 0 },
          },
        })
          .png()
          .toBuffer(),
        left: expansion.left,
        top: expansion.top,
      },
    ])
    .png()
    .toBuffer();

  try {
    const output = await replicate.run(
      'stability-ai/stable-diffusion-inpainting:95b7223104132402a9ae91cc677285bc5eb997834bd2349fa486f53910fd68b3',
      {
        input: {
          image: `data:image/png;base64,${canvas.toString('base64')}`,
          mask: `data:image/png;base64,${mask.toString('base64')}`,
          prompt: stylePrompt,
          negative_prompt: negativePrompt,
          num_inference_steps: numInferenceSteps,
          guidance_scale: guidanceScale,
        },
      }
    );

    // 결과 다운로드
    const resultUrl = (output as string[])[0];
    const response = await axios.get(resultUrl, { responseType: 'arraybuffer' });
    await fs.writeFile(outputPath, Buffer.from(response.data));

    return {
      expandedImagePath: outputPath,
      originalWidth: metadata.width,
      originalHeight: metadata.height,
      expandedWidth: expansion.targetWidth,
      expandedHeight: expansion.targetHeight,
      provider: 'replicate',
      expansion: {
        left: expansion.left,
        right: expansion.right,
        top: expansion.top,
        bottom: expansion.bottom,
      },
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Replicate Outpainting failed: ${error.message}`);
    }
    throw error;
  }
}

// ============================================================
// GetImg.ai Outpainting
// ============================================================

export async function outpaintWithGetImg(
  options: GetImgOutpaintOptions
): Promise<OutpaintResult> {
  if (!GETIMG_API_KEY) {
    throw new Error('GetImg API key not configured');
  }

  const {
    imagePath,
    outputPath,
    targetAspectRatio,
    expandDirection = 'auto',
    stylePrompt = 'seamless background extension, high quality',
    model = 'stable-diffusion-xl-v1-0',
    steps = 25,
  } = options;

  // 원본 이미지 정보
  const imageBuffer = await fs.readFile(imagePath);
  const metadata = await sharp(imageBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error('Failed to get image dimensions');
  }

  // 확장 영역 계산
  const expansion = calculateExpansion(
    metadata.width,
    metadata.height,
    targetAspectRatio,
    expandDirection
  );

  try {
    const response = await axios.post(
      'https://api.getimg.ai/v1/stable-diffusion-xl/outpaint',
      {
        model,
        prompt: stylePrompt,
        image: imageBuffer.toString('base64'),
        width: expansion.targetWidth,
        height: expansion.targetHeight,
        steps,
        output_format: 'png',
      },
      {
        headers: {
          Authorization: `Bearer ${GETIMG_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 120000,
      }
    );

    const resultBase64 = response.data.image;
    await fs.writeFile(outputPath, Buffer.from(resultBase64, 'base64'));

    return {
      expandedImagePath: outputPath,
      originalWidth: metadata.width,
      originalHeight: metadata.height,
      expandedWidth: expansion.targetWidth,
      expandedHeight: expansion.targetHeight,
      provider: 'getimg',
      expansion: {
        left: expansion.left,
        right: expansion.right,
        top: expansion.top,
        bottom: expansion.bottom,
      },
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`GetImg Outpainting failed: ${error.response?.data?.message || error.message}`);
    }
    throw error;
  }
}

// ============================================================
// 간단한 패딩 기반 확장 (무료 대안)
// ============================================================

export async function outpaintWithPadding(
  options: OutpaintOptions
): Promise<OutpaintResult> {
  const {
    imagePath,
    outputPath,
    targetAspectRatio,
    expandDirection = 'auto',
  } = options;

  // 원본 이미지 정보
  const imageBuffer = await fs.readFile(imagePath);
  const metadata = await sharp(imageBuffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error('Failed to get image dimensions');
  }

  // 확장 영역 계산
  const expansion = calculateExpansion(
    metadata.width,
    metadata.height,
    targetAspectRatio,
    expandDirection
  );

  // 확장된 이미지 생성 (가장자리 색상으로 블러 처리된 패딩)
  // 1. 원본 이미지를 약간 블러 처리하여 확장
  const blurredExpanded = await sharp(imageBuffer)
    .resize(expansion.targetWidth, expansion.targetHeight, {
      fit: 'fill',
    })
    .blur(50)
    .toBuffer();

  // 2. 원본 이미지를 블러된 배경 위에 합성
  const result = await sharp(blurredExpanded)
    .composite([
      {
        input: imageBuffer,
        left: expansion.left,
        top: expansion.top,
      },
    ])
    .toFile(outputPath);

  return {
    expandedImagePath: outputPath,
    originalWidth: metadata.width,
    originalHeight: metadata.height,
    expandedWidth: expansion.targetWidth,
    expandedHeight: expansion.targetHeight,
    provider: 'none',
    expansion: {
      left: expansion.left,
      right: expansion.right,
      top: expansion.top,
      bottom: expansion.bottom,
    },
  };
}

// ============================================================
// 통합 인터페이스
// ============================================================

export async function outpaintImage(
  options: OutpaintOptions
): Promise<OutpaintResult> {
  const { provider } = options;

  switch (provider) {
    case 'stability':
      return outpaintWithStability(options);
    case 'replicate':
      return outpaintWithReplicate(options);
    case 'getimg':
      return outpaintWithGetImg(options);
    case 'none':
    default:
      return outpaintWithPadding(options);
  }
}

// ============================================================
// 배치 처리
// ============================================================

export interface BatchOutpaintOptions {
  items: Array<{
    id: string;
    imagePath: string;
  }>;
  outputDir: string;
  targetAspectRatio: AspectRatio;
  provider: OutpaintProvider;
  stylePrompt?: string;
  onProgress?: (current: number, total: number) => void;
}

export interface BatchOutpaintResult {
  results: Array<{
    id: string;
    success: boolean;
    result?: OutpaintResult;
    error?: string;
  }>;
  successCount: number;
  failCount: number;
}

export async function outpaintBatch(
  options: BatchOutpaintOptions
): Promise<BatchOutpaintResult> {
  const { items, outputDir, targetAspectRatio, provider, stylePrompt, onProgress } = options;

  await fs.mkdir(outputDir, { recursive: true });

  const results: BatchOutpaintResult['results'] = [];
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(i + 1, items.length);

    const outputPath = path.join(outputDir, `expanded_${item.id}.png`);

    try {
      const result = await outpaintImage({
        imagePath: item.imagePath,
        outputPath,
        targetAspectRatio,
        provider,
        stylePrompt,
      });

      results.push({
        id: item.id,
        success: true,
        result,
      });
      successCount++;
    } catch (error) {
      results.push({
        id: item.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      failCount++;
    }

    // API 레이트 리밋 방지
    if (i < items.length - 1 && provider !== 'none') {
      await delay(1000);
    }
  }

  return {
    results,
    successCount,
    failCount,
  };
}

// ============================================================
// 프로바이더 가용성 체크
// ============================================================

export function checkOutpaintProviderAvailability(): Record<OutpaintProvider, boolean> {
  return {
    stability: !!STABILITY_API_KEY,
    replicate: !!REPLICATE_API_TOKEN,
    getimg: !!GETIMG_API_KEY,
    none: true,
  };
}

export function getRecommendedOutpaintProvider(): OutpaintProvider {
  const availability = checkOutpaintProviderAvailability();

  if (availability.stability) {
    return 'stability'; // 가장 고품질
  }
  if (availability.getimg) {
    return 'getimg';
  }
  if (availability.replicate) {
    return 'replicate';
  }
  return 'none'; // 패딩 기반 무료 대안
}

// ============================================================
// 유틸리티
// ============================================================

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================
// 스마트 스타일 프롬프트 생성
// ============================================================

export function generateStylePrompt(
  panelDescription: string,
  genre: string,
  emotion: string
): string {
  const basePrompts: Record<string, string> = {
    romance: 'soft lighting, warm colors, romantic atmosphere, cherry blossoms, sunset',
    action: 'dynamic background, speed lines, intense lighting, dramatic perspective',
    horror: 'dark atmosphere, ominous shadows, fog, creepy environment',
    comedy: 'bright colors, cheerful background, cartoonish elements',
    drama: 'cinematic lighting, emotional atmosphere, detailed background',
    slice_of_life: 'peaceful scenery, everyday life background, warm sunlight',
    fantasy: 'magical elements, ethereal glow, fantasy landscape',
    sci_fi: 'futuristic elements, neon lights, technological background',
    mystery: 'mysterious atmosphere, noir lighting, urban setting',
    thriller: 'tense atmosphere, shadows, dramatic lighting',
  };

  const emotionModifiers: Record<string, string> = {
    happy: 'bright, cheerful, sunny',
    sad: 'melancholic, rainy, muted colors',
    angry: 'intense, fiery, aggressive colors',
    surprised: 'dynamic, explosive, bright flash',
    fear: 'dark, ominous, foggy',
    romantic: 'soft focus, warm glow, dreamy',
    tense: 'sharp shadows, high contrast',
    neutral: 'balanced lighting, natural colors',
  };

  const genrePrompt = basePrompts[genre] || basePrompts.drama;
  const emotionModifier = emotionModifiers[emotion] || '';

  return `${panelDescription}, ${genrePrompt}, ${emotionModifier}, seamless background extension, high quality, detailed`;
}
