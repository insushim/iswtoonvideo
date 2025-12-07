// ============================================================
// WebtoonCinema Pro - SEO & Metadata Generation
// AI 기반 제목, 설명, 태그, 해시태그 자동 생성
// ============================================================

import { GenreType, Dialogue } from '../../types';

// ============================================================
// 타입 정의
// ============================================================

export interface SEOMetadata {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  category: string;
  language: string;
}

export interface ThumbnailTextSuggestion {
  mainText: string;
  subText?: string;
  style: 'dramatic' | 'clean' | 'bold' | 'minimal';
  position: 'center' | 'top' | 'bottom' | 'overlay';
}

export interface ClickbaitOptions {
  intensity: 'low' | 'medium' | 'high';
  includeEmoji: boolean;
  includeQuestion: boolean;
  maxLength: number;
}

// ============================================================
// 플랫폼별 SEO 가이드라인
// ============================================================

export const PLATFORM_GUIDELINES = {
  youtube: {
    titleMaxLength: 100,
    descriptionMaxLength: 5000,
    maxTags: 500,
    maxTagsCount: 30,
    recommendedHashtags: 3,
  },
  youtube_shorts: {
    titleMaxLength: 100,
    descriptionMaxLength: 200,
    maxTags: 500,
    maxTagsCount: 10,
    recommendedHashtags: 5,
  },
  tiktok: {
    titleMaxLength: 0, // 제목 없음
    descriptionMaxLength: 300,
    maxTags: 0,
    maxTagsCount: 0,
    recommendedHashtags: 5,
  },
  instagram_reels: {
    titleMaxLength: 0,
    descriptionMaxLength: 2200,
    maxTags: 0,
    maxTagsCount: 0,
    recommendedHashtags: 30,
  },
};

// ============================================================
// 장르별 키워드
// ============================================================

const GENRE_KEYWORDS: Record<GenreType, { ko: string[]; en: string[] }> = {
  romance: {
    ko: ['로맨스', '연애', '설렘', '사랑', '달달', '심쿵', '썸', '러브', '커플', '로맨틱'],
    en: ['romance', 'love', 'relationship', 'dating', 'sweet', 'couple', 'romantic'],
  },
  action: {
    ko: ['액션', '전투', '격투', '싸움', '능력', '배틀', '무협', '아드레날린', '스릴'],
    en: ['action', 'fight', 'battle', 'combat', 'power', 'adventure', 'thrill'],
  },
  horror: {
    ko: ['공포', '호러', '무서운', '스릴러', '소름', '귀신', '저주', '괴담', '미스터리'],
    en: ['horror', 'scary', 'thriller', 'ghost', 'creepy', 'haunted', 'supernatural'],
  },
  comedy: {
    ko: ['코미디', '개그', '웃긴', '병맛', '유머', '코믹', '재밌는', '꿀잼', '빵터짐'],
    en: ['comedy', 'funny', 'humor', 'hilarious', 'lol', 'laugh', 'fun'],
  },
  drama: {
    ko: ['드라마', '감동', '눈물', '스토리', '인생', '성장', '가족', '우정', '감성'],
    en: ['drama', 'emotional', 'touching', 'story', 'life', 'family', 'friendship'],
  },
  slice_of_life: {
    ko: ['일상', '힐링', '소소한', '평화로운', '따뜻한', '일상물', '생활', '소확행'],
    en: ['slice of life', 'daily', 'peaceful', 'relaxing', 'healing', 'everyday'],
  },
  fantasy: {
    ko: ['판타지', '이세계', '마법', '용사', '던전', '모험', '마왕', '환생', '회귀'],
    en: ['fantasy', 'isekai', 'magic', 'hero', 'adventure', 'dragon', 'epic'],
  },
  sci_fi: {
    ko: ['SF', '과학', '미래', '우주', '로봇', '사이버', 'AI', '디스토피아', '기술'],
    en: ['sci-fi', 'science fiction', 'future', 'space', 'robot', 'cyber', 'tech'],
  },
  mystery: {
    ko: ['미스터리', '추리', '탐정', '사건', '범인', '수사', '비밀', '반전', '스릴러'],
    en: ['mystery', 'detective', 'crime', 'investigation', 'secret', 'twist'],
  },
  thriller: {
    ko: ['스릴러', '서스펜스', '긴장', '추격', '생존', '위기', '음모', '반전', '충격'],
    en: ['thriller', 'suspense', 'tension', 'chase', 'survival', 'conspiracy'],
  },
};

