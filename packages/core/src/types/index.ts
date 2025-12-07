// ============================================================
// WebtoonCinema Pro - Core Types
// ============================================================

import { z } from 'zod';

// ============================================================
// 기본 열거형 (Enums)
// ============================================================

export type EmotionType =
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'fear'
  | 'romantic'
  | 'tense'
  | 'neutral'
  | 'excited'
  | 'confused'
  | 'disgusted'
  | 'content';

export type DialogueType = 'speech' | 'narration' | 'thought' | 'sfx' | 'inner_monologue';

export type Gender = 'male' | 'female' | 'neutral';

export type AgeGroup = 'child' | 'teen' | 'adult' | 'elderly';

export type GenreType =
  | 'romance'
  | 'action'
  | 'horror'
  | 'comedy'
  | 'drama'
  | 'slice_of_life'
  | 'fantasy'
  | 'sci_fi'
  | 'mystery'
  | 'thriller';

export type TransitionType =
  | 'fade'
  | 'fadeblack'
  | 'fadewhite'
  | 'crossfade'
  | 'wipeleft'
  | 'wiperight'
  | 'wipeup'
  | 'wipedown'
  | 'slideleft'
  | 'slideright'
  | 'circleopen'
  | 'circleclose'
  | 'dissolve'
  | 'pixelize'
  | 'radial'
  | 'zoom'
  | 'shake'
  | 'glitch'
  | 'blur'
  | 'heart_wipe'
  | 'star_wipe'
  | 'none';

export type KenBurnsEffect = 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight' | 'panUp' | 'panDown' | 'subtle' | 'none';

export type TTSProvider = 'edge' | 'elevenlabs' | 'azure' | 'google' | 'openai';

export type LipSyncProvider = 'sadtalker' | 'wav2lip' | 'sync_lipsync' | 'none';

export type OutpaintProvider = 'stability' | 'getimg' | 'replicate' | 'none';

export type ExportFormat = 'mp4' | 'webm' | 'mov' | 'gif';

export type ExportQuality = '480p' | '720p' | '1080p' | '1440p' | '4k';

export type AspectRatio = '16:9' | '9:16' | '4:3' | '1:1' | '21:9';

export type PlatformType = 'youtube' | 'youtube_shorts' | 'tiktok' | 'instagram_reels' | 'custom';

export type ProjectStatus = 'draft' | 'processing' | 'completed' | 'failed' | 'archived';

export type MemberRole = 'owner' | 'editor' | 'viewer';

export type SubscriptionTier = 'free' | 'basic' | 'pro' | 'enterprise';

// ============================================================
// 대화/말풍선 관련 타입
// ============================================================

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Dialogue {
  id: string;
  text: string;
  type: DialogueType;
  emotion: EmotionType;
  speakerId: string | null;
  speakerName: string | null;
  boundingBox?: BoundingBox;
  tailDirection?: 'left' | 'right' | 'up' | 'down' | 'none';
  order: number;
  estimatedDuration: number; // 초 단위
  audioPath?: string;
  lipSyncVideoPath?: string;
}

// ============================================================
// 캐릭터 관련 타입
// ============================================================

export interface CharacterVoiceSettings {
  provider: TTSProvider;
  voiceId: string;
  voiceName: string;
  pitch: number; // -20 to 20
  rate: number; // 0.5 to 2.0
  volume: number; // 0 to 1
  style?: string; // 감정 스타일 (cheerful, sad, angry 등)
}

export interface CharacterFaceRegion {
  panelIndex: number;
  boundingBox: BoundingBox;
  confidence: number;
}

export interface Character {
  id: string;
  name: string;
  gender: Gender;
  ageGroup: AgeGroup;
  description: string;
  voiceSettings: CharacterVoiceSettings;
  defaultEmotion: EmotionType;
  color: string; // UI 표시용 색상
  faceRegions: CharacterFaceRegion[]; // 패널별 얼굴 위치
  thumbnailPath?: string;
  clonedVoiceId?: string; // ElevenLabs 클론 음성 ID
}

// ============================================================
// 패널 관련 타입
// ============================================================

export interface PanelAnalysis {
  sceneDescription: string;
  characters: string[];
  emotion: EmotionType;
  suggestedBgmGenre: string[];
  suggestedSfx: string[];
  isSceneBreak: boolean;
  visualElements: string[];
}

export interface PanelSettings {
  duration: number; // 초 단위
  kenBurnsEffect: KenBurnsEffect;
  kenBurnsIntensity: number; // 0 to 1
  transitionIn: TransitionType;
  transitionOut: TransitionType;
  transitionDuration: number; // 초 단위
  colorGrading?: ColorGradingSettings;
  enableLipSync: boolean;
  enableOutpainting: boolean;
}

export interface ColorGradingSettings {
  brightness: number; // 0.5 to 1.5
  contrast: number; // 0.5 to 1.5
  saturation: number; // 0 to 2
  temperature: number; // 3000 to 10000 (Kelvin)
  tint: string; // hex color
  vignette: number; // 0 to 1
}

