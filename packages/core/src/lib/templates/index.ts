// ============================================================
// WebtoonCinema Pro - Genre Templates & Presets System
// 장르별 영상 스타일 프리셋 (로맨스, 액션, 공포 등)
// ============================================================

import {
  GenreType,
  TransitionType,
  KenBurnsEffect,
  ColorGradingSettings,
  SubtitleSettings,
  EmotionType,
} from '../../types';

// ============================================================
// 템플릿 타입 정의
// ============================================================

export interface GenrePreset {
  id: string;
  name: string;
  nameKo: string;
  description: string;
  bgmGenres: string[];
  bgmMoods: string[];
  transitions: {
    default: TransitionType;
    sceneBreak: TransitionType;
    emotional: TransitionType;
    action: TransitionType;
    options: TransitionType[];
  };
  colorGrading: ColorGradingSettings;
  kenBurns: {
    defaultEffect: KenBurnsEffect;
    zoomSpeed: number;
    panSpeed: number;
    intensity: number;
    emotionEffects: Record<EmotionType, KenBurnsEffect>;
  };
  audio: {
    bgmVolume: number;
    dialogueVolume: number;
    sfxVolume: number;
    duckingEnabled: boolean;
    duckingAmount: number;
    fadeInDuration: number;
    fadeOutDuration: number;
  };
  subtitleStyle: SubtitleSettings;
  pacing: {
    defaultPanelDuration: number;
    dialoguePauseMultiplier: number;
    transitionDuration: number;
    sceneBreakDuration: number;
  };
  sfx: {
    enabled: boolean;
    categories: string[];
    ambientEnabled: boolean;
    ambientType: string;
  };
  watermark: {
    enabled: boolean;
    position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    opacity: number;
  };
}

// ============================================================
// 기본 장르 프리셋
// ============================================================