// ============================================================
// 제목 생성
// ============================================================

export function generateTitle(
  projectTitle: string,
  genre: GenreType,
  keyDialogue?: string,
  options?: ClickbaitOptions
): string {
  const intensity = options?.intensity || 'medium';
  const includeEmoji = options?.includeEmoji ?? true;
  const maxLength = options?.maxLength || 60;

  const hooks: Record<GenreType, string[]> = {
    romance: ['💕 심쿵주의', '🥰 설렘폭발', '💘 이거 실화?', '❤️ 미친 케미'],
    action: ['🔥 레전드 전투씬', '⚔️ 소름돋는', '💥 역대급', '🎬 명장면'],
    horror: ['😱 소름주의', '👻 무서움주의', '🫣 심약자주의', '💀 충격'],
    comedy: ['🤣 웃음참기 실패', '😂 빵터짐', '🤭 미친 센스', '💀 복부폭발'],
    drama: ['😭 눈물주의', '💔 가슴이 먹먹', '🥺 감동실화', '💧 울컥'],
    slice_of_life: ['☀️ 힐링됨', '🌸 소소한 행복', '😊 따뜻한', '🏠 공감100%'],
    fantasy: ['⚡ 먼치킨', '🐉 역대급 스케일', '✨ 압도적', '🗡️ 전설의'],
    sci_fi: ['🤖 충격적', '🚀 미래에서 온', '💎 신기술', '🌌 우주급'],
    mystery: ['🔍 소름돋는 반전', '❓ 범인은 누구', '🕵️ 충격 결말', '🧩 미스터리'],
    thriller: ['😰 긴장감 폭발', '🔪 소름주의', '💀 충격 전개', '🎭 반전'],
  };

  const genreHooks = hooks[genre] || hooks.drama;
  const selectedHook = genreHooks[Math.floor(Math.random() * genreHooks.length)];

  let title = '';

  if (intensity === 'high' && includeEmoji) {
    title = `${selectedHook} ${projectTitle}`;
  } else if (intensity === 'medium') {
    const emojiPart = includeEmoji ? selectedHook.split(' ')[0] + ' ' : '';
    title = `${emojiPart}${projectTitle}`;
  } else {
    title = projectTitle;
  }

  // 키 대사 추가 (있는 경우)
  if (keyDialogue && title.length + keyDialogue.length + 5 < maxLength) {
    title += ` "${keyDialogue.slice(0, 20)}..."`;
  }

  return title.slice(0, maxLength);
}

// ============================================================
// 설명 생성
// ============================================================

export function generateDescription(
  projectTitle: string,
  genre: GenreType,
  dialogues: Dialogue[],
  chapters?: Array<{ title: string; startTime: number }>,
  platform: 'youtube' | 'youtube_shorts' | 'tiktok' | 'instagram_reels' = 'youtube'
): string {
  const guidelines = PLATFORM_GUIDELINES[platform];
  const maxLength = guidelines.descriptionMaxLength;

  const genreKeywords = GENRE_KEYWORDS[genre];
  const keyDialogues = dialogues.slice(0, 3).map((d) => d.text).join(' ');

  let description = '';

  // 제목 및 소개
  description += `${projectTitle}\n\n`;

  // 줄거리 (YouTube만)
  if (platform === 'youtube' && keyDialogues) {
    description += `📖 줄거리\n`;
    description += `${keyDialogues.slice(0, 200)}...\n\n`;
  }

  // 해시태그
  const hashtags = generateHashtags(genre, platform);
  description += hashtags.join(' ') + '\n\n';

  // 챕터 (YouTube만)
  if (platform === 'youtube' && chapters && chapters.length > 0) {
    description += `📑 챕터\n`;
    for (const chapter of chapters) {
      description += `${formatTime(chapter.startTime)} ${chapter.title}\n`;
    }
    description += '\n';
  }

  // 푸터
  if (platform === 'youtube') {
    description += `---\n`;
    description += `🎬 WebtoonCinema Pro로 제작된 웹툰 영상화 콘텐츠입니다.\n`;
    description += `❤️ 좋아요와 구독 부탁드립니다!\n`;
    description += `💬 댓글로 의견을 남겨주세요!\n`;
  }

  return description.slice(0, maxLength);
}

