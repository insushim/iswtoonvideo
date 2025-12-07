// ============================================================
// WebtoonCinema Pro - BGM & Sound Effects System
// Pixabay Music API + 로컬 라이브러리 + 감정 매칭
// ============================================================

import axios from 'axios';
import * as fs from 'fs/promises';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  BGMTrack,
  SFXTrack,
  EmotionType,
  GenreType,
  AudioSegment,
} from '../../types';

// ============================================================
// 설정
// ============================================================

const PIXABAY_API_KEY = process.env.PIXABAY_API_KEY;
const PIXABAY_MUSIC_API = 'https://pixabay.com/api/';

// ============================================================
// 감정 → 음악 장르 매핑
// ============================================================

export const EMOTION_TO_MUSIC_GENRE: Record<EmotionType, string[]> = {
  happy: ['happy', 'upbeat', 'cheerful', 'fun', 'positive'],
  sad: ['sad', 'melancholy', 'emotional', 'piano', 'ambient'],
  angry: ['intense', 'aggressive', 'powerful', 'rock', 'action'],
  surprised: ['dramatic', 'suspense', 'cinematic', 'orchestral'],
  fear: ['dark', 'horror', 'suspense', 'tension', 'eerie'],
  romantic: ['romantic', 'love', 'piano', 'acoustic', 'soft'],
  tense: ['suspense', 'tension', 'dramatic', 'thriller', 'cinematic'],
  neutral: ['ambient', 'background', 'calm', 'peaceful'],
  excited: ['energetic', 'upbeat', 'action', 'electronic', 'dance'],
  confused: ['quirky', 'mysterious', 'ambient', 'experimental'],
  disgusted: ['dark', 'dissonant', 'industrial', 'experimental'],
  content: ['peaceful', 'calm', 'relaxing', 'acoustic', 'nature'],
};

// ============================================================
// 장르 → 음악 스타일 매핑
// ============================================================

export const GENRE_TO_MUSIC_STYLE: Record<GenreType, string[]> = {
  romance: ['romantic', 'piano', 'acoustic', 'love', 'soft', 'gentle'],
  action: ['epic', 'action', 'cinematic', 'dramatic', 'powerful', 'orchestral'],
  horror: ['dark', 'horror', 'suspense', 'eerie', 'tension', 'ambient'],
  comedy: ['funny', 'comedy', 'quirky', 'playful', 'cartoon', 'fun'],
  drama: ['emotional', 'cinematic', 'orchestral', 'dramatic', 'sad', 'piano'],
  slice_of_life: ['happy', 'acoustic', 'indie', 'cheerful', 'peaceful', 'calm'],
  fantasy: ['epic', 'orchestral', 'fantasy', 'magical', 'adventure', 'celtic'],
  sci_fi: ['electronic', 'futuristic', 'synth', 'ambient', 'sci-fi', 'technology'],
  mystery: ['mysterious', 'suspense', 'detective', 'tension', 'ambient'],
  thriller: ['suspense', 'tension', 'thriller', 'dark', 'dramatic', 'cinematic'],
};

// ============================================================
// 효과음 카테고리
// ============================================================

export const SFX_CATEGORIES = {
  impact: ['punch', 'hit', 'crash', 'explosion', 'bang'],
  movement: ['footsteps', 'running', 'walking', 'jump', 'fall'],
  nature: ['wind', 'rain', 'thunder', 'birds', 'water', 'fire'],
  ui: ['click', 'beep', 'notification', 'whoosh', 'pop'],
  emotion: ['heartbeat', 'gasp', 'scream', 'laugh', 'cry', 'sigh'],
  environment: ['door', 'car', 'crowd', 'city', 'forest', 'ocean'],
  action: ['sword', 'gun', 'fight', 'chase', 'break'],
  magic: ['magic', 'spell', 'power', 'energy', 'transform'],
};

// ============================================================
// Pixabay Music API
// ============================================================

export interface PixabaySearchOptions {
  query: string;
  category?: 'music' | 'sfx';
  perPage?: number;
  minDuration?: number;
  maxDuration?: number;
}

export interface PixabayTrack {
  id: number;
  title: string;
  artist: string;
  duration: number;
  audio: string;
  preview: string;
  tags: string;
}

