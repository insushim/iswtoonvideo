// ============================================================
// WebtoonCinema Pro - Lip Sync Animation System
// SadTalker (Replicate) + Wav2Lip + Sync/LipSync Pro
// ============================================================

import Replicate from 'replicate';
import axios from 'axios';
import * as fs from 'fs/promises';
import * as path from 'path';
import FormData from 'form-data';
import { v4 as uuidv4 } from 'uuid';
import {
  LipSyncProvider,
  BoundingBox,
} from '../../types';

// ============================================================
// 설정
// ============================================================

const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
const SYNC_LIPSYNC_API_KEY = process.env.SYNC_LIPSYNC_API_KEY;

// ============================================================
// 타입 정의
// ============================================================

export interface LipSyncOptions {
  imagePath: string;
  audioPath: string;
  outputPath: string;
  provider: LipSyncProvider;
  faceRegion?: BoundingBox; // 얼굴 영역 지정 (선택적)
}

export interface SadTalkerOptions extends LipSyncOptions {
  enhancer: 'none' | 'lip' | 'face'; // 얼굴 향상 옵션
  expressionScale: number; // 0.5 - 1.5, 표정 강도
  poseStyle: number; // 0 - 45, 포즈 스타일
  stillMode: boolean; // 정지 모드 (얼굴만 움직임)
  preprocess: 'crop' | 'resize' | 'full'; // 전처리 방식
}

export interface Wav2LipOptions extends LipSyncOptions {
  noSmooth: boolean; // 스무딩 비활성화
  resize_factor: number; // 리사이즈 팩터
}

export interface SyncLipSyncOptions extends LipSyncOptions {
  quality: 'standard' | 'high' | 'ultra';
  enhanceVideo: boolean;
}

export interface LipSyncResult {
  videoPath: string;
  provider: LipSyncProvider;
  duration: number;
  faceRegion?: BoundingBox;
}

// ============================================================
// SadTalker (Replicate API)
// ============================================================

export async function generateSadTalkerLipSync(
  options: SadTalkerOptions
): Promise<LipSyncResult> {
  if (!REPLICATE_API_TOKEN) {
    throw new Error('Replicate API token not configured');
  }

  const {
    imagePath,
    audioPath,
    outputPath,
    enhancer = 'face',
    expressionScale = 1.0,
    poseStyle = 0,
    stillMode = true,
    preprocess = 'crop',
    faceRegion,
  } = options;

  const replicate = new Replicate({
    auth: REPLICATE_API_TOKEN,
  });

  try {
    // 이미지와 오디오를 base64로 변환
    const imageBuffer = await fs.readFile(imagePath);
    const audioBuffer = await fs.readFile(audioPath);

    const imageBase64 = `data:image/${path.extname(imagePath).slice(1)};base64,${imageBuffer.toString('base64')}`;
    const audioBase64 = `data:audio/${path.extname(audioPath).slice(1)};base64,${audioBuffer.toString('base64')}`;

    // SadTalker 모델 실행
    const output = await replicate.run(
      'cjwbw/sadtalker:a519cc0cfebaaeade068b23899165a11ec76aaa1d2b313d40d214f204b7d4d4f',
      {
        input: {
          source_image: imageBase64,
          driven_audio: audioBase64,
          enhancer: enhancer === 'none' ? null : enhancer,
          expression_scale: expressionScale,
          pose_style: poseStyle,
          still_mode: stillMode,
          preprocess: preprocess,
          size: 256,
          facerender: 'facevid2vid',
          exp_scale: 1.0,
          use_blink: true,
        },
      }
    );

    // 결과 다운로드
    const videoUrl = output as unknown as string;
    const response = await axios.get(videoUrl, { responseType: 'arraybuffer' });
    await fs.writeFile(outputPath, Buffer.from(response.data));

    // 비디오 길이 가져오기 (FFprobe 사용)
    const duration = await getVideoDuration(outputPath);

    return {
      videoPath: outputPath,
      provider: 'sadtalker',
      duration,
      faceRegion,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`SadTalker generation failed: ${error.message}`);
    }
    throw error;
  }
}

// ============================================================
// Wav2Lip (Replicate API)
// ============================================================