// ============================================================
// 태그 생성
// ============================================================

export function generateTags(
  projectTitle: string,
  genre: GenreType,
  additionalKeywords?: string[]
): string[] {
  const tags: string[] = [];

  // 기본 태그
  tags.push('웹툰', '웹툰영상화', 'webtoon', '만화', 'comic', 'manhwa');

  // 프로젝트 제목 기반 태그
  const titleWords = projectTitle.split(/\s+/).filter((w) => w.length > 1);
  tags.push(...titleWords);

  // 장르 태그
  const genreKeywords = GENRE_KEYWORDS[genre];
  tags.push(...genreKeywords.ko, ...genreKeywords.en);

  // 추가 키워드
  if (additionalKeywords) {
    tags.push(...additionalKeywords);
  }

  // 중복 제거 및 정리
  const uniqueTags = [...new Set(tags.map((t) => t.toLowerCase()))];

  return uniqueTags.slice(0, 30);
}

// ============================================================
// 해시태그 생성
// ============================================================

export function generateHashtags(
  genre: GenreType,
  platform: 'youtube' | 'youtube_shorts' | 'tiktok' | 'instagram_reels' = 'youtube'
): string[] {
  const guidelines = PLATFORM_GUIDELINES[platform];
  const maxHashtags = guidelines.recommendedHashtags;

  const baseHashtags = ['#웹툰', '#웹툰영상화', '#만화'];
  const genreHashtags = GENRE_KEYWORDS[genre].ko.slice(0, 3).map((k) => `#${k}`);

  const platformSpecific: Record<string, string[]> = {
    youtube: ['#유튜브', '#영상'],
    youtube_shorts: ['#shorts', '#쇼츠'],
    tiktok: ['#틱톡', '#fyp', '#foryou'],
    instagram_reels: ['#reels', '#릴스', '#인스타'],
  };

  const allHashtags = [
    ...baseHashtags,
    ...genreHashtags,
    ...platformSpecific[platform],
  ];

  return [...new Set(allHashtags)].slice(0, maxHashtags);
}

// ============================================================
// 썸네일 텍스트 제안
// ============================================================

export function suggestThumbnailText(
  projectTitle: string,
  genre: GenreType,
  keyDialogue?: string
): ThumbnailTextSuggestion[] {
  const suggestions: ThumbnailTextSuggestion[] = [];

  // 장르별 스타일
  const genreStyles: Record<GenreType, ThumbnailTextSuggestion['style']> = {
    romance: 'clean',
    action: 'bold',
    horror: 'dramatic',
    comedy: 'bold',
    drama: 'dramatic',
    slice_of_life: 'minimal',
    fantasy: 'bold',
    sci_fi: 'dramatic',
    mystery: 'dramatic',
    thriller: 'bold',
  };

  const style = genreStyles[genre];

  // 제목 기반
  suggestions.push({
    mainText: projectTitle.slice(0, 15),
    style,
    position: 'center',
  });

  // 키 대사 기반
  if (keyDialogue) {
    suggestions.push({
      mainText: `"${keyDialogue.slice(0, 20)}..."`,
      subText: projectTitle,
      style,
      position: 'overlay',
    });
  }

  // 장르별 후킹 문구
  const hookTexts: Record<GenreType, string[]> = {
    romance: ['심쿵주의💕', '설렘폭발', '달달모먼트'],
    action: ['레전드🔥', '명장면', '소름돋는'],
    horror: ['소름주의😱', '무서움주의', '충격'],
    comedy: ['웃음참기실패🤣', '빵터짐', '꿀잼'],
    drama: ['눈물주의😭', '감동실화', '가슴먹먹'],
    slice_of_life: ['힐링☀️', '공감100%', '따뜻한'],
    fantasy: ['먼치킨⚡', '역대급', '전설의'],
    sci_fi: ['충격🤖', '미래에서', '신기술'],
    mystery: ['반전주의🔍', '범인은?', '충격결말'],
    thriller: ['긴장감😰', '충격전개', '반전'],
  };

  const hooks = hookTexts[genre];
  for (const hook of hooks.slice(0, 2)) {
    suggestions.push({
      mainText: hook,
      subText: projectTitle.slice(0, 10),
      style: 'bold',
      position: 'top',
    });
  }

  return suggestions;
}