export interface Panel {
  id: string;
  projectId: string;
  index: number;
  originalImagePath: string;
  processedImagePath?: string;
  expandedImagePath?: string; // outpainting 결과
  width: number;
  height: number;
  dialogues: Dialogue[];
  analysis: PanelAnalysis;
  settings: PanelSettings;
  startTime: number; // 영상 내 시작 시간
  endTime: number; // 영상 내 종료 시간
  audioSegments: AudioSegment[];
  lipSyncVideoPath?: string; // 립싱크 합성 결과
}

// ============================================================
// 오디오 관련 타입
// ============================================================

export interface AudioSegment {
  id: string;
  type: 'dialogue' | 'bgm' | 'sfx' | 'ambient';
  path: string;
  startTime: number;
  endTime: number;
  volume: number;
  fadeIn?: number;
  fadeOut?: number;
  loop?: boolean;
  dialogueId?: string;
}

export interface BGMTrack {
  id: string;
  name: string;
  artist: string;
  genre: string[];
  mood: string[];
  duration: number;
  path: string;
  source: 'pixabay' | 'local' | 'custom';
  license: string;
  previewUrl?: string;
}

export interface SFXTrack {
  id: string;
  name: string;
  category: string;
  duration: number;
  path: string;
  source: 'pixabay' | 'local' | 'custom';
}

// ============================================================
// 프로젝트 관련 타입
// ============================================================

export interface ProjectSettings {
  genre: GenreType;
  targetPlatform: PlatformType;
  aspectRatio: AspectRatio;
  exportFormat: ExportFormat;
  exportQuality: ExportQuality;
  defaultPanelDuration: number;
  defaultTransition: TransitionType;
  defaultTransitionDuration: number;
  enableAutoLipSync: boolean;
  enableAutoOutpainting: boolean;
  enableAutoSubtitles: boolean;
  enableAutoBgm: boolean;
  enableAutoSfx: boolean;
  bgmVolume: number;
  duckingEnabled: boolean;
  duckingAmount: number; // dB
  subtitleSettings: SubtitleSettings;
  watermarkSettings?: WatermarkSettings;
  outputLanguages: string[]; // 다국어 출력
}

export interface SubtitleSettings {
  enabled: boolean;
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  outlineColor: string;
  outlineWidth: number;
  position: 'top' | 'center' | 'bottom';
  marginBottom: number;
  animation: 'none' | 'fade' | 'typewriter' | 'bounce';
}

export interface WatermarkSettings {
  enabled: boolean;
  imagePath?: string;
  text?: string;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  opacity: number;
  scale: number;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: ProjectStatus;
  settings: ProjectSettings;
  panels: Panel[];
  characters: Character[];
  bgmTracks: BGMTrack[];
  sfxTracks: SFXTrack[];
  totalDuration: number;
  thumbnailPath?: string;
  outputPath?: string;
  shortFormOutputs?: ShortFormOutput[];
  chapters?: Chapter[];
  seoMetadata?: SEOMetadata;
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

// ============================================================
// 챕터/타임스탬프 관련 타입
// ============================================================

export interface Chapter {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  description?: string;
  thumbnailPath?: string;
}

// ============================================================
// SEO/메타데이터 관련 타입
// ============================================================

export interface SEOMetadata {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  category: string;
  language: string;
  thumbnailPaths: string[];
}

// ============================================================
// 숏폼 관련 타입
// ============================================================

export interface ShortFormOutput {
  id: string;
  platform: 'youtube_shorts' | 'tiktok' | 'instagram_reels';
  path: string;
  duration: number;
  highlightStartTime: number;
  thumbnailPath?: string;
  createdAt: Date;
}

// ============================================================
// 협업 관련 타입
// ============================================================

export interface TeamProject {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  members: TeamMember[];
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TeamMember {
  userId: string;
  role: MemberRole;
  joinedAt: Date;
  lastActiveAt: Date;
}

export interface Comment {
  id: string;
  projectId: string;
  userId: string;
  panelIndex?: number;
  dialogueId?: string;
  text: string;
  mentions: string[];
  resolved: boolean;
  createdAt: Date;
  updatedAt: Date;
  replies: Comment[];
}

export interface ProjectVersion {
  id: string;
  projectId: string;
  version: number;
  createdBy: string;
  createdAt: Date;
  changes: ChangeRecord[];
  snapshotPath?: string;
}

export interface ChangeRecord {
  type: 'panel' | 'character' | 'settings' | 'audio';
  action: 'create' | 'update' | 'delete';
  targetId: string;
  before: unknown;
  after: unknown;
  userId: string;
  timestamp: Date;
}

export interface CursorPosition {
  x: number;
  y: number;
  panelIndex?: number;
  element?: string;
}

export interface CollaboratorInfo {
  id: string;
  name: string;
  avatar: string;
  color: string;
  cursor?: CursorPosition;
  isOnline: boolean;
}

// ============================================================
// 사용자 관련 타입
// ============================================================

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  subscriptionTier: SubscriptionTier;
  subscriptionExpiresAt?: Date;
  usageStats: UsageStats;
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

export interface UsageStats {
  projectsCreated: number;
  videosGenerated: number;
  totalMinutesGenerated: number;
  storageUsedMB: number;
  apiCallsThisMonth: number;
}

export interface UserPreferences {
  defaultGenre: GenreType;
  defaultPlatform: PlatformType;
  defaultLanguage: string;
  emailNotifications: boolean;
  pushNotifications: boolean;
}

// ============================================================
// API 응답 타입
// ============================================================

export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: APIError;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    hasMore?: boolean;
  };
}