export async function searchPixabayMusic(options: PixabaySearchOptions): Promise<PixabayTrack[]> {
  if (!PIXABAY_API_KEY) {
    console.warn('Pixabay API key not configured, using fallback');
    return [];
  }

  const { query, category = 'music', perPage = 10, minDuration, maxDuration } = options;

  try {
    const params: Record<string, string | number> = {
      key: PIXABAY_API_KEY,
      q: query,
      category,
      per_page: perPage,
    };

    if (minDuration) params.min_duration = minDuration;
    if (maxDuration) params.max_duration = maxDuration;

    const response = await axios.get(`${PIXABAY_MUSIC_API}music/`, { params });

    return response.data.hits.map((hit: any) => ({
      id: hit.id,
      title: hit.title,
      artist: hit.user,
      duration: hit.duration,
      audio: hit.audio,
      preview: hit.preview || hit.audio,
      tags: hit.tags,
    }));
  } catch (error) {
    console.error('Pixabay search error:', error);
    return [];
  }
}

export async function downloadPixabayTrack(
  track: PixabayTrack,
  outputDir: string
): Promise<string> {
  const outputPath = path.join(outputDir, `bgm_${track.id}.mp3`);

  try {
    // 이미 다운로드된 경우 스킵
    try {
      await fs.access(outputPath);
      return outputPath;
    } catch {
      // 파일이 없으면 다운로드
    }

    const response = await axios.get(track.audio, {
      responseType: 'arraybuffer',
    });

    await fs.mkdir(outputDir, { recursive: true });
    await fs.writeFile(outputPath, Buffer.from(response.data));

    return outputPath;
  } catch (error) {
    throw new Error(`Failed to download track: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// ============================================================
// BGM 자동 선택
// ============================================================

export interface BGMSelectionOptions {
  emotion?: EmotionType;
  genre?: GenreType;
  duration?: number; // 최소 필요 길이 (초)
  mood?: string[];
  excludeIds?: number[];
}

export async function selectBGM(options: BGMSelectionOptions): Promise<BGMTrack | null> {
  const { emotion, genre, duration = 60, mood = [], excludeIds = [] } = options;

  // 검색 쿼리 구성
  const queries: string[] = [];

  if (emotion) {
    queries.push(...EMOTION_TO_MUSIC_GENRE[emotion]);
  }

  if (genre) {
    queries.push(...GENRE_TO_MUSIC_STYLE[genre]);
  }

  queries.push(...mood);

  // 중복 제거 및 랜덤 선택
  const uniqueQueries = [...new Set(queries)];
  const searchQuery = uniqueQueries.slice(0, 3).join(' ');

  const tracks = await searchPixabayMusic({
    query: searchQuery,
    category: 'music',
    perPage: 20,
    minDuration: duration,
  });

  // 제외할 ID 필터링
  const filteredTracks = tracks.filter((t) => !excludeIds.includes(t.id));

  if (filteredTracks.length === 0) {
    return null;
  }

  // 랜덤 선택
  const selected = filteredTracks[Math.floor(Math.random() * filteredTracks.length)];

  return {
    id: uuidv4(),
    name: selected.title,
    artist: selected.artist,
    genre: selected.tags.split(',').map((t) => t.trim()),
    mood: uniqueQueries,
    duration: selected.duration,
    path: '', // 다운로드 후 설정
    source: 'pixabay',
    license: 'Pixabay License (Free for commercial use)',
    previewUrl: selected.preview,
  };
}

export async function selectAndDownloadBGM(
  options: BGMSelectionOptions,
  outputDir: string
): Promise<BGMTrack | null> {
  const bgm = await selectBGM(options);

  if (!bgm) {
    return null;
  }

  // 검색 결과에서 다운로드
  const tracks = await searchPixabayMusic({
    query: bgm.name,
    perPage: 1,
  });

  if (tracks.length === 0) {
    return null;
  }

  const downloadPath = await downloadPixabayTrack(tracks[0], outputDir);
  bgm.path = downloadPath;

  return bgm;
}

// ============================================================
// SFX 자동 선택
// ============================================================

export interface SFXSelectionOptions {
  category: keyof typeof SFX_CATEGORIES;
  keyword?: string;
}

export async function selectSFX(options: SFXSelectionOptions): Promise<SFXTrack | null> {
  const { category, keyword } = options;

  const categoryKeywords = SFX_CATEGORIES[category] || [];
  const searchQuery = keyword || categoryKeywords[Math.floor(Math.random() * categoryKeywords.length)];

  const tracks = await searchPixabayMusic({
    query: searchQuery,
    category: 'sfx',
    perPage: 10,
    maxDuration: 10, // 효과음은 짧게
  });

  if (tracks.length === 0) {
    return null;
  }

  const selected = tracks[Math.floor(Math.random() * tracks.length)];

  return {
    id: uuidv4(),
    name: selected.title,
    category: category,
    duration: selected.duration,
    path: '', // 다운로드 후 설정
    source: 'pixabay',
  };
}

export async function selectAndDownloadSFX(
  options: SFXSelectionOptions,
  outputDir: string
): Promise<SFXTrack | null> {
  const sfx = await selectSFX(options);

  if (!sfx) {
    return null;
  }

  const tracks = await searchPixabayMusic({
    query: sfx.name,
    category: 'sfx',
    perPage: 1,
  });

  if (tracks.length === 0) {
    return null;
  }

  const downloadPath = await downloadPixabayTrack(tracks[0], outputDir);
  sfx.path = downloadPath;

  return sfx;
}

// ============================================================
// 장면별 BGM 자동 구성
// ============================================================

export interface SceneBGMOptions {
  sceneEmotion: EmotionType;
  projectGenre: GenreType;
  sceneDuration: number;
  sceneIndex: number;
  isSceneBreak: boolean;
  previousBGMId?: string;
}

export interface BGMSegment {
  bgmId: string;
  startTime: number;
  endTime: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  crossfadeDuration?: number;
}

export async function generateSceneBGM(
  options: SceneBGMOptions,
  outputDir: string,
  existingBGMs: Map<string, BGMTrack>
): Promise<{ bgm: BGMTrack; segment: BGMSegment } | null> {
  const { sceneEmotion, projectGenre, sceneDuration, isSceneBreak, previousBGMId } = options;

  // 장면 전환이거나 이전 BGM이 없으면 새 BGM 선택
  const needNewBGM = isSceneBreak || !previousBGMId;

  if (!needNewBGM && previousBGMId) {
    // 기존 BGM 계속 사용
    const existingBGM = existingBGMs.get(previousBGMId);
    if (existingBGM) {
      return {
        bgm: existingBGM,
        segment: {
          bgmId: previousBGMId,
          startTime: 0, // 호출자가 설정
          endTime: sceneDuration,
          volume: 0.3,
          fadeIn: 0,
          fadeOut: 0,
        },
      };
    }
  }

  // 새 BGM 선택
  const bgm = await selectAndDownloadBGM(
    {
      emotion: sceneEmotion,
      genre: projectGenre,
      duration: sceneDuration,
      excludeIds: Array.from(existingBGMs.values())
        .filter((b) => b.source === 'pixabay')
        .map((b) => parseInt(b.id) || 0),
    },
    outputDir
  );

  if (!bgm) {
    return null;
  }

  existingBGMs.set(bgm.id, bgm);

  return {
    bgm,
    segment: {
      bgmId: bgm.id,
      startTime: 0,
      endTime: sceneDuration,
      volume: 0.25,
      fadeIn: isSceneBreak ? 1.0 : 0.5,
      fadeOut: 1.0,
      crossfadeDuration: isSceneBreak ? 0 : 2.0,
    },
  };
}

// ============================================================
// 프로젝트 전체 BGM 계획 생성
// ============================================================

export interface ProjectBGMPlan {
  bgmTracks: BGMTrack[];
  audioSegments: AudioSegment[];
}

export interface ProjectBGMOptions {
  panels: Array<{
    index: number;
    duration: number;
    emotion: EmotionType;
    isSceneBreak: boolean;
    startTime: number;
  }>;
  projectGenre: GenreType;
  duckingEnabled: boolean;
  duckingAmount: number;
}

export async function generateProjectBGMPlan(
  options: ProjectBGMOptions,
  outputDir: string
): Promise<ProjectBGMPlan> {
  const { panels, projectGenre, duckingEnabled } = options;

  const bgmTracks: BGMTrack[] = [];
  const audioSegments: AudioSegment[] = [];
  const existingBGMs = new Map<string, BGMTrack>();

  let currentBGMId: string | undefined;
  let currentBGMStartTime = 0;

  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    const isLastPanel = i === panels.length - 1;

    // 장면 전환이거나 첫 패널이면 새 BGM 고려
    if (panel.isSceneBreak || i === 0) {
      // 이전 BGM이 있으면 종료 처리
      if (currentBGMId) {
        const lastSegment = audioSegments.find(
          (s) => s.type === 'bgm' && s.id === currentBGMId
        );
        if (lastSegment) {
          lastSegment.endTime = panel.startTime;
          lastSegment.fadeOut = 1.0;
        }
      }

      // 새 BGM 선택
      const result = await generateSceneBGM(
        {
          sceneEmotion: panel.emotion,
          projectGenre,
          sceneDuration: panel.duration,
          sceneIndex: panel.index,
          isSceneBreak: panel.isSceneBreak,
          previousBGMId: currentBGMId,
        },
        outputDir,
        existingBGMs
      );

      if (result) {
        bgmTracks.push(result.bgm);
        currentBGMId = result.bgm.id;
        currentBGMStartTime = panel.startTime;

        audioSegments.push({
          id: uuidv4(),
          type: 'bgm',
          path: result.bgm.path,
          startTime: panel.startTime,
          endTime: panel.startTime + panel.duration,
          volume: result.segment.volume,
          fadeIn: result.segment.fadeIn,
          fadeOut: isLastPanel ? 2.0 : 0,
          loop: true,
        });
      }
    } else if (currentBGMId) {
      // 기존 BGM 연장
      const lastSegment = audioSegments.find(
        (s) => s.type === 'bgm' && s.id === currentBGMId
      );
      if (lastSegment) {
        lastSegment.endTime = panel.startTime + panel.duration;
        if (isLastPanel) {
          lastSegment.fadeOut = 2.0;
        }
      }
    }
  }

  return {
    bgmTracks,
    audioSegments,
  };
}

// ============================================================
// SFX 자동 삽입
// ============================================================

export interface SFXInsertionOptions {
  suggestedSfx: string[];
  panelStartTime: number;
  panelDuration: number;
}

export async function insertSFX(
  options: SFXInsertionOptions,
  outputDir: string
): Promise<AudioSegment[]> {
  const { suggestedSfx, panelStartTime, panelDuration } = options;
  const segments: AudioSegment[] = [];

  for (const sfxKeyword of suggestedSfx.slice(0, 2)) {
    // 최대 2개
    // 카테고리 찾기
    let category: keyof typeof SFX_CATEGORIES = 'impact';
    for (const [cat, keywords] of Object.entries(SFX_CATEGORIES)) {
      if (keywords.some((k) => sfxKeyword.toLowerCase().includes(k))) {
        category = cat as keyof typeof SFX_CATEGORIES;
        break;
      }
    }

    const sfx = await selectAndDownloadSFX({ category, keyword: sfxKeyword }, outputDir);

    if (sfx && sfx.path) {
      segments.push({
        id: uuidv4(),
        type: 'sfx',
        path: sfx.path,
        startTime: panelStartTime + Math.random() * (panelDuration / 2),
        endTime: panelStartTime + panelDuration,
        volume: 0.5,
        fadeIn: 0.1,
        fadeOut: 0.2,
      });
    }
  }

  return segments;
}

// ============================================================
// 로컬 BGM 라이브러리 (백업용)
// ============================================================

export const DEFAULT_BGM_LIBRARY: Record<string, Partial<BGMTrack>> = {
  romantic_piano: {
    name: 'Romantic Piano',
    genre: ['romantic', 'piano'],
    mood: ['soft', 'gentle', 'love'],
    source: 'local',
    license: 'Royalty Free',
  },
  epic_orchestral: {
    name: 'Epic Orchestral',
    genre: ['epic', 'orchestral', 'action'],
    mood: ['powerful', 'dramatic', 'intense'],
    source: 'local',
    license: 'Royalty Free',
  },
  dark_ambient: {
    name: 'Dark Ambient',
    genre: ['dark', 'ambient', 'horror'],
    mood: ['eerie', 'suspense', 'tension'],
    source: 'local',
    license: 'Royalty Free',
  },
  happy_acoustic: {
    name: 'Happy Acoustic',
    genre: ['happy', 'acoustic'],
    mood: ['cheerful', 'upbeat', 'positive'],
    source: 'local',
    license: 'Royalty Free',
  },
  emotional_strings: {
    name: 'Emotional Strings',
    genre: ['emotional', 'orchestral', 'sad'],
    mood: ['melancholy', 'touching', 'dramatic'],
    source: 'local',
    license: 'Royalty Free',
  },
  quirky_comedy: {
    name: 'Quirky Comedy',
    genre: ['comedy', 'quirky', 'funny'],
    mood: ['playful', 'silly', 'fun'],
    source: 'local',
    license: 'Royalty Free',
  },
};

// ============================================================
// 오디오 덕킹 설정 생성
// ============================================================

export interface DuckingConfig {
  threshold: number; // dB
  ratio: number;
  attack: number; // ms
  release: number; // ms
  duckAmount: number; // dB
}

export function generateDuckingConfig(intensity: 'light' | 'medium' | 'heavy'): DuckingConfig {
  const configs: Record<string, DuckingConfig> = {
    light: {
      threshold: -20,
      ratio: 2,
      attack: 50,
      release: 300,
      duckAmount: -4,
    },
    medium: {
      threshold: -25,
      ratio: 4,
      attack: 30,
      release: 200,
      duckAmount: -8,
    },
    heavy: {
      threshold: -30,
      ratio: 8,
      attack: 10,
      release: 150,
      duckAmount: -12,
    },
  };

  return configs[intensity];
}
