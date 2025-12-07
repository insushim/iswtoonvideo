// ============================================================
// WebtoonCinema Pro - YouTube Integration
// 직접 업로드, 메타데이터 관리, 자막, 예약 게시
// ============================================================

import { google, youtube_v3 } from 'googleapis';
import { OAuth2Client, Credentials } from 'google-auth-library';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';

// ============================================================
// 타입 정의
// ============================================================

export interface YouTubeCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface YouTubeTokens {
  accessToken: string;
  refreshToken: string;
  expiryDate?: number;
}

export interface VideoUploadOptions {
  videoPath: string;
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  privacyStatus: 'public' | 'unlisted' | 'private';
  thumbnailPath?: string;
  subtitlePaths?: Array<{ language: string; path: string }>;
  chapters?: Array<{ title: string; startTime: number }>;
  scheduledAt?: Date;
  playlistId?: string;
  madeForKids?: boolean;
  defaultLanguage?: string;
  defaultAudioLanguage?: string;
}

export interface VideoUploadResult {
  videoId: string;
  videoUrl: string;
  thumbnailUrl?: string;
  status: string;
}

export interface PlaylistInfo {
  id: string;
  title: string;
  description: string;
  itemCount: number;
  thumbnailUrl?: string;
}

export interface ChannelInfo {
  id: string;
  title: string;
  description: string;
  subscriberCount: number;
  videoCount: number;
  viewCount: number;
  thumbnailUrl: string;
}

// ============================================================
// YouTube 카테고리
// ============================================================

export const YOUTUBE_CATEGORIES = {
  '1': 'Film & Animation',
  '2': 'Autos & Vehicles',
  '10': 'Music',
  '15': 'Pets & Animals',
  '17': 'Sports',
  '18': 'Short Movies',
  '19': 'Travel & Events',
  '20': 'Gaming',
  '21': 'Videoblogging',
  '22': 'People & Blogs',
  '23': 'Comedy',
  '24': 'Entertainment',
  '25': 'News & Politics',
  '26': 'Howto & Style',
  '27': 'Education',
  '28': 'Science & Technology',
  '29': 'Nonprofits & Activism',
  '30': 'Movies',
  '31': 'Anime/Animation',
  '32': 'Action/Adventure',
  '33': 'Classics',
  '34': 'Comedy',
  '35': 'Documentary',
  '36': 'Drama',
  '37': 'Family',
  '38': 'Foreign',
  '39': 'Horror',
  '40': 'Sci-Fi/Fantasy',
  '41': 'Thriller',
  '42': 'Shorts',
  '43': 'Shows',
  '44': 'Trailers',
};

// 웹툰 영상에 적합한 카테고리
export const WEBTOON_RECOMMENDED_CATEGORIES = ['24', '1', '23']; // Entertainment, Film & Animation, Comedy

// ============================================================
// YouTubeUploader 클래스
// ============================================================

export class YouTubeUploader {
  private oauth2Client: OAuth2Client;
  private youtube: youtube_v3.Youtube | null = null;

  constructor(credentials: YouTubeCredentials) {
    this.oauth2Client = new google.auth.OAuth2(
      credentials.clientId,
      credentials.clientSecret,
      credentials.redirectUri
    );
  }

  // ============================================================
  // 인증
  // ============================================================