export interface APIError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// ============================================================
// 작업 큐 관련 타입
// ============================================================

export type JobType =
  | 'analyze_panels'
  | 'generate_tts'
  | 'generate_lipsync'
  | 'outpaint_image'
  | 'render_video'
  | 'export_shortform'
  | 'upload_youtube'
  | 'translate_dialogues';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface Job {
  id: string;
  type: JobType;
  projectId: string;
  userId: string;
  status: JobStatus;
  progress: number; // 0 to 100
  data: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: string;
  priority: number;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

// ============================================================
// Zod 스키마 (검증용)
// ============================================================

export const EmotionTypeSchema = z.enum([
  'happy',
  'sad',
  'angry',
  'surprised',
  'fear',
  'romantic',
  'tense',
  'neutral',
  'excited',
  'confused',
  'disgusted',
  'content',
]);

export const DialogueTypeSchema = z.enum(['speech', 'narration', 'thought', 'sfx', 'inner_monologue']);

export const GenderSchema = z.enum(['male', 'female', 'neutral']);

export const GenreTypeSchema = z.enum([
  'romance',
  'action',
  'horror',
  'comedy',
  'drama',
  'slice_of_life',
  'fantasy',
  'sci_fi',
  'mystery',
  'thriller',
]);

export const DialogueSchema = z.object({
  id: z.string(),
  text: z.string(),
  type: DialogueTypeSchema,
  emotion: EmotionTypeSchema,
  speakerId: z.string().nullable(),
  speakerName: z.string().nullable(),
  boundingBox: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .optional(),
  tailDirection: z.enum(['left', 'right', 'up', 'down', 'none']).optional(),
  order: z.number(),
  estimatedDuration: z.number(),
  audioPath: z.string().optional(),
  lipSyncVideoPath: z.string().optional(),
});

export const CharacterVoiceSettingsSchema = z.object({
  provider: z.enum(['edge', 'elevenlabs', 'azure', 'google', 'openai']),
  voiceId: z.string(),
  voiceName: z.string(),
  pitch: z.number().min(-20).max(20),
  rate: z.number().min(0.5).max(2),
  volume: z.number().min(0).max(1),
  style: z.string().optional(),
});

export const ProjectSettingsSchema = z.object({
  genre: GenreTypeSchema,
  targetPlatform: z.enum(['youtube', 'youtube_shorts', 'tiktok', 'instagram_reels', 'custom']),
  aspectRatio: z.enum(['16:9', '9:16', '4:3', '1:1', '21:9']),
  exportFormat: z.enum(['mp4', 'webm', 'mov', 'gif']),
  exportQuality: z.enum(['480p', '720p', '1080p', '1440p', '4k']),
  defaultPanelDuration: z.number().min(1).max(60),
  defaultTransition: z.string(),
  defaultTransitionDuration: z.number().min(0).max(5),
  enableAutoLipSync: z.boolean(),
  enableAutoOutpainting: z.boolean(),
  enableAutoSubtitles: z.boolean(),
  enableAutoBgm: z.boolean(),
  enableAutoSfx: z.boolean(),
  bgmVolume: z.number().min(0).max(1),
  duckingEnabled: z.boolean(),
  duckingAmount: z.number().min(-20).max(0),
  subtitleSettings: z.object({
    enabled: z.boolean(),
    fontFamily: z.string(),
    fontSize: z.number(),
    fontWeight: z.enum(['normal', 'bold']),
    color: z.string(),
    backgroundColor: z.string(),
    backgroundOpacity: z.number(),
    outlineColor: z.string(),
    outlineWidth: z.number(),
    position: z.enum(['top', 'center', 'bottom']),
    marginBottom: z.number(),
    animation: z.enum(['none', 'fade', 'typewriter', 'bounce']),
  }),
  watermarkSettings: z
    .object({
      enabled: z.boolean(),
      imagePath: z.string().optional(),
      text: z.string().optional(),
      position: z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center']),
      opacity: z.number(),
      scale: z.number(),
    })
    .optional(),
  outputLanguages: z.array(z.string()),
});

// ============================================================
// 유틸리티 타입
// ============================================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type PickRequired<T, K extends keyof T> = T & Required<Pick<T, K>>;

export type Nullable<T> = T | null;

export type Optional<T> = T | undefined;
