// ============================================================
// WebtoonCinema Pro - Analytics System
// 프로젝트 분석, 성과 추적, 대시보드 데이터
// ============================================================

import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

// ============================================================
// 타입 정의
// ============================================================

export interface ProjectAnalytics {
  projectId: string;
  views: number;
  uniqueViews: number;
  watchTime: number; // 총 시청 시간 (초)
  avgWatchTime: number; // 평균 시청 시간 (초)
  completionRate: number; // 완주율 (%)
  engagementScore: number; // 0-100
  lastUpdated: Date;
}

export interface EngagementPoint {
  time: number; // 초
  type: 'like' | 'comment' | 'share' | 'replay' | 'skip';
  count: number;
}

export interface RetentionData {
  time: number; // 초
  percentage: number; // 해당 시점까지 시청한 비율
}

export interface ViewerDemographics {
  ageGroups: Record<string, number>;
  genders: Record<string, number>;
  countries: Record<string, number>;
  devices: Record<string, number>;
}

export interface DailyStats {
  date: string; // YYYY-MM-DD
  views: number;
  uniqueViews: number;
  watchTime: number;
  newSubscribers: number;
}

export interface TopProject {
  projectId: string;
  title: string;
  views: number;
  watchTime: number;
  engagementScore: number;
}

// ============================================================
// 분석 이벤트 추적
// ============================================================

export interface AnalyticsEvent {
  id: string;
  projectId: string;
  userId?: string;
  sessionId: string;
  eventType: string;
  eventData: Record<string, unknown>;
  timestamp: Date;
  userAgent?: string;
  country?: string;
  device?: string;
}

export type EventType =
  | 'view_start'
  | 'view_end'
  | 'play'
  | 'pause'
  | 'seek'
  | 'complete'
  | 'share'
  | 'like'
  | 'comment'
  | 'download'
  | 'export';

export async function trackEvent(
  redis: Redis,
  event: Omit<AnalyticsEvent, 'id' | 'timestamp'>
): Promise<void> {
  const fullEvent: AnalyticsEvent = {
    ...event,
    id: uuidv4(),
    timestamp: new Date(),
  };

  // 이벤트 저장
  await redis.lpush(
    `analytics:events:${event.projectId}`,
    JSON.stringify(fullEvent)
  );

  // 일별 통계 업데이트
  const today = new Date().toISOString().split('T')[0];
  const dailyKey = `analytics:daily:${event.projectId}:${today}`;

  switch (event.eventType) {
    case 'view_start':
      await redis.hincrby(dailyKey, 'views', 1);
      break;
    case 'complete':
      await redis.hincrby(dailyKey, 'completions', 1);
      break;
    case 'share':
      await redis.hincrby(dailyKey, 'shares', 1);
      break;
    case 'like':
      await redis.hincrby(dailyKey, 'likes', 1);
      break;
  }

  // TTL 설정 (90일)
  await redis.expire(dailyKey, 90 * 24 * 60 * 60);
}

// ============================================================
// 시청 세션 관리
// ============================================================

export interface ViewSession {
  sessionId: string;
  projectId: string;
  userId?: string;
  startTime: Date;
  endTime?: Date;
  watchedSegments: Array<{ start: number; end: number }>;
  totalWatchTime: number;
  completed: boolean;
  device?: string;
  country?: string;
}

export async function startViewSession(
  redis: Redis,
  projectId: string,
  userId?: string,
  metadata?: { device?: string; country?: string }
): Promise<string> {
  const sessionId = uuidv4();

  const session: ViewSession = {
    sessionId,
    projectId,
    userId,
    startTime: new Date(),
    watchedSegments: [],
    totalWatchTime: 0,
    completed: false,
    device: metadata?.device,
    country: metadata?.country,
  };

  await redis.setex(
    `session:${sessionId}`,
    3600, // 1시간 TTL
    JSON.stringify(session)
  );

  await trackEvent(redis, {
    projectId,
    userId,
    sessionId,
    eventType: 'view_start',
    eventData: metadata || {},
  });

  return sessionId;
}

export async function updateViewSession(
  redis: Redis,
  sessionId: string,
  updates: {
    currentTime?: number;
    watchedSegment?: { start: number; end: number };
    completed?: boolean;
  }
): Promise<void> {
  const sessionJson = await redis.get(`session:${sessionId}`);
  if (!sessionJson) return;

  const session: ViewSession = JSON.parse(sessionJson);

  if (updates.watchedSegment) {
    session.watchedSegments.push(updates.watchedSegment);
    session.totalWatchTime += updates.watchedSegment.end - updates.watchedSegment.start;
  }

  if (updates.completed !== undefined) {
    session.completed = updates.completed;
  }

  await redis.setex(
    `session:${sessionId}`,
    3600,
    JSON.stringify(session)
  );
}