  getAuthUrl(state?: string): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube',
        'https://www.googleapis.com/auth/youtube.force-ssl',
        'https://www.googleapis.com/auth/youtube.readonly',
      ],
      state,
    });
  }

  async exchangeCodeForTokens(code: string): Promise<Credentials> {
    const { tokens } = await this.oauth2Client.getToken(code);
    this.oauth2Client.setCredentials(tokens);
    this.initializeYouTube();
    return tokens;
  }

  setTokens(tokens: Credentials): void {
    this.oauth2Client.setCredentials(tokens);
    this.initializeYouTube();
  }

  private initializeYouTube(): void {
    this.youtube = google.youtube({
      version: 'v3',
      auth: this.oauth2Client,
    });
  }

  private getYouTube(): youtube_v3.Youtube {
    if (!this.youtube) {
      throw new Error('YouTube client not initialized. Call setTokens first.');
    }
    return this.youtube;
  }

  // ============================================================
  // 채널 정보
  // ============================================================

  async getChannelInfo(): Promise<ChannelInfo> {
    const youtube = this.getYouTube();

    const response = await youtube.channels.list({
      part: ['snippet', 'statistics'],
      mine: true,
    });

    const channel = response.data.items?.[0];
    if (!channel) {
      throw new Error('No channel found');
    }

    return {
      id: channel.id || '',
      title: channel.snippet?.title || '',
      description: channel.snippet?.description || '',
      subscriberCount: parseInt(channel.statistics?.subscriberCount || '0'),
      videoCount: parseInt(channel.statistics?.videoCount || '0'),
      viewCount: parseInt(channel.statistics?.viewCount || '0'),
      thumbnailUrl: channel.snippet?.thumbnails?.default?.url || '',
    };
  }

  // ============================================================
  // 동영상 업로드
  // ============================================================

  async uploadVideo(
    options: VideoUploadOptions,
    onProgress?: (progress: number) => void
  ): Promise<VideoUploadResult> {
    const youtube = this.getYouTube();

    const {
      videoPath,
      title,
      description,
      tags,
      categoryId,
      privacyStatus,
      chapters,
      scheduledAt,
      madeForKids = false,
      defaultLanguage = 'ko',
      defaultAudioLanguage = 'ko',
    } = options;

    // 챕터 정보를 설명에 추가
    let fullDescription = description;
    if (chapters && chapters.length > 0) {
      fullDescription += '\n\n📑 챕터\n';
      chapters.forEach((chapter) => {
        const time = this.formatTime(chapter.startTime);
        fullDescription += `${time} ${chapter.title}\n`;
      });
    }

    // 파일 크기 확인
    const fileStats = fs.statSync(videoPath);
    const fileSize = fileStats.size;

    // 비디오 업로드
    const res = await youtube.videos.insert(
      {
        part: ['snippet', 'status'],
        requestBody: {
          snippet: {
            title,
            description: fullDescription,
            tags,
            categoryId,
            defaultLanguage,
            defaultAudioLanguage,
          },
          status: {
            privacyStatus,
            publishAt: scheduledAt?.toISOString(),
            selfDeclaredMadeForKids: madeForKids,
          },
        },
        media: {
          body: fs.createReadStream(videoPath),
        },
      },
      {
        onUploadProgress: (evt: { bytesRead: number }) => {
          const progress = (evt.bytesRead / fileSize) * 100;
          onProgress?.(Math.round(progress));
        },
      }
    );

    const videoId = res.data.id;
    if (!videoId) {
      throw new Error('Video upload failed: No video ID returned');
    }

    // 썸네일 업로드
    if (options.thumbnailPath) {
      await this.uploadThumbnail(videoId, options.thumbnailPath);
    }

    // 자막 업로드
    if (options.subtitlePaths) {
      for (const subtitle of options.subtitlePaths) {
        await this.uploadCaption(videoId, subtitle.language, subtitle.path);
      }
    }

    // 재생목록에 추가
    if (options.playlistId) {
      await this.addToPlaylist(options.playlistId, videoId);
    }

    return {
      videoId,
      videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: res.data.snippet?.thumbnails?.default?.url || undefined,
      status: res.data.status?.uploadStatus || 'uploaded',
    };
  }

  // ============================================================
  // 썸네일 업로드
  // ============================================================

  async uploadThumbnail(videoId: string, thumbnailPath: string): Promise<void> {
    const youtube = this.getYouTube();

    await youtube.thumbnails.set({
      videoId,
      media: {
        body: fs.createReadStream(thumbnailPath),
      },
    });
  }

  // ============================================================
  // 자막 업로드
  // ============================================================

  async uploadCaption(
    videoId: string,
    language: string,
    captionPath: string
  ): Promise<void> {
    const youtube = this.getYouTube();

    const languageNames: Record<string, string> = {
      ko: 'Korean',
      en: 'English',
      ja: 'Japanese',
      'zh-CN': 'Chinese (Simplified)',
      'zh-TW': 'Chinese (Traditional)',
      es: 'Spanish',
      fr: 'French',
      de: 'German',
    };

    await youtube.captions.insert({
      part: ['snippet'],
      requestBody: {
        snippet: {
          videoId,
          language,
          name: languageNames[language] || language,
        },
      },
      media: {
        body: fs.createReadStream(captionPath),
      },
    });
  }

  // ============================================================
  // 재생목록 관리
  // ============================================================

  async getPlaylists(): Promise<PlaylistInfo[]> {
    const youtube = this.getYouTube();

    const response = await youtube.playlists.list({
      part: ['snippet', 'contentDetails'],
      mine: true,
      maxResults: 50,
    });

    return (response.data.items || []).map((playlist: youtube_v3.Schema$Playlist) => ({
      id: playlist.id || '',
      title: playlist.snippet?.title || '',
      description: playlist.snippet?.description || '',
      itemCount: playlist.contentDetails?.itemCount || 0,
      thumbnailUrl: playlist.snippet?.thumbnails?.default?.url || undefined,
    }));
  }

  async createPlaylist(
    title: string,
    description: string,
    privacyStatus: 'public' | 'unlisted' | 'private' = 'public'
  ): Promise<string> {
    const youtube = this.getYouTube();

    const response = await youtube.playlists.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title,
          description,
        },
        status: {
          privacyStatus,
        },
      },
    });

    return response.data.id || '';
  }

  async addToPlaylist(playlistId: string, videoId: string): Promise<void> {
    const youtube = this.getYouTube();

    await youtube.playlistItems.insert({
      part: ['snippet'],
      requestBody: {
        snippet: {
          playlistId,
          resourceId: {
            kind: 'youtube#video',
            videoId,
          },
        },
      },
    });
  }

  // ============================================================
  // 동영상 관리
  // ============================================================

  async updateVideo(
    videoId: string,
    updates: {
      title?: string;
      description?: string;
      tags?: string[];
      categoryId?: string;
      privacyStatus?: 'public' | 'unlisted' | 'private';
    }
  ): Promise<void> {
    const youtube = this.getYouTube();

    const parts: string[] = [];
    const requestBody: youtube_v3.Schema$Video = { id: videoId };

    if (updates.title || updates.description || updates.tags || updates.categoryId) {
      parts.push('snippet');
      requestBody.snippet = {
        title: updates.title,
        description: updates.description,
        tags: updates.tags,
        categoryId: updates.categoryId,
      };
    }

    if (updates.privacyStatus) {
      parts.push('status');
      requestBody.status = {
        privacyStatus: updates.privacyStatus,
      };
    }

    if (parts.length > 0) {
      await youtube.videos.update({
        part: parts,
        requestBody,
      });
    }
  }

  async deleteVideo(videoId: string): Promise<void> {
    const youtube = this.getYouTube();
    await youtube.videos.delete({ id: videoId });
  }

  async getVideoStatus(videoId: string): Promise<{
    status: string;
    privacyStatus: string;
    viewCount: number;
    likeCount: number;
    commentCount: number;
  }> {
    const youtube = this.getYouTube();

    const response = await youtube.videos.list({
      part: ['status', 'statistics'],
      id: [videoId],
    });

    const video = response.data.items?.[0];
    if (!video) {
      throw new Error('Video not found');
    }

    return {
      status: video.status?.uploadStatus || 'unknown',
      privacyStatus: video.status?.privacyStatus || 'unknown',
      viewCount: parseInt(video.statistics?.viewCount || '0'),
      likeCount: parseInt(video.statistics?.likeCount || '0'),
      commentCount: parseInt(video.statistics?.commentCount || '0'),
    };
  }

  // ============================================================
  // 유틸리티
  // ============================================================

  private formatTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);

    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}