// ============================================================
// 유틸리티 함수
// ============================================================

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ============================================================
// 다국어 SEO 생성
// ============================================================

export interface MultiLangSEO {
  language: string;
  title: string;
  description: string;
  tags: string[];
}

export function generateMultiLangSEO(
  projectTitle: string,
  genre: GenreType,
  dialogues: Dialogue[],
  targetLanguages: string[] = ['ko', 'en', 'ja']
): MultiLangSEO[] {
  const results: MultiLangSEO[] = [];

  // 현재는 간단한 템플릿 기반
  // 실제 구현에서는 Gemini API로 번역
  const templates: Record<string, { titlePrefix: string; descriptionPrefix: string }> = {
    ko: { titlePrefix: '', descriptionPrefix: '웹툰 영상화 - ' },
    en: { titlePrefix: '[ENG] ', descriptionPrefix: 'Webtoon Animation - ' },
    ja: { titlePrefix: '[JP] ', descriptionPrefix: 'ウェブトゥーン映像化 - ' },
    'zh-CN': { titlePrefix: '[中文] ', descriptionPrefix: '网漫动画化 - ' },
    es: { titlePrefix: '[ES] ', descriptionPrefix: 'Animación Webtoon - ' },
  };

  for (const lang of targetLanguages) {
    const template = templates[lang] || templates.ko;

    results.push({
      language: lang,
      title: template.titlePrefix + projectTitle,
      description: template.descriptionPrefix + projectTitle,
      tags: generateTags(projectTitle, genre),
    });
  }

  return results;
}

// ============================================================
// SEO 점수 계산
// ============================================================

export interface SEOScore {
  overall: number; // 0-100
  titleScore: number;
  descriptionScore: number;
  tagsScore: number;
  suggestions: string[];
}

export function calculateSEOScore(metadata: SEOMetadata): SEOScore {
  const suggestions: string[] = [];
  let titleScore = 100;
  let descriptionScore = 100;
  let tagsScore = 100;

  // 제목 점수
  if (metadata.title.length < 20) {
    titleScore -= 20;
    suggestions.push('제목이 너무 짧습니다. 20자 이상을 권장합니다.');
  }
  if (metadata.title.length > 70) {
    titleScore -= 10;
    suggestions.push('제목이 길어 잘릴 수 있습니다. 70자 이내를 권장합니다.');
  }
  if (!/[!?💕🔥😱🤣]/.test(metadata.title)) {
    titleScore -= 10;
    suggestions.push('제목에 이모지나 강조 표현을 추가하면 클릭률이 높아집니다.');
  }

  // 설명 점수
  if (metadata.description.length < 100) {
    descriptionScore -= 30;
    suggestions.push('설명이 너무 짧습니다. 최소 100자 이상을 권장합니다.');
  }
  if (!metadata.description.includes('#')) {
    descriptionScore -= 15;
    suggestions.push('설명에 해시태그를 추가하세요.');
  }

  // 태그 점수
  if (metadata.tags.length < 5) {
    tagsScore -= 30;
    suggestions.push('태그가 부족합니다. 최소 5개 이상을 권장합니다.');
  }
  if (metadata.tags.length > 20) {
    tagsScore -= 10;
    suggestions.push('태그가 너무 많습니다. 관련성 높은 태그만 사용하세요.');
  }

  const overall = Math.round((titleScore + descriptionScore + tagsScore) / 3);

  return {
    overall,
    titleScore,
    descriptionScore,
    tagsScore,
    suggestions,
  };
}
