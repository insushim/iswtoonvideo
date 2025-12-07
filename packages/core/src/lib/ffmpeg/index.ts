// ============================================================
// WebtoonCinema Pro - FFmpeg Video Generation System
// Ken Burns 효과, 전환, 자막, 오디오 믹싱
// ============================================================

import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  Panel,
  KenBurnsEffect,
  TransitionType,
  SubtitleSettings,
  ColorGradingSettings,
  ExportQuality,
  ExportFormat,
  AspectRatio,
  AudioSegment,
  WatermarkSettings,
} from '../../types';

// ============================================================
// 설정
// ============================================================

const FFMPEG_PATH = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE_PATH = process.env.FFPROBE_PATH || 'ffprobe';

export const RESOLUTION_MAP: Record<ExportQuality, { width: number; height: number }> = {
  '480p': { width: 854, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '1440p': { width: 2560, height: 1440 },
  '4k': { width: 3840, height: 2160 },
};

export const ASPECT_RATIO_MAP: Record<AspectRatio, { width: number; height: number }> = {
  '16:9': { width: 16, height: 9 },
  '9:16': { width: 9, height: 16 },
  '4:3': { width: 4, height: 3 },
  '1:1': { width: 1, height: 1 },
  '21:9': { width: 21, height: 9 },
};

// ============================================================
// 타입 정의
// ============================================================

export interface VideoGenerationOptions {
  panels: Panel[];
  outputPath: string;
  quality: ExportQuality;
  format: ExportFormat;
  aspectRatio: AspectRatio;
  fps?: number;
  subtitleSettings?: SubtitleSettings;
  watermarkSettings?: WatermarkSettings;
  tempDir?: string;
  onProgress?: (progress: number) => void;
}

export interface KenBurnsOptions {
  effect: KenBurnsEffect;
  intensity: number; // 0 to 1
  duration: number;
}

export interface TransitionOptions {
  type: TransitionType;
  duration: number;
}

export interface AudioMixOptions {
  segments: AudioSegment[];
  outputPath: string;
  totalDuration: number;
  duckingEnabled?: boolean;
  duckingAmount?: number; // dB
}

// ============================================================
// Ken Burns 효과 필터 생성
// ============================================================

export function generateKenBurnsFilter(
  options: KenBurnsOptions,
  inputWidth: number,
  inputHeight: number,
  outputWidth: number,
  outputHeight: number
): string {
  const { effect, intensity, duration } = options;
  const frames = Math.floor(duration * 30); // 30fps 기준

  // 줌 양 계산 (intensity에 따라)
  const zoomAmount = 1 + intensity * 0.15; // 최대 15% 줌
  const panAmount = intensity * 0.1; // 최대 10% 이동

  // 이미지를 출력 해상도보다 크게 스케일
  const scaleFactor = Math.max(outputWidth / inputWidth, outputHeight / inputHeight) * zoomAmount;
  const scaledWidth = Math.ceil(inputWidth * scaleFactor);
  const scaledHeight = Math.ceil(inputHeight * scaleFactor);

  switch (effect) {
    case 'zoomIn':
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='min(zoom+${(zoomAmount - 1) / frames},${zoomAmount})':` +
        `x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'zoomOut':
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='if(lte(zoom,1.0),${zoomAmount},max(1.001,zoom-${(zoomAmount - 1) / frames}))':` +
        `x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'panLeft':
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='1.1':` +
        `x='max(0,(iw-iw/zoom)*${1 - panAmount}-((iw-iw/zoom)*${panAmount}*on/${frames}))':` +
        `y='(ih-ih/zoom)/2':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'panRight':
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='1.1':` +
        `x='min((iw-iw/zoom),(iw-iw/zoom)*${panAmount}+((iw-iw/zoom)*${panAmount}*on/${frames}))':` +
        `y='(ih-ih/zoom)/2':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'panUp':
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='1.1':` +
        `x='(iw-iw/zoom)/2':` +
        `y='max(0,(ih-ih/zoom)*${1 - panAmount}-((ih-ih/zoom)*${panAmount}*on/${frames}))':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'panDown':
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='1.1':` +
        `x='(iw-iw/zoom)/2':` +
        `y='min((ih-ih/zoom),(ih-ih/zoom)*${panAmount}+((ih-ih/zoom)*${panAmount}*on/${frames}))':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'subtle':
      // 미세한 랜덤 움직임
      return `scale=${scaledWidth}:${scaledHeight},` +
        `zoompan=z='1.03+0.02*sin(2*PI*on/${frames})':` +
        `x='(iw-iw/zoom)/2+10*sin(2*PI*on/${frames})':` +
        `y='(ih-ih/zoom)/2+10*cos(2*PI*on/${frames})':` +
        `d=${frames}:s=${outputWidth}x${outputHeight}:fps=30`;

    case 'none':
    default:
      return `scale=${outputWidth}:${outputHeight}:force_original_aspect_ratio=decrease,` +
        `pad=${outputWidth}:${outputHeight}:(ow-iw)/2:(oh-ih)/2:black`;
  }
}

// ============================================================
// 전환 효과 필터 생성
// ============================================================

export function generateTransitionFilter(
  type: TransitionType,
  duration: number,
  offset: number
): string {
  const frames = Math.floor(duration * 30);

  switch (type) {
    case 'fade':
    case 'crossfade':
      return `xfade=transition=fade:duration=${duration}:offset=${offset}`;

    case 'fadeblack':
      return `xfade=transition=fadeblack:duration=${duration}:offset=${offset}`;

    case 'fadewhite':
      return `xfade=transition=fadewhite:duration=${duration}:offset=${offset}`;

    case 'wipeleft':
      return `xfade=transition=wipeleft:duration=${duration}:offset=${offset}`;

    case 'wiperight':
      return `xfade=transition=wiperight:duration=${duration}:offset=${offset}`;

    case 'wipeup':
      return `xfade=transition=wipeup:duration=${duration}:offset=${offset}`;

    case 'wipedown':
      return `xfade=transition=wipedown:duration=${duration}:offset=${offset}`;

    case 'slideleft':
      return `xfade=transition=slideleft:duration=${duration}:offset=${offset}`;

    case 'slideright':
      return `xfade=transition=slideright:duration=${duration}:offset=${offset}`;

    case 'circleopen':
      return `xfade=transition=circleopen:duration=${duration}:offset=${offset}`;

    case 'circleclose':
      return `xfade=transition=circleclose:duration=${duration}:offset=${offset}`;

    case 'dissolve':
      return `xfade=transition=dissolve:duration=${duration}:offset=${offset}`;

    case 'pixelize':
      return `xfade=transition=pixelize:duration=${duration}:offset=${offset}`;

    case 'radial':
      return `xfade=transition=radial:duration=${duration}:offset=${offset}`;

    case 'zoom':
      return `xfade=transition=zoomin:duration=${duration}:offset=${offset}`;

    case 'shake':
      // shake는 xfade에 없으므로 wipeleft로 대체
      return `xfade=transition=wipeleft:duration=${duration}:offset=${offset}`;

    case 'glitch':
      // glitch는 pixelize로 대체
      return `xfade=transition=pixelize:duration=${duration}:offset=${offset}`;

    case 'blur':
      // blur는 fade로 대체
      return `xfade=transition=fade:duration=${duration}:offset=${offset}`;

    case 'heart_wipe':
      return `xfade=transition=circleopen:duration=${duration}:offset=${offset}`;

    case 'star_wipe':
      return `xfade=transition=radial:duration=${duration}:offset=${offset}`;

    case 'none':
    default:
      return '';
  }
}

// ============================================================
// 컬러 그레이딩 필터 생성
// ============================================================

export function generateColorGradingFilter(settings: ColorGradingSettings): string {
  const filters: string[] = [];

  // 밝기, 대비, 채도
  filters.push(
    `eq=brightness=${settings.brightness - 1}:contrast=${settings.contrast}:saturation=${settings.saturation}`
  );

  // 색온도 (근사치)
  if (settings.temperature !== 6500) {
    const tempDiff = (settings.temperature - 6500) / 1000;
    if (tempDiff > 0) {
      // 따뜻하게 (주황색 추가)
      filters.push(`colorbalance=rs=${tempDiff * 0.1}:gs=${tempDiff * 0.05}:bs=${-tempDiff * 0.1}`);
    } else {
      // 차갑게 (파란색 추가)
      filters.push(`colorbalance=rs=${tempDiff * 0.1}:gs=${tempDiff * 0.05}:bs=${-tempDiff * 0.1}`);
    }
  }

  // 비네트
  if (settings.vignette > 0) {
    filters.push(`vignette=PI/${4 - settings.vignette * 2}`);
  }

  return filters.join(',');
}

// ============================================================
// 자막 필터 생성
// ============================================================

export interface SubtitleEntry {
  text: string;
  startTime: number;
  endTime: number;
  speaker?: string;
}

export async function generateSubtitleFile(
  entries: SubtitleEntry[],
  outputPath: string,
  format: 'srt' | 'ass' = 'ass',
  settings?: SubtitleSettings
): Promise<string> {
  if (format === 'srt') {
    const srtContent = entries
      .map((entry, index) => {
        const start = formatSrtTime(entry.startTime);
        const end = formatSrtTime(entry.endTime);
        const text = entry.speaker ? `[${entry.speaker}] ${entry.text}` : entry.text;
        return `${index + 1}\n${start} --> ${end}\n${text}\n`;
      })
      .join('\n');

    await fs.writeFile(outputPath, srtContent, 'utf-8');
  } else {
    // ASS 포맷 (고급 스타일링)
    const assContent = generateAssSubtitle(entries, settings);
    await fs.writeFile(outputPath, assContent, 'utf-8');
  }

  return outputPath;
}

function generateAssSubtitle(entries: SubtitleEntry[], settings?: SubtitleSettings): string {
  const fontName = settings?.fontFamily || 'NanumGothic';
  const fontSize = settings?.fontSize || 24;
  const primaryColor = hexToAss(settings?.color || '#FFFFFF');
  const outlineColor = hexToAss(settings?.outlineColor || '#000000');
  const outlineWidth = settings?.outlineWidth || 2;
  const marginV = settings?.marginBottom || 30;

  const header = `[Script Info]
Title: WebtoonCinema Subtitles
ScriptType: v4.00+
Collisions: Normal
PlayDepth: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${fontSize},${primaryColor},${primaryColor},${outlineColor},&H80000000,${settings?.fontWeight === 'bold' ? 1 : 0},0,0,0,100,100,0,0,1,${outlineWidth},1,2,10,10,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = entries
    .map((entry) => {
      const start = formatAssTime(entry.startTime);
      const end = formatAssTime(entry.endTime);
      let text = entry.text.replace(/\n/g, '\\N');

      // 애니메이션 효과
      if (settings?.animation === 'fade') {
        text = `{\\fad(200,200)}${text}`;
      } else if (settings?.animation === 'typewriter') {
        const charDelay = Math.floor(((entry.endTime - entry.startTime) * 1000) / text.length);
        text = `{\\k${charDelay}}${text}`;
      }

      return `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`;
    })
    .join('\n');

  return header + events;
}

function formatSrtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

function formatAssTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${pad(m)}:${s.toFixed(2).padStart(5, '0')}`;
}

function pad(num: number, length: number = 2): string {
  return num.toString().padStart(length, '0');
}

function hexToAss(hex: string): string {
  // #RRGGBB → &HBBGGRR (ASS 포맷)
  const r = hex.slice(1, 3);
  const g = hex.slice(3, 5);
  const b = hex.slice(5, 7);
  return `&H${b}${g}${r}`;
}

// ============================================================
// 오디오 믹싱
// ============================================================

export async function mixAudio(options: AudioMixOptions): Promise<string> {
  const { segments, outputPath, totalDuration, duckingEnabled, duckingAmount = -6 } = options;

  if (segments.length === 0) {
    // 무음 오디오 생성
    return await generateSilence(totalDuration, outputPath);
  }

  // 복잡한 필터 그래프 구성
  const inputs: string[] = [];
  const filterParts: string[] = [];

  // 타입별로 분류
  const dialogueSegments = segments.filter((s) => s.type === 'dialogue');
  const bgmSegments = segments.filter((s) => s.type === 'bgm');
  const sfxSegments = segments.filter((s) => s.type === 'sfx');
  const ambientSegments = segments.filter((s) => s.type === 'ambient');

  let inputIndex = 0;

  // 대사 오디오 처리
  for (const segment of dialogueSegments) {
    inputs.push('-i', segment.path);
    const delay = Math.floor(segment.startTime * 1000);
    filterParts.push(
      `[${inputIndex}]adelay=${delay}|${delay},volume=${segment.volume}[d${inputIndex}]`
    );
    inputIndex++;
  }

  // BGM 처리 (덕킹 적용)
  for (const segment of bgmSegments) {
    inputs.push('-i', segment.path);

    let bgmFilter = `[${inputIndex}]`;

    // 루프 처리
    if (segment.loop) {
      const loops = Math.ceil(totalDuration / (segment.endTime - segment.startTime));
      bgmFilter += `aloop=loop=${loops}:size=2e+09,`;
    }

    // 트림 및 딜레이
    const delay = Math.floor(segment.startTime * 1000);
    bgmFilter += `atrim=0:${totalDuration},adelay=${delay}|${delay},volume=${segment.volume}`;

    // 페이드 인/아웃
    if (segment.fadeIn) {
      bgmFilter += `,afade=t=in:d=${segment.fadeIn}`;
    }
    if (segment.fadeOut) {
      bgmFilter += `,afade=t=out:st=${segment.endTime - segment.fadeOut}:d=${segment.fadeOut}`;
    }

    // 덕킹 (대사 있을 때 볼륨 낮춤)
    if (duckingEnabled && dialogueSegments.length > 0) {
      // 사이드체인 컴프레서로 덕킹 구현
      // 여기서는 간단히 볼륨 조절로 대체
      bgmFilter += `,volume=${Math.pow(10, duckingAmount / 20)}`;
    }

    filterParts.push(`${bgmFilter}[b${inputIndex}]`);
    inputIndex++;
  }

  // SFX 처리
  for (const segment of sfxSegments) {
    inputs.push('-i', segment.path);
    const delay = Math.floor(segment.startTime * 1000);
    filterParts.push(
      `[${inputIndex}]adelay=${delay}|${delay},volume=${segment.volume}[s${inputIndex}]`
    );
    inputIndex++;
  }

  // 앰비언트 처리
  for (const segment of ambientSegments) {
    inputs.push('-i', segment.path);
    const delay = Math.floor(segment.startTime * 1000);
    let filter = `[${inputIndex}]`;
    if (segment.loop) {
      const loops = Math.ceil(totalDuration / (segment.endTime - segment.startTime));
      filter += `aloop=loop=${loops}:size=2e+09,`;
    }
    filter += `atrim=0:${totalDuration},adelay=${delay}|${delay},volume=${segment.volume}[a${inputIndex}]`;
    filterParts.push(filter);
    inputIndex++;
  }

  // 모든 트랙 믹싱
  const mixInputs: string[] = [];
  segments.forEach((_, i) => {
    const prefix =
      dialogueSegments.includes(segments[i])
        ? 'd'
        : bgmSegments.includes(segments[i])
        ? 'b'
        : sfxSegments.includes(segments[i])
        ? 's'
        : 'a';
    mixInputs.push(`[${prefix}${i}]`);
  });

  if (mixInputs.length > 0) {
    filterParts.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest[out]`);
  }

  const filterComplex = filterParts.join(';');

  return new Promise((resolve, reject) => {
    const args = [
      ...inputs,
      '-filter_complex',
      filterComplex,
      '-map',
      '[out]',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(outputPath);
      } else {
        reject(new Error(`Audio mixing failed: ${stderr}`));
      }
    });

    ffmpeg.on('error', (err) => {
      reject(err);
    });
  });
}

async function generateSilence(duration: number, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = [
      '-f',
      'lavfi',
      '-i',
      `anullsrc=channel_layout=stereo:sample_rate=44100`,
      '-t',
      duration.toString(),
      '-c:a',
      'aac',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(outputPath);
      } else {
        reject(new Error('Failed to generate silence'));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 패널 비디오 클립 생성
// ============================================================

export interface PanelClipOptions {
  imagePath: string;
  outputPath: string;
  duration: number;
  kenBurns: KenBurnsOptions;
  colorGrading?: ColorGradingSettings;
  width: number;
  height: number;
}

export async function createPanelClip(options: PanelClipOptions): Promise<string> {
  const { imagePath, outputPath, duration, kenBurns, colorGrading, width, height } = options;

  // 원본 이미지 크기 가져오기
  const { width: inputWidth, height: inputHeight } = await getImageDimensions(imagePath);

  const filters: string[] = [];

  // Ken Burns 효과
  const kenBurnsFilter = generateKenBurnsFilter(kenBurns, inputWidth, inputHeight, width, height);
  filters.push(kenBurnsFilter);

  // 컬러 그레이딩
  if (colorGrading) {
    filters.push(generateColorGradingFilter(colorGrading));
  }

  // 픽셀 포맷 변환 (호환성)
  filters.push('format=yuv420p');

  const filterComplex = filters.join(',');

  return new Promise((resolve, reject) => {
    const args = [
      '-loop',
      '1',
      '-i',
      imagePath,
      '-vf',
      filterComplex,
      '-t',
      duration.toString(),
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(outputPath);
      } else {
        reject(new Error(`Panel clip creation failed: ${stderr}`));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 전체 영상 생성
// ============================================================

export async function generateVideo(options: VideoGenerationOptions): Promise<string> {
  const {
    panels,
    outputPath,
    quality,
    format,
    aspectRatio,
    fps = 30,
    subtitleSettings,
    watermarkSettings,
    tempDir = './tmp',
    onProgress,
  } = options;

  const resolution = RESOLUTION_MAP[quality];
  const ratio = ASPECT_RATIO_MAP[aspectRatio];

  // 종횡비에 맞는 해상도 계산
  const outputWidth = resolution.width;
  const outputHeight = Math.round((resolution.width * ratio.height) / ratio.width);

  await fs.mkdir(tempDir, { recursive: true });

  const clipPaths: string[] = [];
  const totalPanels = panels.length;

  // 1. 각 패널의 비디오 클립 생성
  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    onProgress?.(((i + 1) / (totalPanels * 2)) * 50); // 0-50%

    const clipPath = path.join(tempDir, `clip_${i}.mp4`);

    await createPanelClip({
      imagePath: panel.expandedImagePath || panel.processedImagePath || panel.originalImagePath,
      outputPath: clipPath,
      duration: panel.settings.duration,
      kenBurns: {
        effect: panel.settings.kenBurnsEffect,
        intensity: panel.settings.kenBurnsIntensity,
        duration: panel.settings.duration,
      },
      colorGrading: panel.settings.colorGrading,
      width: outputWidth,
      height: outputHeight,
    });

    clipPaths.push(clipPath);
  }

  // 2. 클립들을 전환 효과와 함께 연결
  onProgress?.(55);

  const concatenatedPath = path.join(tempDir, 'concatenated.mp4');
  await concatenateWithTransitions(clipPaths, panels, concatenatedPath, outputWidth, outputHeight);

  // 3. 오디오 믹싱
  onProgress?.(70);

  const allAudioSegments = panels.flatMap((p) => p.audioSegments);
  const totalDuration = panels.reduce((sum, p) => sum + p.settings.duration, 0);

  const mixedAudioPath = path.join(tempDir, 'mixed_audio.aac');
  await mixAudio({
    segments: allAudioSegments,
    outputPath: mixedAudioPath,
    totalDuration,
    duckingEnabled: true,
    duckingAmount: -6,
  });

  // 4. 비디오와 오디오 결합
  onProgress?.(85);

  const withAudioPath = path.join(tempDir, 'with_audio.mp4');
  await mergeVideoAudio(concatenatedPath, mixedAudioPath, withAudioPath);

  // 5. 자막 추가 (있는 경우)
  let currentPath = withAudioPath;

  if (subtitleSettings?.enabled) {
    onProgress?.(90);

    const subtitleEntries: SubtitleEntry[] = [];
    let currentTime = 0;

    for (const panel of panels) {
      for (const dialogue of panel.dialogues) {
        if (dialogue.type !== 'sfx') {
          subtitleEntries.push({
            text: dialogue.text,
            startTime: currentTime,
            endTime: currentTime + dialogue.estimatedDuration,
            speaker: dialogue.speakerName || undefined,
          });
        }
        currentTime += dialogue.estimatedDuration;
      }
    }

    if (subtitleEntries.length > 0) {
      const subtitlePath = path.join(tempDir, 'subtitles.ass');
      await generateSubtitleFile(subtitleEntries, subtitlePath, 'ass', subtitleSettings);

      const withSubtitlesPath = path.join(tempDir, 'with_subtitles.mp4');
      await addSubtitles(currentPath, subtitlePath, withSubtitlesPath);
      currentPath = withSubtitlesPath;
    }
  }

  // 6. 워터마크 추가 (있는 경우)
  if (watermarkSettings?.enabled) {
    onProgress?.(95);

    const withWatermarkPath = path.join(tempDir, 'with_watermark.mp4');
    await addWatermark(currentPath, watermarkSettings, withWatermarkPath, outputWidth, outputHeight);
    currentPath = withWatermarkPath;
  }

  // 7. 최종 인코딩
  onProgress?.(98);

  await finalEncode(currentPath, outputPath, format, quality);

  onProgress?.(100);

  return outputPath;
}

// ============================================================
// 클립 연결 (전환 효과 포함)
// ============================================================

async function concatenateWithTransitions(
  clipPaths: string[],
  panels: Panel[],
  outputPath: string,
  width: number,
  height: number
): Promise<string> {
  if (clipPaths.length === 0) {
    throw new Error('No clips to concatenate');
  }

  if (clipPaths.length === 1) {
    await fs.copyFile(clipPaths[0], outputPath);
    return outputPath;
  }

  // concat demuxer 방식 사용 (빠르지만 전환 효과 없음)
  // 전환 효과가 필요한 경우 xfade 필터 사용

  const hasTransitions = panels.some((p) => p.settings.transitionOut !== 'none');

  if (!hasTransitions) {
    // 단순 연결
    const concatFilePath = path.join(path.dirname(outputPath), 'concat.txt');
    const concatContent = clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n');
    await fs.writeFile(concatFilePath, concatContent);

    return new Promise((resolve, reject) => {
      const args = [
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatFilePath,
        '-c',
        'copy',
        '-y',
        outputPath,
      ];

      const ffmpeg = spawn(FFMPEG_PATH, args);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Concatenation failed'));
        }
      });

      ffmpeg.on('error', reject);
    });
  }

  // xfade로 전환 효과 적용 (순차적으로)
  let currentPath = clipPaths[0];
  let currentOffset = panels[0].settings.duration;

  for (let i = 1; i < clipPaths.length; i++) {
    const prevPanel = panels[i - 1];
    const transitionDuration = prevPanel.settings.transitionDuration;
    const transitionType = prevPanel.settings.transitionOut;

    if (transitionType === 'none' || transitionDuration === 0) {
      // 단순 연결
      const tempOutput = path.join(path.dirname(outputPath), `transition_${i}.mp4`);
      await simpleConcatenate([currentPath, clipPaths[i]], tempOutput);
      currentPath = tempOutput;
    } else {
      // xfade 적용
      const tempOutput = path.join(path.dirname(outputPath), `transition_${i}.mp4`);
      await applyXfade(
        currentPath,
        clipPaths[i],
        tempOutput,
        transitionType,
        transitionDuration,
        currentOffset - transitionDuration
      );
      currentPath = tempOutput;
    }

    currentOffset += panels[i].settings.duration - (transitionType !== 'none' ? transitionDuration : 0);
  }

  await fs.copyFile(currentPath, outputPath);
  return outputPath;
}

async function simpleConcatenate(inputPaths: string[], outputPath: string): Promise<void> {
  const concatFilePath = outputPath + '.txt';
  const concatContent = inputPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n');
  await fs.writeFile(concatFilePath, concatContent);

  return new Promise((resolve, reject) => {
    const args = ['-f', 'concat', '-safe', '0', '-i', concatFilePath, '-c', 'copy', '-y', outputPath];

    const ffmpeg = spawn(FFMPEG_PATH, args);
    ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Simple concat failed'))));
    ffmpeg.on('error', reject);
  });
}

async function applyXfade(
  input1: string,
  input2: string,
  outputPath: string,
  transition: TransitionType,
  duration: number,
  offset: number
): Promise<void> {
  const transitionFilter = generateTransitionFilter(transition, duration, offset);

  return new Promise((resolve, reject) => {
    const args = [
      '-i',
      input1,
      '-i',
      input2,
      '-filter_complex',
      transitionFilter,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '23',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`xfade failed for transition ${transition}`));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 비디오/오디오 결합
// ============================================================

async function mergeVideoAudio(
  videoPath: string,
  audioPath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [
      '-i',
      videoPath,
      '-i',
      audioPath,
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-shortest',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error('Video/audio merge failed'));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 자막 추가
// ============================================================

async function addSubtitles(
  videoPath: string,
  subtitlePath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [
      '-i',
      videoPath,
      '-vf',
      `ass='${subtitlePath.replace(/'/g, "'\\''").replace(/\\/g, '/')}'`,
      '-c:a',
      'copy',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Subtitle addition failed: ${stderr}`));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 워터마크 추가
// ============================================================

async function addWatermark(
  videoPath: string,
  settings: WatermarkSettings,
  outputPath: string,
  videoWidth: number,
  videoHeight: number
): Promise<void> {
  const { imagePath, text, position, opacity, scale } = settings;

  // 위치 계산
  const positionMap: Record<string, string> = {
    'top-left': 'x=10:y=10',
    'top-right': `x=W-w-10:y=10`,
    'bottom-left': 'x=10:y=H-h-10',
    'bottom-right': 'x=W-w-10:y=H-h-10',
    center: 'x=(W-w)/2:y=(H-h)/2',
  };

  const pos = positionMap[position] || positionMap['bottom-right'];

  return new Promise((resolve, reject) => {
    let filter: string;

    if (imagePath) {
      // 이미지 워터마크
      filter = `[1:v]scale=iw*${scale}:-1,format=rgba,colorchannelmixer=aa=${opacity}[wm];[0:v][wm]overlay=${pos}`;

      const args = [
        '-i',
        videoPath,
        '-i',
        imagePath,
        '-filter_complex',
        filter,
        '-c:a',
        'copy',
        '-y',
        outputPath,
      ];

      const ffmpeg = spawn(FFMPEG_PATH, args);
      ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Watermark failed'))));
      ffmpeg.on('error', reject);
    } else if (text) {
      // 텍스트 워터마크
      const fontSize = Math.round(videoHeight * 0.03 * scale);
      filter = `drawtext=text='${text}':fontsize=${fontSize}:fontcolor=white@${opacity}:${pos.replace(/:/g, ':')}`;

      const args = ['-i', videoPath, '-vf', filter, '-c:a', 'copy', '-y', outputPath];

      const ffmpeg = spawn(FFMPEG_PATH, args);
      ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Text watermark failed'))));
      ffmpeg.on('error', reject);
    } else {
      // 워터마크 없음
      resolve();
    }
  });
}

// ============================================================
// 최종 인코딩
// ============================================================

async function finalEncode(
  inputPath: string,
  outputPath: string,
  format: ExportFormat,
  quality: ExportQuality
): Promise<void> {
  const codecMap: Record<ExportFormat, { codec: string; ext: string }> = {
    mp4: { codec: 'libx264', ext: 'mp4' },
    webm: { codec: 'libvpx-vp9', ext: 'webm' },
    mov: { codec: 'libx264', ext: 'mov' },
    gif: { codec: 'gif', ext: 'gif' },
  };

  const { codec } = codecMap[format];

  const bitrateMap: Record<ExportQuality, string> = {
    '480p': '2M',
    '720p': '5M',
    '1080p': '10M',
    '1440p': '20M',
    '4k': '40M',
  };

  const bitrate = bitrateMap[quality];

  return new Promise((resolve, reject) => {
    const args = [
      '-i',
      inputPath,
      '-c:v',
      codec,
      '-b:v',
      bitrate,
      '-c:a',
      format === 'webm' ? 'libopus' : 'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      '-y',
      outputPath,
    ];

    if (format === 'gif') {
      // GIF는 특별 처리
      args.splice(args.indexOf('-c:v'), 4, '-vf', 'fps=15,scale=480:-1:flags=lanczos');
    }

    const ffmpeg = spawn(FFMPEG_PATH, args);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error('Final encoding failed'));
      }
    });

    ffmpeg.on('error', reject);
  });
}

// ============================================================
// 유틸리티 함수
// ============================================================

export async function getImageDimensions(imagePath: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const args = [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height',
      '-of',
      'json',
      imagePath,
    ];

    const ffprobe = spawn(FFPROBE_PATH, args);

    let output = '';
    ffprobe.stdout.on('data', (data) => {
      output += data.toString();
    });

    ffprobe.on('close', (code) => {
      if (code !== 0) {
        // 기본값 반환
        resolve({ width: 1920, height: 1080 });
        return;
      }

      try {
        const data = JSON.parse(output);
        const stream = data.streams?.[0];
        resolve({
          width: stream?.width || 1920,
          height: stream?.height || 1080,
        });
      } catch {
        resolve({ width: 1920, height: 1080 });
      }
    });

    ffprobe.on('error', () => {
      resolve({ width: 1920, height: 1080 });
    });
  });
}

export async function getVideoDuration(videoPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const args = [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      videoPath,
    ];

    const ffprobe = spawn(FFPROBE_PATH, args);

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

export async function extractFrame(
  videoPath: string,
  outputPath: string,
  timeSeconds: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = [
      '-ss',
      timeSeconds.toString(),
      '-i',
      videoPath,
      '-vframes',
      '1',
      '-q:v',
      '2',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(outputPath);
      } else {
        reject(new Error('Frame extraction failed'));
      }
    });

    ffmpeg.on('error', reject);
  });
}