export const GENRE_PRESETS: Record<GenreType, GenrePreset> = {
  romance: {
    id: 'romance',
    name: 'Romance',
    nameKo: '로맨스',
    description: '감성적인 피아노 음악과 부드러운 색감으로 로맨틱한 분위기 연출',
    bgmGenres: ['romantic', 'piano', 'acoustic', 'love', 'soft'],
    bgmMoods: ['gentle', 'warm', 'emotional', 'sweet'],
    transitions: {
      default: 'crossfade',
      sceneBreak: 'fadewhite',
      emotional: 'dissolve',
      action: 'fade',
      options: ['crossfade', 'fade', 'fadewhite', 'dissolve', 'heart_wipe'],
    },
    colorGrading: {
      brightness: 1.05,
      contrast: 0.95,
      saturation: 1.1,
      temperature: 6500,
      tint: '#ffebee',
      vignette: 0.15,
    },
    kenBurns: {
      defaultEffect: 'zoomIn',
      zoomSpeed: 0.0005,
      panSpeed: 0.3,
      intensity: 0.4,
      emotionEffects: {
        happy: 'zoomIn',
        sad: 'zoomOut',
        angry: 'subtle',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'zoomIn',
        tense: 'subtle',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.25,
      dialogueVolume: 1.0,
      sfxVolume: 0.4,
      duckingEnabled: true,
      duckingAmount: -8,
      fadeInDuration: 1.5,
      fadeOutDuration: 2.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumMyeongjo',
      fontSize: 24,
      fontWeight: 'normal',
      color: '#ffffff',
      backgroundColor: '#000000',
      backgroundOpacity: 0.5,
      outlineColor: '#ff69b4',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 40,
      animation: 'fade',
    },
    pacing: {
      defaultPanelDuration: 4.0,
      dialoguePauseMultiplier: 1.2,
      transitionDuration: 0.8,
      sceneBreakDuration: 1.5,
    },
    sfx: {
      enabled: true,
      categories: ['emotion', 'nature', 'environment'],
      ambientEnabled: true,
      ambientType: 'peaceful',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  action: {
    id: 'action',
    name: 'Action',
    nameKo: '액션',
    description: '다이나믹한 전환과 강렬한 BGM으로 긴장감 넘치는 액션 연출',
    bgmGenres: ['epic', 'action', 'cinematic', 'dramatic', 'orchestral'],
    bgmMoods: ['powerful', 'intense', 'heroic', 'aggressive'],
    transitions: {
      default: 'wipeleft',
      sceneBreak: 'fadeblack',
      emotional: 'fade',
      action: 'shake',
      options: ['wipeleft', 'wiperight', 'slideleft', 'slideright', 'glitch', 'shake', 'zoom'],
    },
    colorGrading: {
      brightness: 1.0,
      contrast: 1.2,
      saturation: 1.15,
      temperature: 5500,
      tint: '#e3f2fd',
      vignette: 0.25,
    },
    kenBurns: {
      defaultEffect: 'panRight',
      zoomSpeed: 0.002,
      panSpeed: 1.0,
      intensity: 0.8,
      emotionEffects: {
        happy: 'zoomIn',
        sad: 'zoomOut',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'zoomIn',
        tense: 'panLeft',
        neutral: 'panRight',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.35,
      dialogueVolume: 1.0,
      sfxVolume: 0.7,
      duckingEnabled: true,
      duckingAmount: -4,
      fadeInDuration: 0.5,
      fadeOutDuration: 1.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'BlackHanSans',
      fontSize: 28,
      fontWeight: 'bold',
      color: '#ffffff',
      backgroundColor: '#000000',
      backgroundOpacity: 0.7,
      outlineColor: '#000000',
      outlineWidth: 3,
      position: 'bottom',
      marginBottom: 30,
      animation: 'none',
    },
    pacing: {
      defaultPanelDuration: 2.5,
      dialoguePauseMultiplier: 0.9,
      transitionDuration: 0.4,
      sceneBreakDuration: 0.8,
    },
    sfx: {
      enabled: true,
      categories: ['impact', 'action', 'movement', 'environment'],
      ambientEnabled: false,
      ambientType: 'action',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  horror: {
    id: 'horror',
    name: 'Horror / Thriller',
    nameKo: '공포/스릴러',
    description: '어두운 색감과 서스펜스 음악으로 공포 분위기 극대화',
    bgmGenres: ['dark', 'horror', 'suspense', 'ambient', 'tension'],
    bgmMoods: ['eerie', 'ominous', 'creepy', 'unsettling'],
    transitions: {
      default: 'fadeblack',
      sceneBreak: 'glitch',
      emotional: 'fade',
      action: 'blur',
      options: ['fadeblack', 'glitch', 'blur', 'dissolve', 'pixelize'],
    },
    colorGrading: {
      brightness: 0.85,
      contrast: 1.15,
      saturation: 0.75,
      temperature: 4500,
      tint: '#263238',
      vignette: 0.4,
    },
    kenBurns: {
      defaultEffect: 'subtle',
      zoomSpeed: 0.001,
      panSpeed: 0.2,
      intensity: 0.3,
      emotionEffects: {
        happy: 'subtle',
        sad: 'zoomOut',
        angry: 'subtle',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'subtle',
        tense: 'subtle',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.4,
      dialogueVolume: 1.0,
      sfxVolume: 0.6,
      duckingEnabled: true,
      duckingAmount: -3,
      fadeInDuration: 2.0,
      fadeOutDuration: 3.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumGothic',
      fontSize: 22,
      fontWeight: 'normal',
      color: '#b71c1c',
      backgroundColor: '#000000',
      backgroundOpacity: 0.8,
      outlineColor: '#000000',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 35,
      animation: 'typewriter',
    },
    pacing: {
      defaultPanelDuration: 4.5,
      dialoguePauseMultiplier: 1.4,
      transitionDuration: 1.2,
      sceneBreakDuration: 2.0,
    },
    sfx: {
      enabled: true,
      categories: ['emotion', 'nature', 'environment'],
      ambientEnabled: true,
      ambientType: 'dark_ambient',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  comedy: {
    id: 'comedy',
    name: 'Comedy',
    nameKo: '코미디',
    description: '밝은 색감과 경쾌한 음악으로 유쾌한 분위기 연출',
    bgmGenres: ['funny', 'comedy', 'quirky', 'playful', 'cartoon'],
    bgmMoods: ['cheerful', 'silly', 'fun', 'upbeat'],
    transitions: {
      default: 'circleopen',
      sceneBreak: 'star_wipe',
      emotional: 'fade',
      action: 'wiperight',
      options: ['circleopen', 'circleclose', 'star_wipe', 'wipeleft', 'wiperight', 'zoom'],
    },
    colorGrading: {
      brightness: 1.1,
      contrast: 1.05,
      saturation: 1.2,
      temperature: 6000,
      tint: '#fff9c4',
      vignette: 0.1,
    },
    kenBurns: {
      defaultEffect: 'zoomOut',
      zoomSpeed: 0.003,
      panSpeed: 1.5,
      intensity: 0.7,
      emotionEffects: {
        happy: 'zoomOut',
        sad: 'zoomIn',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'zoomIn',
        tense: 'subtle',
        neutral: 'zoomOut',
        excited: 'zoomOut',
        confused: 'subtle',
        disgusted: 'panLeft',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.3,
      dialogueVolume: 1.0,
      sfxVolume: 0.6,
      duckingEnabled: true,
      duckingAmount: -6,
      fadeInDuration: 0.5,
      fadeOutDuration: 1.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'JuaRegular',
      fontSize: 26,
      fontWeight: 'bold',
      color: '#ffffff',
      backgroundColor: '#ff9800',
      backgroundOpacity: 0.6,
      outlineColor: '#000000',
      outlineWidth: 3,
      position: 'bottom',
      marginBottom: 35,
      animation: 'bounce',
    },
    pacing: {
      defaultPanelDuration: 2.5,
      dialoguePauseMultiplier: 0.85,
      transitionDuration: 0.3,
      sceneBreakDuration: 0.5,
    },
    sfx: {
      enabled: true,
      categories: ['ui', 'impact', 'emotion'],
      ambientEnabled: false,
      ambientType: 'none',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  drama: {
    id: 'drama',
    name: 'Drama',
    nameKo: '드라마',
    description: '영화적인 연출과 감성적인 음악으로 깊이 있는 스토리텔링',
    bgmGenres: ['emotional', 'cinematic', 'orchestral', 'dramatic', 'sad'],
    bgmMoods: ['touching', 'emotional', 'melancholy', 'inspirational'],
    transitions: {
      default: 'crossfade',
      sceneBreak: 'fade',
      emotional: 'dissolve',
      action: 'wipeleft',
      options: ['crossfade', 'fade', 'dissolve', 'fadeblack'],
    },
    colorGrading: {
      brightness: 0.98,
      contrast: 1.08,
      saturation: 0.95,
      temperature: 5800,
      tint: '#eceff1',
      vignette: 0.2,
    },
    kenBurns: {
      defaultEffect: 'zoomIn',
      zoomSpeed: 0.0008,
      panSpeed: 0.5,
      intensity: 0.5,
      emotionEffects: {
        happy: 'zoomIn',
        sad: 'zoomOut',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'zoomIn',
        tense: 'panLeft',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'zoomIn',
      },
    },
    audio: {
      bgmVolume: 0.28,
      dialogueVolume: 1.0,
      sfxVolume: 0.5,
      duckingEnabled: true,
      duckingAmount: -6,
      fadeInDuration: 1.5,
      fadeOutDuration: 2.5,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumGothic',
      fontSize: 24,
      fontWeight: 'normal',
      color: '#ffffff',
      backgroundColor: '#37474f',
      backgroundOpacity: 0.6,
      outlineColor: '#000000',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 40,
      animation: 'fade',
    },
    pacing: {
      defaultPanelDuration: 4.0,
      dialoguePauseMultiplier: 1.1,
      transitionDuration: 0.8,
      sceneBreakDuration: 1.5,
    },
    sfx: {
      enabled: true,
      categories: ['emotion', 'environment', 'nature'],
      ambientEnabled: true,
      ambientType: 'ambient',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  slice_of_life: {
    id: 'slice_of_life',
    name: 'Slice of Life',
    nameKo: '일상물',
    description: '따뜻한 색감과 편안한 음악으로 일상의 소소한 행복 표현',
    bgmGenres: ['happy', 'acoustic', 'indie', 'cheerful', 'peaceful'],
    bgmMoods: ['relaxing', 'warm', 'cozy', 'pleasant'],
    transitions: {
      default: 'crossfade',
      sceneBreak: 'fade',
      emotional: 'dissolve',
      action: 'fade',
      options: ['crossfade', 'fade', 'dissolve'],
    },
    colorGrading: {
      brightness: 1.08,
      contrast: 1.0,
      saturation: 1.05,
      temperature: 6200,
      tint: '#fff3e0',
      vignette: 0.1,
    },
    kenBurns: {
      defaultEffect: 'subtle',
      zoomSpeed: 0.0003,
      panSpeed: 0.2,
      intensity: 0.3,
      emotionEffects: {
        happy: 'subtle',
        sad: 'zoomOut',
        angry: 'subtle',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'zoomIn',
        tense: 'subtle',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'subtle',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.2,
      dialogueVolume: 1.0,
      sfxVolume: 0.35,
      duckingEnabled: true,
      duckingAmount: -8,
      fadeInDuration: 1.5,
      fadeOutDuration: 2.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumBarunGothic',
      fontSize: 22,
      fontWeight: 'normal',
      color: '#ffffff',
      backgroundColor: '#5d4037',
      backgroundOpacity: 0.5,
      outlineColor: '#3e2723',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 40,
      animation: 'fade',
    },
    pacing: {
      defaultPanelDuration: 3.5,
      dialoguePauseMultiplier: 1.0,
      transitionDuration: 0.6,
      sceneBreakDuration: 1.0,
    },
    sfx: {
      enabled: false,
      categories: ['nature', 'environment'],
      ambientEnabled: true,
      ambientType: 'city',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  fantasy: {
    id: 'fantasy',
    name: 'Fantasy',
    nameKo: '판타지',
    description: '웅장한 오케스트라와 신비로운 색감으로 판타지 세계관 연출',
    bgmGenres: ['epic', 'orchestral', 'fantasy', 'magical', 'adventure', 'celtic'],
    bgmMoods: ['magical', 'adventurous', 'mystical', 'heroic'],
    transitions: {
      default: 'radial',
      sceneBreak: 'dissolve',
      emotional: 'fade',
      action: 'wipeleft',
      options: ['radial', 'dissolve', 'fade', 'circleopen', 'star_wipe'],
    },
    colorGrading: {
      brightness: 1.02,
      contrast: 1.1,
      saturation: 1.15,
      temperature: 5500,
      tint: '#e8f5e9',
      vignette: 0.2,
    },
    kenBurns: {
      defaultEffect: 'zoomIn',
      zoomSpeed: 0.001,
      panSpeed: 0.6,
      intensity: 0.6,
      emotionEffects: {
        happy: 'zoomIn',
        sad: 'zoomOut',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'zoomIn',
        tense: 'panLeft',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.32,
      dialogueVolume: 1.0,
      sfxVolume: 0.55,
      duckingEnabled: true,
      duckingAmount: -5,
      fadeInDuration: 1.5,
      fadeOutDuration: 2.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumMyeongjo',
      fontSize: 24,
      fontWeight: 'normal',
      color: '#ffffff',
      backgroundColor: '#1b5e20',
      backgroundOpacity: 0.6,
      outlineColor: '#004d40',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 40,
      animation: 'fade',
    },
    pacing: {
      defaultPanelDuration: 3.5,
      dialoguePauseMultiplier: 1.1,
      transitionDuration: 0.7,
      sceneBreakDuration: 1.2,
    },
    sfx: {
      enabled: true,
      categories: ['magic', 'action', 'nature', 'environment'],
      ambientEnabled: true,
      ambientType: 'fantasy',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  sci_fi: {
    id: 'sci_fi',
    name: 'Sci-Fi',
    nameKo: 'SF',
    description: '미래적인 사운드와 차가운 색감으로 SF 분위기 연출',
    bgmGenres: ['electronic', 'futuristic', 'synth', 'ambient', 'sci-fi', 'technology'],
    bgmMoods: ['futuristic', 'technological', 'mysterious', 'cosmic'],
    transitions: {
      default: 'glitch',
      sceneBreak: 'pixelize',
      emotional: 'fade',
      action: 'wipeleft',
      options: ['glitch', 'pixelize', 'fade', 'wipeleft', 'zoom'],
    },
    colorGrading: {
      brightness: 0.95,
      contrast: 1.15,
      saturation: 0.9,
      temperature: 5000,
      tint: '#e3f2fd',
      vignette: 0.25,
    },
    kenBurns: {
      defaultEffect: 'panRight',
      zoomSpeed: 0.0015,
      panSpeed: 0.7,
      intensity: 0.5,
      emotionEffects: {
        happy: 'zoomIn',
        sad: 'zoomOut',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'subtle',
        tense: 'panLeft',
        neutral: 'panRight',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.3,
      dialogueVolume: 1.0,
      sfxVolume: 0.6,
      duckingEnabled: true,
      duckingAmount: -5,
      fadeInDuration: 1.0,
      fadeOutDuration: 1.5,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NotoSansKR',
      fontSize: 24,
      fontWeight: 'normal',
      color: '#00e5ff',
      backgroundColor: '#0d47a1',
      backgroundOpacity: 0.6,
      outlineColor: '#000000',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 40,
      animation: 'none',
    },
    pacing: {
      defaultPanelDuration: 3.0,
      dialoguePauseMultiplier: 1.0,
      transitionDuration: 0.5,
      sceneBreakDuration: 1.0,
    },
    sfx: {
      enabled: true,
      categories: ['ui', 'action', 'environment'],
      ambientEnabled: true,
      ambientType: 'sci_fi',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  mystery: {
    id: 'mystery',
    name: 'Mystery',
    nameKo: '미스터리',
    description: '긴장감 있는 음악과 어두운 분위기로 미스터리 연출',
    bgmGenres: ['mysterious', 'suspense', 'detective', 'tension', 'ambient'],
    bgmMoods: ['mysterious', 'intriguing', 'suspenseful', 'dark'],
    transitions: {
      default: 'fade',
      sceneBreak: 'fadeblack',
      emotional: 'dissolve',
      action: 'wipeleft',
      options: ['fade', 'fadeblack', 'dissolve', 'blur'],
    },
    colorGrading: {
      brightness: 0.9,
      contrast: 1.1,
      saturation: 0.85,
      temperature: 5200,
      tint: '#37474f',
      vignette: 0.35,
    },
    kenBurns: {
      defaultEffect: 'zoomIn',
      zoomSpeed: 0.0008,
      panSpeed: 0.4,
      intensity: 0.4,
      emotionEffects: {
        happy: 'zoomIn',
        sad: 'zoomOut',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'subtle',
        tense: 'zoomIn',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.35,
      dialogueVolume: 1.0,
      sfxVolume: 0.5,
      duckingEnabled: true,
      duckingAmount: -4,
      fadeInDuration: 1.5,
      fadeOutDuration: 2.0,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumGothic',
      fontSize: 24,
      fontWeight: 'normal',
      color: '#ffffff',
      backgroundColor: '#263238',
      backgroundOpacity: 0.7,
      outlineColor: '#000000',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 40,
      animation: 'fade',
    },
    pacing: {
      defaultPanelDuration: 4.0,
      dialoguePauseMultiplier: 1.2,
      transitionDuration: 0.8,
      sceneBreakDuration: 1.5,
    },
    sfx: {
      enabled: true,
      categories: ['environment', 'emotion'],
      ambientEnabled: true,
      ambientType: 'noir',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },

  thriller: {
    id: 'thriller',
    name: 'Thriller',
    nameKo: '스릴러',
    description: '긴장감 넘치는 음악과 빠른 전환으로 스릴러 분위기 극대화',
    bgmGenres: ['suspense', 'tension', 'thriller', 'dark', 'dramatic', 'cinematic'],
    bgmMoods: ['tense', 'suspenseful', 'urgent', 'dark'],
    transitions: {
      default: 'wipeleft',
      sceneBreak: 'fadeblack',
      emotional: 'fade',
      action: 'shake',
      options: ['wipeleft', 'fadeblack', 'fade', 'shake', 'glitch'],
    },
    colorGrading: {
      brightness: 0.88,
      contrast: 1.18,
      saturation: 0.85,
      temperature: 4800,
      tint: '#37474f',
      vignette: 0.35,
    },
    kenBurns: {
      defaultEffect: 'panLeft',
      zoomSpeed: 0.0012,
      panSpeed: 0.6,
      intensity: 0.5,
      emotionEffects: {
        happy: 'subtle',
        sad: 'zoomOut',
        angry: 'panRight',
        surprised: 'zoomIn',
        fear: 'subtle',
        romantic: 'subtle',
        tense: 'panLeft',
        neutral: 'subtle',
        excited: 'zoomIn',
        confused: 'subtle',
        disgusted: 'zoomOut',
        content: 'subtle',
      },
    },
    audio: {
      bgmVolume: 0.38,
      dialogueVolume: 1.0,
      sfxVolume: 0.6,
      duckingEnabled: true,
      duckingAmount: -4,
      fadeInDuration: 0.8,
      fadeOutDuration: 1.5,
    },
    subtitleStyle: {
      enabled: true,
      fontFamily: 'NanumGothic',
      fontSize: 24,
      fontWeight: 'bold',
      color: '#ffffff',
      backgroundColor: '#1a1a1a',
      backgroundOpacity: 0.8,
      outlineColor: '#000000',
      outlineWidth: 2,
      position: 'bottom',
      marginBottom: 35,
      animation: 'none',
    },
    pacing: {
      defaultPanelDuration: 2.8,
      dialoguePauseMultiplier: 1.0,
      transitionDuration: 0.4,
      sceneBreakDuration: 0.8,
    },
    sfx: {
      enabled: true,
      categories: ['emotion', 'impact', 'environment'],
      ambientEnabled: true,
      ambientType: 'tension',
    },
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.5,
    },
  },
};

// ============================================================
// 템플릿 관련 함수들
// ============================================================

export function getPreset(genre: GenreType): GenrePreset {
  return GENRE_PRESETS[genre] || GENRE_PRESETS.drama;
}

export function getAllPresets(): GenrePreset[] {
  return Object.values(GENRE_PRESETS);
}

export function getPresetNames(): { id: GenreType; name: string; nameKo: string }[] {
  return Object.values(GENRE_PRESETS).map((preset) => ({
    id: preset.id as GenreType,
    name: preset.name,
    nameKo: preset.nameKo,
  }));
}

// ============================================================
// 감정에 따른 동적 설정 조정
// ============================================================

export function adjustPresetForEmotion(
  preset: GenrePreset,
  emotion: EmotionType
): Partial<GenrePreset> {
  const kenBurnsEffect = preset.kenBurns.emotionEffects[emotion];

  // 감정별 색 조정
  const emotionColorAdjustments: Record<EmotionType, Partial<ColorGradingSettings>> = {
    happy: { brightness: 1.05, saturation: 1.1 },
    sad: { brightness: 0.95, saturation: 0.85, temperature: 5000 },
    angry: { contrast: 1.15, saturation: 1.1, tint: '#ffebee' },
    surprised: { brightness: 1.08, contrast: 1.1 },
    fear: { brightness: 0.85, saturation: 0.8, vignette: 0.4 },
    romantic: { saturation: 1.1, tint: '#fce4ec', vignette: 0.2 },
    tense: { contrast: 1.1, saturation: 0.9, vignette: 0.3 },
    neutral: {},
    excited: { brightness: 1.1, saturation: 1.15 },
    confused: { saturation: 0.9 },
    disgusted: { saturation: 0.8, tint: '#e8f5e9' },
    content: { brightness: 1.03, saturation: 1.05 },
  };

  return {
    kenBurns: {
      ...preset.kenBurns,
      defaultEffect: kenBurnsEffect,
    },
    colorGrading: {
      ...preset.colorGrading,
      ...emotionColorAdjustments[emotion],
    },
  };
}

// ============================================================
// 커스텀 템플릿 생성
// ============================================================

export function createCustomPreset(
  baseGenre: GenreType,
  customizations: Partial<GenrePreset>
): GenrePreset {
  const basePreset = getPreset(baseGenre);

  return {
    ...basePreset,
    ...customizations,
    id: `custom_${Date.now()}`,
    name: customizations.name || `Custom ${basePreset.name}`,
    nameKo: customizations.nameKo || `커스텀 ${basePreset.nameKo}`,
    colorGrading: {
      ...basePreset.colorGrading,
      ...(customizations.colorGrading || {}),
    },
    kenBurns: {
      ...basePreset.kenBurns,
      ...(customizations.kenBurns || {}),
      emotionEffects: {
        ...basePreset.kenBurns.emotionEffects,
        ...(customizations.kenBurns?.emotionEffects || {}),
      },
    },
    audio: {
      ...basePreset.audio,
      ...(customizations.audio || {}),
    },
    subtitleStyle: {
      ...basePreset.subtitleStyle,
      ...(customizations.subtitleStyle || {}),
    },
    pacing: {
      ...basePreset.pacing,
      ...(customizations.pacing || {}),
    },
    transitions: {
      ...basePreset.transitions,
      ...(customizations.transitions || {}),
    },
    sfx: {
      ...basePreset.sfx,
      ...(customizations.sfx || {}),
    },
  };
}

// ============================================================
// 플랫폼별 최적화
// ============================================================

export type PlatformOptimization = 'youtube' | 'youtube_shorts' | 'tiktok' | 'instagram_reels';

export function optimizePresetForPlatform(
  preset: GenrePreset,
  platform: PlatformOptimization
): GenrePreset {
  const platformAdjustments: Record<PlatformOptimization, Partial<GenrePreset>> = {
    youtube: {
      // YouTube 기본 설정 유지
    },
    youtube_shorts: {
      pacing: {
        ...preset.pacing,
        defaultPanelDuration: 2.0,
        transitionDuration: 0.3,
        sceneBreakDuration: 0.5,
      },
      subtitleStyle: {
        ...preset.subtitleStyle,
        fontSize: 32,
        position: 'center',
        marginBottom: 100,
      },
    },
    tiktok: {
      pacing: {
        ...preset.pacing,
        defaultPanelDuration: 1.8,
        transitionDuration: 0.25,
        sceneBreakDuration: 0.4,
      },
      subtitleStyle: {
        ...preset.subtitleStyle,
        fontSize: 34,
        position: 'center',
        fontWeight: 'bold',
        animation: 'bounce',
      },
      audio: {
        ...preset.audio,
        bgmVolume: 0.4,
      },
    },
    instagram_reels: {
      pacing: {
        ...preset.pacing,
        defaultPanelDuration: 2.2,
        transitionDuration: 0.3,
        sceneBreakDuration: 0.5,
      },
      subtitleStyle: {
        ...preset.subtitleStyle,
        fontSize: 30,
        position: 'center',
      },
    },
  };

  return {
    ...preset,
    ...platformAdjustments[platform],
  };
}
