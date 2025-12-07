// ============================================================
// WebtoonCinema Pro - Short Form Video Converter
// YouTube Shorts, TikTok, Instagram Reels 자동 변환
// ============================================================

import { spawn } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

// ============================================================
// 타입 정의
// ============================================================

export type ShortFormPlatform = 'youtube_shorts' | 'tiktok' | 'instagram_reels';

export interface PlatformSpec {
  width: number;
  height: number;
  maxDuration: number;
  aspectRatio: string;
  recommendedFps: number;
  maxFileSize: number; // MB
  captionPosition: 'center' | 'bottom';
}

export interface ShortFormOptions {
  sourceVideoPath: string;
  outputDir: string;
  platform: ShortFormPlatform;
  highlightMode: 'auto' | 'manual' | 'split';
  selectedScenes?: number[]; // manual 모드시 사용할 시작 시간들
  maxClips?: number; // split 모드시 최대 클립 수
  addCaptions: boolean;
  captionStyle: 'center' | 'bottom' | 'dynamic';
  subtitlePath?: string;
  watermarkPath?: string;
  watermarkPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  watermarkOpacity?: number;
  hookText?: string; // 시작 텍스트 오버레이
  endCardText?: string; // 종료 텍스트
  addBackgroundMusic?: boolean;
  bgmPath?: string;
  bgmVolume?: number;
}

export interface ShortFormResult {
  id: string;
  platform: ShortFormPlatform;
  outputPath: string;
  duration: number;
  startTime: number; // 원본에서의 시작 시간
  thumbnailPath?: string;
  metadata: {
    width: number;
    height: number;
    fileSize: number;
  };
}

export interface HighlightScene {
  startTime: number;
  endTime: number;
  score: number; // 하이라이트 점수
  reason: string;
}

// ============================================================
// 플랫폼 스펙
// ============================================================

export const PLATFORM_SPECS: Record<ShortFormPlatform, PlatformSpec> = {
  youtube_shorts: {
    width: 1080,
    height: 1920,
    maxDuration: 60,
    aspectRatio: '9:16',
    recommendedFps: 30,
    maxFileSize: 256,
    captionPosition: 'center',
  },
  tiktok: {
    width: 1080,
    height: 1920,
    maxDuration: 60, // 최대 10분이지만 60초 권장
    aspectRatio: '9:16',
    recommendedFps: 30,
    maxFileSize: 287,
    captionPosition: 'center',
  },
  instagram_reels: {
    width: 1080,
    height: 1920,
    maxDuration: 90,
    aspectRatio: '9:16',
    recommendedFps: 30,
    maxFileSize: 250,
    captionPosition: 'bottom',
  },
};

// ============================================================
// 메인 변환 함수
// ============================================================

export async function convertToShortForm(
  options: ShortFormOptions
): Promise<ShortFormResult[]> {
  const spec = PLATFORM_SPECS[options.platform];
  const outputPaths: ShortFormResult[] = [];

  await fs.mkdir(options.outputDir, { recursive: true });

  // 원본 비디오 길이 확인
  const sourceDuration = await getVideoDuration(options.sourceVideoPath);

  // 하이라이트 장면 추출
  let highlights: HighlightScene[];

  switch (options.highlightMode) {
    case 'auto':
      highlights = await detectHighlights(options.sourceVideoPath, spec.maxDuration);
      break;
    case 'manual':
      highlights = (options.selectedScenes || [0]).map((startTime) => ({
        startTime,
        endTime: Math.min(startTime + spec.maxDuration, sourceDuration),
        score: 1,
        reason: 'Manual selection',
      }));
      break;
    case 'split':
      highlights = splitIntoClips(sourceDuration, spec.maxDuration, options.maxClips || 5);
      break;
    default:
      highlights = [{ startTime: 0, endTime: Math.min(spec.maxDuration, sourceDuration), score: 1, reason: 'Default' }];
  }

  // 각 하이라이트를 숏폼으로 변환
  for (let i = 0; i < highlights.length; i++) {
    const highlight = highlights[i];
    const clipId = uuidv4();
    const outputPath = path.join(options.outputDir, `${options.platform}_${i + 1}_${clipId}.mp4`);

    try {
      await createShortFormClip({
        ...options,
        outputPath,
        startTime: highlight.startTime,
        duration: Math.min(highlight.endTime - highlight.startTime, spec.maxDuration),
        spec,
      });

      // 썸네일 생성
      const thumbnailPath = path.join(options.outputDir, `thumb_${clipId}.jpg`);
      await extractThumbnail(outputPath, thumbnailPath, 1);

      // 파일 크기 확인
      const stats = await fs.stat(outputPath);

      outputPaths.push({
        id: clipId,
        platform: options.platform,
        outputPath,
        duration: highlight.endTime - highlight.startTime,
        startTime: highlight.startTime,
        thumbnailPath,
        metadata: {
          width: spec.width,
          height: spec.height,
          fileSize: Math.round(stats.size / (1024 * 1024) * 100) / 100, // MB
        },
      });
    } catch (error) {
      console.error(`Failed to create clip ${i + 1}:`, error);
    }
  }

  return outputPaths;
}