export async function endViewSession(
  redis: Redis,
  sessionId: string
): Promise<void> {
  const sessionJson = await redis.get(`session:${sessionId}`);
  if (!sessionJson) return;

  const session: ViewSession = JSON.parse(sessionJson);
  session.endTime = new Date();

  // 세션 데이터를 영구 저장소로 이동
  await redis.lpush(
    `analytics:sessions:${session.projectId}`,
    JSON.stringify(session)
  );

  await trackEvent(redis, {
    projectId: session.projectId,
    userId: session.userId,
    sessionId,
    eventType: 'view_end',
    eventData: {
      totalWatchTime: session.totalWatchTime,
      completed: session.completed,
    },
  });

  // 세션 삭제
  await redis.del(`session:${sessionId}`);
}

// ============================================================
// 집계 함수
// ============================================================

export async function getProjectAnalytics(
  redis: Redis,
  projectId: string
): Promise<ProjectAnalytics> {
  // 최근 30일 데이터 집계
  const analytics: ProjectAnalytics = {
    projectId,
    views: 0,
    uniqueViews: 0,
    watchTime: 0,
    avgWatchTime: 0,
    completionRate: 0,
    engagementScore: 0,
    lastUpdated: new Date(),
  };

  const today = new Date();
  const uniqueViewers = new Set<string>();
  let totalCompletions = 0;

  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    const dailyKey = `analytics:daily:${projectId}:${dateStr}`;

    const dailyData = await redis.hgetall(dailyKey);
    if (dailyData.views) {
      analytics.views += parseInt(dailyData.views);
    }
    if (dailyData.completions) {
      totalCompletions += parseInt(dailyData.completions);
    }
  }

  // 세션 데이터에서 고유 시청자 및 평균 시청 시간 계산
  const sessionsJson = await redis.lrange(`analytics:sessions:${projectId}`, 0, 1000);
  const sessions: ViewSession[] = sessionsJson.map((json) => JSON.parse(json));

  for (const session of sessions) {
    if (session.userId) {
      uniqueViewers.add(session.userId);
    }
    analytics.watchTime += session.totalWatchTime;
  }

  analytics.uniqueViews = uniqueViewers.size;
  analytics.avgWatchTime = sessions.length > 0
    ? analytics.watchTime / sessions.length
    : 0;
  analytics.completionRate = analytics.views > 0
    ? (totalCompletions / analytics.views) * 100
    : 0;

  // 참여도 점수 계산 (0-100)
  analytics.engagementScore = calculateEngagementScore(analytics);

  return analytics;
}

function calculateEngagementScore(analytics: ProjectAnalytics): number {
  // 가중치 기반 점수 계산
  const weights = {
    completionRate: 0.4,
    avgWatchTime: 0.3,
    uniqueRatio: 0.3,
  };

  const completionScore = Math.min(analytics.completionRate, 100);
  const watchTimeScore = Math.min(analytics.avgWatchTime / 60, 100); // 1분당 1점, 최대 100점
  const uniqueRatio = analytics.views > 0
    ? (analytics.uniqueViews / analytics.views) * 100
    : 0;

  return Math.round(
    completionScore * weights.completionRate +
    watchTimeScore * weights.avgWatchTime +
    uniqueRatio * weights.uniqueRatio
  );
}

// ============================================================
// 시청 유지율 분석
// ============================================================

export async function getRetentionData(
  redis: Redis,
  projectId: string,
  videoDuration: number,
  segments: number = 100
): Promise<RetentionData[]> {
  const sessionsJson = await redis.lrange(`analytics:sessions:${projectId}`, 0, -1);
  const sessions: ViewSession[] = sessionsJson.map((json) => JSON.parse(json));

  const segmentDuration = videoDuration / segments;
  const retentionCounts: number[] = new Array(segments).fill(0);
  const totalSessions = sessions.length;

  for (const session of sessions) {
    // 각 세그먼트별로 시청 여부 확인
    for (let i = 0; i < segments; i++) {
      const segmentStart = i * segmentDuration;
      const segmentEnd = (i + 1) * segmentDuration;

      // 해당 세그먼트가 시청되었는지 확인
      const watched = session.watchedSegments.some(
        (ws) => ws.start <= segmentStart && ws.end >= segmentEnd
      );

      if (watched) {
        retentionCounts[i]++;
      }
    }
  }

  return retentionCounts.map((count, i) => ({
    time: i * segmentDuration,
    percentage: totalSessions > 0 ? (count / totalSessions) * 100 : 0,
  }));
}