// ============================================================
// 메타데이터 자동 생성
// ============================================================

export interface GeneratedMetadata {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
}

export function generateYouTubeMetadata(
  projectTitle: string,
  genre: string,
  dialogueSummary: string,
  chapters?: Array<{ title: string; startTime: number }>
): GeneratedMetadata {
  // 장르에 따른 카테고리 선택
  const genreToCategoryMap: Record<string, string> = {
    romance: '24', // Entertainment
    action: '1', // Film & Animation
    horror: '1',
    comedy: '23', // Comedy
    drama: '24',
    slice_of_life: '24',
    fantasy: '1',
    sci_fi: '1',
    mystery: '24',
    thriller: '24',
  };

  const categoryId = genreToCategoryMap[genre] || '24';

  // 태그 생성
  const baseTags = ['웹툰', '웹툰영상화', 'webtoon', '만화', 'comic'];
  const genreTags: Record<string, string[]> = {
    romance: ['로맨스', '로맨스웹툰', '연애', 'romance'],
    action: ['액션', '액션웹툰', '전투', 'action'],
    horror: ['공포', '호러', '무서운이야기', 'horror'],
    comedy: ['코믹', '코미디', '개그', 'comedy', 'funny'],
    drama: ['드라마', '감동', 'drama'],
    slice_of_life: ['일상', '일상물', 'slice of life'],
    fantasy: ['판타지', '이세계', 'fantasy'],
    sci_fi: ['SF', '과학', 'sci-fi'],
    mystery: ['미스터리', '추리', 'mystery'],
    thriller: ['스릴러', '서스펜스', 'thriller'],
  };

  const tags = [...baseTags, ...(genreTags[genre] || [])];

  // 설명 생성
  let description = `${projectTitle}\n\n`;
  description += `#웹툰영상화 #${genre} #웹툰\n\n`;
  description += `이 영상은 웹툰을 영상화한 콘텐츠입니다.\n`;
  description += `원작 웹툰의 감동을 영상으로 즐겨보세요!\n\n`;

  if (dialogueSummary) {
    description += `📖 줄거리\n${dialogueSummary.slice(0, 300)}...\n\n`;
  }

  if (chapters && chapters.length > 0) {
    description += `📑 챕터\n`;
    chapters.forEach((chapter) => {
      const time = formatTimeForDescription(chapter.startTime);
      description += `${time} ${chapter.title}\n`;
    });
    description += '\n';
  }

  description += `---\n`;
  description += `🎬 WebtoonCinema Pro로 제작됨\n`;
  description += `#shorts 가능한 숏폼 버전도 확인하세요!\n`;

  return {
    title: projectTitle,
    description,
    tags,
    categoryId,
  };
}