// ============================================================
// 개별 클립 생성
// ============================================================

interface ClipCreationOptions extends ShortFormOptions {
  outputPath: string;
  startTime: number;
  duration: number;
  spec: PlatformSpec;
}

async function createShortFormClip(options: ClipCreationOptions): Promise<void> {
  const {
    sourceVideoPath,
    outputPath,
    startTime,
    duration,
    spec,
    addCaptions,
    captionStyle,
    subtitlePath,
    watermarkPath,
    watermarkPosition,
    watermarkOpacity = 0.7,
    hookText,
    endCardText,
    addBackgroundMusic,
    bgmPath,
    bgmVolume = 0.3,
  } = options;

  return new Promise((resolve, reject) => {
    const filters: string[] = [];

    // 1. 세로 비율로 크롭 + 스케일
    // 원본 중앙에서 9:16 비율로 크롭
    filters.push(
      `crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',scale=${spec.width}:${spec.height}`
    );

    // 2. 자막 추가
    if (addCaptions && subtitlePath) {
      const captionY = captionStyle === 'center' ? '(h-text_h)/2' : 'h-text_h-100';
      // ASS/SRT 자막 파일 사용
      filters.push(`subtitles='${subtitlePath.replace(/\\/g, '/').replace(/'/g, "\\'")}'`);
    }

    // 3. 훅 텍스트 추가 (처음 3초)
    if (hookText) {
      filters.push(
        `drawtext=text='${hookText}':fontsize=48:fontcolor=white:` +
        `x=(w-text_w)/2:y=100:enable='between(t,0,3)':` +
        `shadowcolor=black:shadowx=2:shadowy=2`
      );
    }

    // 4. 엔드 카드 텍스트 (마지막 3초)
    if (endCardText) {
      filters.push(
        `drawtext=text='${endCardText}':fontsize=36:fontcolor=white:` +
        `x=(w-text_w)/2:y=h-200:enable='gte(t,${duration - 3})':` +
        `shadowcolor=black:shadowx=2:shadowy=2`
      );
    }

    const filterComplex = filters.join(',');

    // 기본 인수
    const args: string[] = [
      '-ss', startTime.toString(),
      '-i', sourceVideoPath,
      '-t', duration.toString(),
    ];

    // 워터마크
    if (watermarkPath) {
      args.push('-i', watermarkPath);
    }

    // BGM
    if (addBackgroundMusic && bgmPath) {
      args.push('-i', bgmPath);
    }

    // 필터
    if (watermarkPath) {
      const wmPos = getWatermarkPosition(watermarkPosition, spec);
      const wmFilter = `[1:v]scale=100:-1,format=rgba,colorchannelmixer=aa=${watermarkOpacity}[wm];` +
        `[0:v]${filterComplex}[main];[main][wm]overlay=${wmPos}`;
      args.push('-filter_complex', wmFilter);
    } else {
      args.push('-vf', filterComplex);
    }

    // 오디오 믹싱
    if (addBackgroundMusic && bgmPath) {
      const audioInputIndex = watermarkPath ? 2 : 1;
      args.push(
        '-filter_complex',
        `[0:a]volume=1[a0];[${audioInputIndex}:a]volume=${bgmVolume},aloop=loop=-1:size=2e+09[a1];` +
        `[a0][a1]amix=inputs=2:duration=first[aout]`,
        '-map', '[aout]'
      );
    } else {
      args.push('-c:a', 'aac', '-b:a', '128k');
    }

    // 출력 설정
    args.push(
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '23',
      '-r', spec.recommendedFps.toString(),
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-y',
      outputPath
    );

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg failed: ${stderr.slice(-500)}`));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 하이라이트 감지
// ============================================================

async function detectHighlights(
  videoPath: string,
  maxDuration: number
): Promise<HighlightScene[]> {
  // 오디오 분석으로 피크 감지
  const audioPeaks = await detectAudioPeaks(videoPath);

  // 장면 변화 감지
  const sceneChanges = await detectSceneChanges(videoPath);

  // 두 정보를 결합하여 하이라이트 점수 계산
  const duration = await getVideoDuration(videoPath);
  const segments: HighlightScene[] = [];

  // 비디오를 maxDuration 단위로 분할
  const numSegments = Math.ceil(duration / maxDuration);

  for (let i = 0; i < numSegments; i++) {
    const startTime = i * maxDuration;
    const endTime = Math.min((i + 1) * maxDuration, duration);

    // 해당 구간의 오디오 피크 수
    const peaksInSegment = audioPeaks.filter(
      (peak) => peak >= startTime && peak < endTime
    ).length;

    // 해당 구간의 장면 변화 수
    const changesInSegment = sceneChanges.filter(
      (change) => change >= startTime && change < endTime
    ).length;

    // 점수 계산 (피크와 장면 변화가 많을수록 높음)
    const score = peaksInSegment * 2 + changesInSegment;

    segments.push({
      startTime,
      endTime,
      score,
      reason: `${peaksInSegment} audio peaks, ${changesInSegment} scene changes`,
    });
  }

  // 점수순 정렬 후 상위 5개 반환
  return segments
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

async function detectAudioPeaks(videoPath: string): Promise<number[]> {
  return new Promise((resolve) => {
    const peaks: number[] = [];

    const ffmpeg = spawn('ffmpeg', [
      '-i', videoPath,
      '-af', 'silencedetect=noise=-30dB:d=0.5',
      '-f', 'null',
      '-',
    ]);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', () => {
      // silence_end 시간 추출 (소리가 시작되는 시점 = 피크)
      const regex = /silence_end: (\d+\.?\d*)/g;
      let match;
      while ((match = regex.exec(stderr)) !== null) {
        peaks.push(parseFloat(match[1]));
      }
      resolve(peaks);
    });

    ffmpeg.on('error', () => resolve([]));
  });
}

async function detectSceneChanges(videoPath: string): Promise<number[]> {
  return new Promise((resolve) => {
    const changes: number[] = [];

    const ffmpeg = spawn('ffmpeg', [
      '-i', videoPath,
      '-vf', 'select=\'gt(scene,0.3)\',showinfo',
      '-f', 'null',
      '-',
    ]);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', () => {
      // pts_time 추출
      const regex = /pts_time:(\d+\.?\d*)/g;
      let match;
      while ((match = regex.exec(stderr)) !== null) {
        changes.push(parseFloat(match[1]));
      }
      resolve(changes);
    });

    ffmpeg.on('error', () => resolve([]));
  });
}

function splitIntoClips(
  totalDuration: number,
  clipDuration: number,
  maxClips: number
): HighlightScene[] {
  const clips: HighlightScene[] = [];
  const numClips = Math.min(Math.ceil(totalDuration / clipDuration), maxClips);

  for (let i = 0; i < numClips; i++) {
    const startTime = i * clipDuration;
    const endTime = Math.min((i + 1) * clipDuration, totalDuration);

    clips.push({
      startTime,
      endTime,
      score: numClips - i, // 앞 클립이 점수 높음
      reason: `Clip ${i + 1} of ${numClips}`,
    });
  }

  return clips;
}

// ============================================================
// 유틸리티 함수
// ============================================================

async function getVideoDuration(videoPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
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
        resolve(60); // 기본값
        return;
      }
      const duration = parseFloat(output.trim());
      resolve(isNaN(duration) ? 60 : duration);
    });

    ffprobe.on('error', () => resolve(60));
  });
}

async function extractThumbnail(
  videoPath: string,
  outputPath: string,
  timeSeconds: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', [
      '-ss', timeSeconds.toString(),
      '-i', videoPath,
      '-vframes', '1',
      '-q:v', '2',
      '-y',
      outputPath,
    ]);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error('Thumbnail extraction failed'));
      }
    });

    ffmpeg.on('error', reject);
  });
}

function getWatermarkPosition(
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right',
  spec: PlatformSpec
): string {
  const margin = 20;
  const positions: Record<string, string> = {
    'top-left': `${margin}:${margin}`,
    'top-right': `W-w-${margin}:${margin}`,
    'bottom-left': `${margin}:H-h-${margin}`,
    'bottom-right': `W-w-${margin}:H-h-${margin}`,
  };
  return positions[position] || positions['bottom-right'];
}

// ============================================================
// 배치 변환
// ============================================================

export interface BatchShortFormOptions {
  sourceVideoPath: string;
  outputDir: string;
  platforms: ShortFormPlatform[];
  highlightMode: 'auto' | 'manual' | 'split';
  selectedScenes?: number[];
  addCaptions: boolean;
  subtitlePath?: string;
  onProgress?: (platform: ShortFormPlatform, progress: number) => void;
}

export interface BatchShortFormResult {
  results: Record<ShortFormPlatform, ShortFormResult[]>;
  totalClips: number;
}

export async function convertToAllPlatforms(
  options: BatchShortFormOptions
): Promise<BatchShortFormResult> {
  const results: Record<ShortFormPlatform, ShortFormResult[]> = {
    youtube_shorts: [],
    tiktok: [],
    instagram_reels: [],
  };

  let totalClips = 0;

  for (const platform of options.platforms) {
    options.onProgress?.(platform, 0);

    const platformOutputDir = path.join(options.outputDir, platform);

    const platformResults = await convertToShortForm({
      sourceVideoPath: options.sourceVideoPath,
      outputDir: platformOutputDir,
      platform,
      highlightMode: options.highlightMode,
      selectedScenes: options.selectedScenes,
      addCaptions: options.addCaptions,
      subtitlePath: options.subtitlePath,
      captionStyle: PLATFORM_SPECS[platform].captionPosition,
      watermarkPosition: 'bottom-right',
    });

    results[platform] = platformResults;
    totalClips += platformResults.length;

    options.onProgress?.(platform, 100);
  }

  return { results, totalClips };
}

// ============================================================
// 플랫폼별 최적화 권장사항
// ============================================================

export function getPlatformRecommendations(platform: ShortFormPlatform): {
  tips: string[];
  bestPractices: string[];
  avoidList: string[];
} {
  const recommendations: Record<ShortFormPlatform, ReturnType<typeof getPlatformRecommendations>> = {
    youtube_shorts: {
      tips: [
        '첫 3초에 시청자 관심 끌기',
        '세로형 자막 사용',
        '60초 이내 권장',
        '#Shorts 해시태그 필수',
      ],
      bestPractices: [
        '명확한 시작과 끝',
        '빠른 페이스',
        '자막은 중앙 배치',
        '루프 가능한 엔딩',
      ],
      avoidList: [
        '가로형 영상 그대로 사용',
        '너무 작은 자막',
        '느린 도입부',
      ],
    },
    tiktok: {
      tips: [
        '트렌딩 사운드 활용',
        '훅(Hook) 3초 이내',
        '댓글 유도 멘트',
        '스티치/듀엣 고려',
      ],
      bestPractices: [
        '빠른 편집',
        '중앙 대형 자막',
        '감정 표현 강조',
        '마지막에 질문하기',
      ],
      avoidList: [
        '로고 워터마크 과다',
        '저화질 영상',
        '긴 인트로',
      ],
    },
    instagram_reels: {
      tips: [
        '첫 프레임이 썸네일',
        '음악 필수',
        '해시태그 3-5개',
        '90초 활용 가능',
      ],
      bestPractices: [
        '시각적으로 화려하게',
        '깔끔한 편집',
        '하단 자막',
        '스토리 연계',
      ],
      avoidList: [
        'TikTok 워터마크',
        '저품질 콘텐츠',
        '과도한 텍스트',
      ],
    },
  };

  return recommendations[platform];
}