export async function generateWav2LipLipSync(
  options: Wav2LipOptions
): Promise<LipSyncResult> {
  if (!REPLICATE_API_TOKEN) {
    throw new Error('Replicate API token not configured');
  }

  const {
    imagePath,
    audioPath,
    outputPath,
    noSmooth = false,
    resize_factor = 1,
    faceRegion,
  } = options;

  const replicate = new Replicate({
    auth: REPLICATE_API_TOKEN,
  });

  try {
    const imageBuffer = await fs.readFile(imagePath);
    const audioBuffer = await fs.readFile(audioPath);

    const imageBase64 = `data:image/${path.extname(imagePath).slice(1)};base64,${imageBuffer.toString('base64')}`;
    const audioBase64 = `data:audio/${path.extname(audioPath).slice(1)};base64,${audioBuffer.toString('base64')}`;

    // Wav2Lip 모델 실행
    const output = await replicate.run(
      'devxpy/cog-wav2lip:8d65e3f4f4298520e079198b493c25adfc43c058ffec924f2aefc8010ed25eef',
      {
        input: {
          face: imageBase64,
          audio: audioBase64,
          pads: [0, 10, 0, 0],
          smooth: !noSmooth,
          fps: 25,
          resize_factor: resize_factor,
        },
      }
    );

    const videoUrl = output as unknown as string;
    const response = await axios.get(videoUrl, { responseType: 'arraybuffer' });
    await fs.writeFile(outputPath, Buffer.from(response.data));

    const duration = await getVideoDuration(outputPath);

    return {
      videoPath: outputPath,
      provider: 'wav2lip',
      duration,
      faceRegion,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Wav2Lip generation failed: ${error.message}`);
    }
    throw error;
  }
}

// ============================================================
// Sync/LipSync Pro (고품질 유료 API)
// ============================================================

export async function generateSyncLipSync(
  options: SyncLipSyncOptions
): Promise<LipSyncResult> {
  if (!SYNC_LIPSYNC_API_KEY) {
    throw new Error('Sync LipSync API key not configured');
  }

  const {
    imagePath,
    audioPath,
    outputPath,
    quality = 'high',
    enhanceVideo = true,
    faceRegion,
  } = options;

  try {
    const formData = new FormData();
    formData.append('image', await fs.readFile(imagePath), {
      filename: path.basename(imagePath),
    });
    formData.append('audio', await fs.readFile(audioPath), {
      filename: path.basename(audioPath),
    });
    formData.append('quality', quality);
    formData.append('enhance', enhanceVideo.toString());

    // Sync API 호출 (실제 API 엔드포인트로 교체 필요)
    const response = await axios.post(
      'https://api.sync.so/v2/lipsync',
      formData,
      {
        headers: {
          'x-api-key': SYNC_LIPSYNC_API_KEY,
          ...formData.getHeaders(),
        },
        responseType: 'arraybuffer',
        timeout: 300000, // 5분 타임아웃
      }
    );

    await fs.writeFile(outputPath, Buffer.from(response.data));
    const duration = await getVideoDuration(outputPath);

    return {
      videoPath: outputPath,
      provider: 'sync_lipsync',
      duration,
      faceRegion,
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`Sync LipSync failed: ${error.response?.data || error.message}`);
    }
    throw error;
  }
}

// ============================================================
// 통합 인터페이스
// ============================================================

export async function generateLipSync(
  options: LipSyncOptions & Partial<SadTalkerOptions & Wav2LipOptions & SyncLipSyncOptions>
): Promise<LipSyncResult> {
  const { provider } = options;

  switch (provider) {
    case 'sadtalker':
      return generateSadTalkerLipSync({
        ...options,
        enhancer: options.enhancer || 'face',
        expressionScale: options.expressionScale || 1.0,
        poseStyle: options.poseStyle || 0,
        stillMode: options.stillMode ?? true,
        preprocess: options.preprocess || 'crop',
      });

    case 'wav2lip':
      return generateWav2LipLipSync({
        ...options,
        noSmooth: options.noSmooth ?? false,
        resize_factor: options.resize_factor || 1,
      });

    case 'sync_lipsync':
      return generateSyncLipSync({
        ...options,
        quality: options.quality || 'high',
        enhanceVideo: options.enhanceVideo ?? true,
      });

    case 'none':
    default:
      throw new Error('No lip sync provider specified');
  }
}

// ============================================================
// 얼굴 영역 추출 (이미지에서 얼굴 영역만 크롭)
// ============================================================

export async function extractFaceRegion(
  imagePath: string,
  faceRegion: BoundingBox,
  outputPath: string,
  padding: number = 0.2
): Promise<string> {
  const sharp = await import('sharp');

  const image = sharp.default(imagePath);
  const metadata = await image.metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error('Failed to get image dimensions');
  }

  // 패딩 적용
  const paddingX = faceRegion.width * padding;
  const paddingY = faceRegion.height * padding;

  const left = Math.max(0, Math.floor((faceRegion.x - paddingX) * metadata.width));
  const top = Math.max(0, Math.floor((faceRegion.y - paddingY) * metadata.height));
  const width = Math.min(
    metadata.width - left,
    Math.ceil((faceRegion.width + paddingX * 2) * metadata.width)
  );
  const height = Math.min(
    metadata.height - top,
    Math.ceil((faceRegion.height + paddingY * 2) * metadata.height)
  );

  await image
    .extract({ left, top, width, height })
    .toFile(outputPath);

  return outputPath;
}

// ============================================================
// 립싱크 영상을 원본 패널에 합성
// ============================================================

export interface CompositeOptions {
  originalImagePath: string;
  lipSyncVideoPath: string;
  outputVideoPath: string;
  faceRegion: BoundingBox;
  blendMode: 'replace' | 'blend'; // blend는 경계 부드럽게
  featherRadius: number; // 페더링 반경 (픽셀)
}

export async function compositeLipSyncToPanel(
  options: CompositeOptions
): Promise<string> {
  const {
    originalImagePath,
    lipSyncVideoPath,
    outputVideoPath,
    faceRegion,
    blendMode = 'blend',
    featherRadius = 10,
  } = options;

  const { spawn } = await import('child_process');

  return new Promise((resolve, reject) => {
    // 원본 이미지 위에 립싱크 영상 오버레이
    const overlayX = `${faceRegion.x}*main_w`;
    const overlayY = `${faceRegion.y}*main_h`;

    let filterComplex: string;

    if (blendMode === 'blend') {
      // 페더링 마스크로 자연스럽게 합성
      filterComplex = `[0:v]loop=loop=-1:size=1:start=0[bg];` +
        `[1:v]scale=${Math.round(faceRegion.width * 1920)}:${Math.round(faceRegion.height * 1080)}[face];` +
        `[bg][face]overlay=x=${overlayX}:y=${overlayY}:shortest=1[out]`;
    } else {
      // 단순 교체
      filterComplex = `[0:v]loop=loop=-1:size=1:start=0[bg];` +
        `[1:v]scale=${Math.round(faceRegion.width * 1920)}:${Math.round(faceRegion.height * 1080)}[face];` +
        `[bg][face]overlay=x=${overlayX}:y=${overlayY}:shortest=1[out]`;
    }

    const args = [
      '-i', originalImagePath,
      '-i', lipSyncVideoPath,
      '-filter_complex', filterComplex,
      '-map', '[out]',
      '-map', '1:a?',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '23',
      '-c:a', 'aac',
      '-shortest',
      '-y', outputVideoPath,
    ];

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(outputVideoPath);
      } else {
        reject(new Error(`Composite failed: ${stderr}`));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 배치 립싱크 생성
// ============================================================

export interface BatchLipSyncOptions {
  items: Array<{
    id: string;
    imagePath: string;
    audioPath: string;
    faceRegion?: BoundingBox;
  }>;
  outputDir: string;
  provider: LipSyncProvider;
  providerOptions?: Partial<SadTalkerOptions>;
  onProgress?: (current: number, total: number, status: string) => void;
}

export interface BatchLipSyncResult {
  results: Array<{
    id: string;
    success: boolean;
    result?: LipSyncResult;
    error?: string;
  }>;
  successCount: number;
  failCount: number;
}

export async function generateBatchLipSync(
  options: BatchLipSyncOptions
): Promise<BatchLipSyncResult> {
  const { items, outputDir, provider, providerOptions, onProgress } = options;

  await fs.mkdir(outputDir, { recursive: true });

  const results: BatchLipSyncResult['results'] = [];
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(i + 1, items.length, `Processing ${item.id}...`);

    const outputPath = path.join(outputDir, `lipsync_${item.id}.mp4`);

    try {
      // 얼굴 영역이 있으면 먼저 추출
      let processImagePath = item.imagePath;
      if (item.faceRegion) {
        const faceImagePath = path.join(outputDir, `face_${item.id}.png`);
        processImagePath = await extractFaceRegion(
          item.imagePath,
          item.faceRegion,
          faceImagePath
        );
      }

      const result = await generateLipSync({
        imagePath: processImagePath,
        audioPath: item.audioPath,
        outputPath,
        provider,
        faceRegion: item.faceRegion,
        ...providerOptions,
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
    if (i < items.length - 1) {
      await delay(2000);
    }
  }

  return {
    results,
    successCount,
    failCount,
  };
}

// ============================================================
// 유틸리티 함수
// ============================================================

async function getVideoDuration(videoPath: string): Promise<number> {
  const { spawn } = await import('child_process');

  return new Promise((resolve) => {
    const ffprobe = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      videoPath,
    ]);

    let output = '';
    ffprobe.stdout.on('data', (data) => {
      output += data.toString();
    });

    ffprobe.on('close', (code) => {
      if (code !== 0) {
        resolve(0);
        return;
      }
      const duration = parseFloat(output.trim());
      resolve(isNaN(duration) ? 0 : duration);
    });

    ffprobe.on('error', () => {
      resolve(0);
    });
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================
// 프로바이더 가용성 체크
// ============================================================

export function checkLipSyncProviderAvailability(): Record<LipSyncProvider, boolean> {
  return {
    sadtalker: !!REPLICATE_API_TOKEN,
    wav2lip: !!REPLICATE_API_TOKEN,
    sync_lipsync: !!SYNC_LIPSYNC_API_KEY,
    none: true,
  };
}

export function getRecommendedProvider(): LipSyncProvider {
  const availability = checkLipSyncProviderAvailability();

  if (availability.sync_lipsync) {
    return 'sync_lipsync'; // 최고 품질
  }
  if (availability.sadtalker) {
    return 'sadtalker'; // 좋은 품질, 저렴
  }
  if (availability.wav2lip) {
    return 'wav2lip'; // 기본
  }
  return 'none';
}