function formatTimeForDescription(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ============================================================
// YouTube Shorts 최적화
// ============================================================

export interface ShortsOptimizationResult {
  recommendedTitle: string;
  recommendedDescription: string;
  recommendedTags: string[];
  hookSuggestions: string[];
}

export function optimizeForShorts(
  originalTitle: string,
  genre: string,
  keyMoment: string
): ShortsOptimizationResult {
  // Shorts용 제목 (짧고 임팩트 있게)
  const hookPhrases: Record<string, string[]> = {
    romance: ['💕 심쿵주의', '🥰 설렘폭발', '💘 로맨스 모먼트'],
    action: ['🔥 액션 폭발', '⚔️ 전투신 클립', '💥 명장면'],
    horror: ['😱 소름주의', '👻 무서움주의', '🫣 심약자주의'],
    comedy: ['🤣 웃음주의', '😂 빵터짐', '🤭 웃긴장면'],
    drama: ['😭 감동주의', '💔 눈물주의', '🥺 명장면'],
  };

  const hooks = hookPhrases[genre] || ['✨ 명장면'];
  const selectedHook = hooks[Math.floor(Math.random() * hooks.length)];

  const recommendedTitle = `${selectedHook} ${originalTitle.slice(0, 30)}`;

  const recommendedDescription = `${keyMoment}\n\n#shorts #웹툰 #${genre}\n\n풀버전은 채널에서 확인하세요!`;

  const shortsTags = [
    'shorts',
    'short',
    '쇼츠',
    '웹툰쇼츠',
    'webtoonshorts',
    genre,
    '웹툰영상화',
  ];

  return {
    recommendedTitle,
    recommendedDescription,
    recommendedTags: shortsTags,
    hookSuggestions: hooks,
  };
}