// ============================================================
// 일별 통계
// ============================================================

export async function getDailyStats(
  redis: Redis,
  projectId: string,
  days: number = 30
): Promise<DailyStats[]> {
  const stats: DailyStats[] = [];
  const today = new Date();

  for (let i = 0; i < days; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    const dailyKey = `analytics:daily:${projectId}:${dateStr}`;

    const dailyData = await redis.hgetall(dailyKey);

    stats.push({
      date: dateStr,
      views: parseInt(dailyData.views || '0'),
      uniqueViews: parseInt(dailyData.uniqueViews || '0'),
      watchTime: parseInt(dailyData.watchTime || '0'),
      newSubscribers: parseInt(dailyData.newSubscribers || '0'),
    });
  }

  return stats.reverse(); // 오래된 날짜부터
}

// ============================================================
// 상위 프로젝트
// ============================================================

export async function getTopProjects(
  redis: Redis,
  userId: string,
  metric: 'views' | 'watchTime' | 'engagement',
  limit: number = 10
): Promise<TopProject[]> {
  // 사용자의 모든 프로젝트 가져오기
  const projectIds = await redis.smembers(`user:${userId}:projects`);

  const projectsWithStats: Array<TopProject & { sortValue: number }> = [];

  for (const projectId of projectIds) {
    const analytics = await getProjectAnalytics(redis, projectId);
    const title = await redis.hget(`project:${projectId}`, 'title') || 'Untitled';

    let sortValue: number;
    switch (metric) {
      case 'views':
        sortValue = analytics.views;
        break;
      case 'watchTime':
        sortValue = analytics.watchTime;
        break;
      case 'engagement':
        sortValue = analytics.engagementScore;
        break;
      default:
        sortValue = analytics.views;
    }

    projectsWithStats.push({
      projectId,
      title,
      views: analytics.views,
      watchTime: analytics.watchTime,
      engagementScore: analytics.engagementScore,
      sortValue,
    });
  }

  return projectsWithStats
    .sort((a, b) => b.sortValue - a.sortValue)
    .slice(0, limit)
    .map(({ sortValue, ...rest }) => rest);
}

// ============================================================
// 성장 지표
// ============================================================

export interface GrowthMetrics {
  currentPeriod: {
    views: number;
    watchTime: number;
    engagement: number;
  };
  previousPeriod: {
    views: number;
    watchTime: number;
    engagement: number;
  };
  growth: {
    views: number; // 퍼센트
    watchTime: number;
    engagement: number;
  };
}

export async function getGrowthMetrics(
  redis: Redis,
  projectId: string,
  periodDays: number = 7
): Promise<GrowthMetrics> {
  const currentStats = await getDailyStats(redis, projectId, periodDays);
  const previousStats = await getDailyStats(redis, projectId, periodDays * 2);

  const currentViews = currentStats.reduce((sum, s) => sum + s.views, 0);
  const currentWatchTime = currentStats.reduce((sum, s) => sum + s.watchTime, 0);

  const previousViews = previousStats
    .slice(0, periodDays)
    .reduce((sum, s) => sum + s.views, 0);
  const previousWatchTime = previousStats
    .slice(0, periodDays)
    .reduce((sum, s) => sum + s.watchTime, 0);

  const analytics = await getProjectAnalytics(redis, projectId);

  return {
    currentPeriod: {
      views: currentViews,
      watchTime: currentWatchTime,
      engagement: analytics.engagementScore,
    },
    previousPeriod: {
      views: previousViews,
      watchTime: previousWatchTime,
      engagement: analytics.engagementScore * 0.9, // 추정치
    },
    growth: {
      views: previousViews > 0 ? ((currentViews - previousViews) / previousViews) * 100 : 0,
      watchTime: previousWatchTime > 0 ? ((currentWatchTime - previousWatchTime) / previousWatchTime) * 100 : 0,
      engagement: 5, // 추정치
    },
  };
}

// ============================================================
// 내보내기 유틸리티
// ============================================================

export async function exportAnalyticsToCSV(
  redis: Redis,
  projectId: string,
  days: number = 30
): Promise<string> {
  const stats = await getDailyStats(redis, projectId, days);

  const headers = ['Date', 'Views', 'Unique Views', 'Watch Time (sec)', 'New Subscribers'];
  const rows = stats.map((s) =>
    [s.date, s.views, s.uniqueViews, s.watchTime, s.newSubscribers].join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
