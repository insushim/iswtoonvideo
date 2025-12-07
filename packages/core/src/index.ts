// ============================================================
// WebtoonCinema Pro - Core Package
// 모든 핵심 기능 통합 내보내기
// ============================================================

// Types
export * from './types';

// Gemini AI
export {
  initializeGemini,
  getVisionModel,
  getTextModel,
  analyzeWebtoonPanel,
  analyzeMultiplePanels,
  translateText,
  translateDialogues,
  generateChapterTitle,
  generateVideoTitle,
  generateSEOMetadata as generateAISEOMetadata,
  imageToBase64,
  base64ToFile,
} from './lib/gemini';

export type {
  PanelAnalysisResult,
  BatchAnalysisResult,
  TranslationResult,
  SEOGenerationResult,
} from './lib/gemini';

// TTS (Text-to-Speech)
export {
  generateSpeech,
  generateEdgeTTS,
  generateElevenLabsTTS,
  generateAzureTTS,
  generateGoogleTTS,
  generateBatchTTS,
  assignVoiceToCharacter,
  getAvailableVoices,
  getAllAvailableVoices,
  cloneVoice,
  getElevenLabsVoices,
  EDGE_TTS_VOICES,
  EMOTION_PROSODY,
} from './lib/tts';

export type {
  TTSOptions,
  TTSResult,
  VoiceInfo,
  ElevenLabsOptions,
  VoiceCloneOptions,
  BatchTTSOptions,
  BatchTTSResult,
} from './lib/tts';

// FFmpeg Video Generation
export {
  generateVideo,
  createPanelClip,
  generateKenBurnsFilter,
  generateTransitionFilter,
  generateColorGradingFilter,
  generateSubtitleFile,
  mixAudio,
  getImageDimensions,
  getVideoDuration,
  extractFrame,
  RESOLUTION_MAP,
  ASPECT_RATIO_MAP,
} from './lib/ffmpeg';

export type {
  VideoGenerationOptions,
  KenBurnsOptions,
  TransitionOptions,
  AudioMixOptions,
  PanelClipOptions,
  SubtitleEntry,
} from './lib/ffmpeg';

// BGM & Sound Effects
export {
  searchPixabayMusic,
  downloadPixabayTrack,
  selectBGM,
  selectAndDownloadBGM,
  selectSFX,
  selectAndDownloadSFX,
  generateSceneBGM,
  generateProjectBGMPlan,
  insertSFX,
  generateDuckingConfig,
  EMOTION_TO_MUSIC_GENRE,
  GENRE_TO_MUSIC_STYLE,
  SFX_CATEGORIES,
  DEFAULT_BGM_LIBRARY,
} from './lib/bgm';

export type {
  PixabaySearchOptions,
  PixabayTrack,
  BGMSelectionOptions,
  SFXSelectionOptions,
  SceneBGMOptions,
  BGMSegment,
  ProjectBGMOptions,
  ProjectBGMPlan,
  SFXInsertionOptions,
  DuckingConfig,
} from './lib/bgm';

// Lip Sync Animation
export {
  generateLipSync,
  generateSadTalkerLipSync,
  generateWav2LipLipSync,
  generateSyncLipSync,
  extractFaceRegion,
  compositeLipSyncToPanel,
  generateBatchLipSync,
  checkLipSyncProviderAvailability,
  getRecommendedProvider as getRecommendedLipSyncProvider,
} from './lib/lipsync';

export type {
  LipSyncOptions,
  SadTalkerOptions,
  Wav2LipOptions,
  SyncLipSyncOptions,
  LipSyncResult,
  CompositeOptions,
  BatchLipSyncOptions,
  BatchLipSyncResult,
} from './lib/lipsync';

// Outpainting (AI Background Expansion)
export {
  outpaintImage,
  outpaintWithStability,
  outpaintWithReplicate,
  outpaintWithGetImg,
  outpaintWithPadding,
  outpaintBatch,
  calculateExpansion,
  generateStylePrompt,
  checkOutpaintProviderAvailability,
  getRecommendedOutpaintProvider,
} from './lib/outpainting';

export type {
  OutpaintOptions,
  StabilityOutpaintOptions,
  ReplicateOutpaintOptions,
  GetImgOutpaintOptions,
  OutpaintResult,
  ExpansionCalculation,
  BatchOutpaintOptions,
  BatchOutpaintResult,
} from './lib/outpainting';

// Templates & Presets
export {
  GENRE_PRESETS,
  getPreset,
  getAllPresets,
  getPresetNames,
  adjustPresetForEmotion,
  createCustomPreset,
  optimizePresetForPlatform,
} from './lib/templates';

export type {
  GenrePreset,
  PlatformOptimization,
} from './lib/templates';

// YouTube Integration
export {
  YouTubeUploader,
  YOUTUBE_CATEGORIES,
  WEBTOON_RECOMMENDED_CATEGORIES,
  generateYouTubeMetadata,
  optimizeForShorts,
} from './lib/youtube';

export type {
  YouTubeCredentials,
  YouTubeTokens,
  VideoUploadOptions,
  VideoUploadResult,
  PlaylistInfo,
  ChannelInfo,
  GeneratedMetadata,
  ShortsOptimizationResult,
} from './lib/youtube';

// Short Form Conversion
export {
  convertToShortForm,
  convertToAllPlatforms,
  PLATFORM_SPECS,
  getPlatformRecommendations,
} from './lib/shortform';

export type {
  ShortFormPlatform,
  PlatformSpec,
  ShortFormOptions,
  ShortFormResult,
  HighlightScene,
  BatchShortFormOptions,
  BatchShortFormResult,
} from './lib/shortform';

// Collaboration
export {
  CollaborationServer,
  RedisVersionManager,
  checkPermissions,
  sendNotification,
  getNotifications,
  markNotificationAsRead,
} from './lib/collaboration';

export type {
  ProjectRoom,
  CollaborationEvent,
  ElementLock,
  VersionManager,
  PermissionCheck,
  Notification,
} from './lib/collaboration';

// Analytics
export {
  trackEvent,
  startViewSession,
  updateViewSession,
  endViewSession,
  getProjectAnalytics,
  getRetentionData,
  getDailyStats,
  getTopProjects,
  getGrowthMetrics,
  exportAnalyticsToCSV,
} from './lib/analytics';

export type {
  ProjectAnalytics,
  EngagementPoint,
  RetentionData,
  ViewerDemographics,
  DailyStats,
  TopProject,
  AnalyticsEvent,
  EventType,
  ViewSession,
  GrowthMetrics,
} from './lib/analytics';

// SEO
export {
  generateTitle,
  generateDescription,
  generateTags,
  generateHashtags,
  suggestThumbnailText,
  generateMultiLangSEO,
  calculateSEOScore,
  PLATFORM_GUIDELINES,
} from './lib/seo';

export type {
  SEOMetadata,
  ThumbnailTextSuggestion,
  ClickbaitOptions,
  MultiLangSEO,
  SEOScore,
} from './lib/seo';
