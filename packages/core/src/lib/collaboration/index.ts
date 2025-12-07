// ============================================================
// WebtoonCinema Pro - Real-time Collaboration System
// Socket.IO 기반 실시간 동시 편집
// ============================================================

import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';
import {
  MemberRole,
  Comment,
  ProjectVersion,
  ChangeRecord,
  CursorPosition,
  CollaboratorInfo,
} from '../../types';

// ============================================================
// 타입 정의
// ============================================================

export interface ProjectRoom {
  projectId: string;
  collaborators: Map<string, CollaboratorInfo>;
  lockedElements: Map<string, string>; // elementId -> userId
}

export interface CollaborationEvent {
  type: string;
  userId: string;
  timestamp: number;
  data: unknown;
}

export interface ElementLock {
  elementId: string;
  userId: string;
  lockedAt: Date;
  expiresAt: Date;
}

// ============================================================
// 색상 팔레트 (협업자 구분용)
// ============================================================

const COLLABORATOR_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
  '#BB8FCE', '#85C1E9', '#F8B500', '#58D68D',
  '#EC7063', '#5DADE2', '#F4D03F', '#52BE80',
];

// ============================================================
// CollaborationServer 클래스
// ============================================================

export class CollaborationServer {
  private io: SocketIOServer;
  private redis: Redis | null = null;
  private rooms: Map<string, ProjectRoom> = new Map();
  private userSockets: Map<string, Socket> = new Map();

  constructor(httpServer: HTTPServer, redisUrl?: string) {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: process.env.NEXT_PUBLIC_APP_URL || '*',
        methods: ['GET', 'POST'],
      },
      pingInterval: 25000,
      pingTimeout: 60000,
    });

    if (redisUrl) {
      this.redis = new Redis(redisUrl);
      this.setupRedisAdapter();
    }

    this.setupSocketHandlers();
  }

  private setupRedisAdapter(): void {
    // Redis 어댑터 설정 (다중 서버 지원)
    // 실제 구현에서는 @socket.io/redis-adapter 사용
  }

  private setupSocketHandlers(): void {
    this.io.on('connection', (socket: Socket) => {
      console.log('Client connected:', socket.id);

      // 프로젝트 참여
      socket.on('join-project', async (data: {
        projectId: string;
        userId: string;
        userName: string;
        userAvatar?: string;
      }) => {
        await this.handleJoinProject(socket, data);
      });

      // 프로젝트 떠나기
      socket.on('leave-project', (data: { projectId: string; userId: string }) => {
        this.handleLeaveProject(socket, data);
      });

      // 커서 이동
      socket.on('cursor-move', (data: {
        projectId: string;
        userId: string;
        position: CursorPosition;
      }) => {
        this.handleCursorMove(socket, data);
      });

      // 요소 편집 시작 (잠금)
      socket.on('start-editing', (data: {
        projectId: string;
        userId: string;
        elementId: string;
        elementType: string;
      }) => {
        this.handleStartEditing(socket, data);
      });

      // 요소 편집 완료 (잠금 해제)
      socket.on('stop-editing', (data: {
        projectId: string;
        userId: string;
        elementId: string;
      }) => {
        this.handleStopEditing(socket, data);
      });

      // 변경 사항 적용
      socket.on('apply-change', (data: {
        projectId: string;
        userId: string;
        change: ChangeRecord;
      }) => {
        this.handleApplyChange(socket, data);
      });

      // 댓글 추가
      socket.on('add-comment', async (data: {
        projectId: string;
        userId: string;
        comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt' | 'replies'>;
      }) => {
        await this.handleAddComment(socket, data);
      });

      // 댓글 해결
      socket.on('resolve-comment', (data: {
        projectId: string;
        commentId: string;
        userId: string;
      }) => {
        this.handleResolveComment(socket, data);
      });

      // 채팅 메시지
      socket.on('chat-message', (data: {
        projectId: string;
        userId: string;
        message: string;
      }) => {
        this.handleChatMessage(socket, data);
      });

      // 연결 해제
      socket.on('disconnect', () => {
        this.handleDisconnect(socket);
      });
    });
  }

  // ============================================================
  // 이벤트 핸들러
  // ============================================================

  private async handleJoinProject(
    socket: Socket,
    data: { projectId: string; userId: string; userName: string; userAvatar?: string }
  ): Promise<void> {
    const { projectId, userId, userName, userAvatar } = data;

    // 소켓을 프로젝트 룸에 조인
    socket.join(projectId);

    // 룸 생성 또는 가져오기
    if (!this.rooms.has(projectId)) {
      this.rooms.set(projectId, {
        projectId,
        collaborators: new Map(),
        lockedElements: new Map(),
      });
    }

    const room = this.rooms.get(projectId)!;

    // 협업자 색상 할당
    const colorIndex = room.collaborators.size % COLLABORATOR_COLORS.length;
    const color = COLLABORATOR_COLORS[colorIndex];

    // 협업자 정보 저장
    const collaborator: CollaboratorInfo = {
      id: userId,
      name: userName,
      avatar: userAvatar || '',
      color,
      isOnline: true,
    };

    room.collaborators.set(userId, collaborator);
    this.userSockets.set(userId, socket);

    // 소켓에 사용자 정보 저장
    socket.data.userId = userId;
    socket.data.projectId = projectId;

    // 다른 협업자들에게 알림
    socket.to(projectId).emit('user-joined', {
      collaborator,
      timestamp: Date.now(),
    });

    // 현재 협업자 목록 전송
    socket.emit('collaborators-list', {
      collaborators: Array.from(room.collaborators.values()),
      lockedElements: Object.fromEntries(room.lockedElements),
    });

    // Redis에 상태 저장 (있는 경우)
    if (this.redis) {
      await this.redis.hset(
        `project:${projectId}:collaborators`,
        userId,
        JSON.stringify(collaborator)
      );
    }

    console.log(`User ${userName} joined project ${projectId}`);
  }

  private handleLeaveProject(
    socket: Socket,
    data: { projectId: string; userId: string }
  ): void {
    const { projectId, userId } = data;

    this.removeUserFromProject(projectId, userId);

    socket.leave(projectId);
    socket.to(projectId).emit('user-left', { userId, timestamp: Date.now() });
  }

  private handleCursorMove(
    socket: Socket,
    data: { projectId: string; userId: string; position: CursorPosition }
  ): void {
    const { projectId, userId, position } = data;

    const room = this.rooms.get(projectId);
    if (!room) return;

    const collaborator = room.collaborators.get(userId);
    if (collaborator) {
      collaborator.cursor = position;

      // 다른 협업자들에게 커서 위치 브로드캐스트
      socket.to(projectId).emit('cursor-update', {
        userId,
        position,
        color: collaborator.color,
      });
    }
  }

  private handleStartEditing(
    socket: Socket,
    data: { projectId: string; userId: string; elementId: string; elementType: string }
  ): void {
    const { projectId, userId, elementId, elementType } = data;

    const room = this.rooms.get(projectId);
    if (!room) return;

    // 이미 다른 사용자가 편집 중인지 확인
    const currentEditor = room.lockedElements.get(elementId);
    if (currentEditor && currentEditor !== userId) {
      socket.emit('edit-denied', {
        elementId,
        currentEditor,
        reason: 'Element is being edited by another user',
      });
      return;
    }

    // 요소 잠금
    room.lockedElements.set(elementId, userId);

    // 모든 협업자에게 알림
    this.io.to(projectId).emit('element-locked', {
      elementId,
      elementType,
      userId,
      userName: room.collaborators.get(userId)?.name,
      timestamp: Date.now(),
    });
  }

  private handleStopEditing(
    socket: Socket,
    data: { projectId: string; userId: string; elementId: string }
  ): void {
    const { projectId, userId, elementId } = data;

    const room = this.rooms.get(projectId);
    if (!room) return;

    // 잠금이 해당 사용자의 것인지 확인
    if (room.lockedElements.get(elementId) === userId) {
      room.lockedElements.delete(elementId);

      this.io.to(projectId).emit('element-unlocked', {
        elementId,
        userId,
        timestamp: Date.now(),
      });
    }
  }

  private handleApplyChange(
    socket: Socket,
    data: { projectId: string; userId: string; change: ChangeRecord }
  ): void {
    const { projectId, userId, change } = data;

    // 다른 협업자들에게 변경 사항 브로드캐스트
    socket.to(projectId).emit('change-applied', {
      userId,
      change,
      timestamp: Date.now(),
    });

    // Redis에 변경 기록 저장 (버전 관리용)
    if (this.redis) {
      this.redis.lpush(
        `project:${projectId}:changes`,
        JSON.stringify({ ...change, appliedAt: new Date() })
      );
    }
  }

  private async handleAddComment(
    socket: Socket,
    data: {
      projectId: string;
      userId: string;
      comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt' | 'replies'>;
    }
  ): Promise<void> {
    const { projectId, userId, comment } = data;

    const newComment: Comment = {
      ...comment,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
      replies: [],
    };

    // 모든 협업자에게 댓글 알림
    this.io.to(projectId).emit('comment-added', {
      comment: newComment,
      timestamp: Date.now(),
    });

    // 멘션된 사용자에게 알림
    if (comment.mentions && comment.mentions.length > 0) {
      for (const mentionedUserId of comment.mentions) {
        const mentionedSocket = this.userSockets.get(mentionedUserId);
        if (mentionedSocket) {
          mentionedSocket.emit('mentioned', {
            commentId: newComment.id,
            byUserId: userId,
            projectId,
            text: comment.text,
          });
        }
      }
    }

    // Redis에 댓글 저장
    if (this.redis) {
      await this.redis.lpush(
        `project:${projectId}:comments`,
        JSON.stringify(newComment)
      );
    }
  }

  private handleResolveComment(
    socket: Socket,
    data: { projectId: string; commentId: string; userId: string }
  ): void {
    const { projectId, commentId, userId } = data;

    this.io.to(projectId).emit('comment-resolved', {
      commentId,
      resolvedBy: userId,
      timestamp: Date.now(),
    });
  }

  private handleChatMessage(
    socket: Socket,
    data: { projectId: string; userId: string; message: string }
  ): void {
    const { projectId, userId, message } = data;

    const room = this.rooms.get(projectId);
    const userName = room?.collaborators.get(userId)?.name || 'Unknown';

    this.io.to(projectId).emit('chat-message', {
      id: uuidv4(),
      userId,
      userName,
      message,
      timestamp: Date.now(),
    });
  }

  private handleDisconnect(socket: Socket): void {
    const userId = socket.data.userId;
    const projectId = socket.data.projectId;

    if (userId && projectId) {
      this.removeUserFromProject(projectId, userId);

      socket.to(projectId).emit('user-left', {
        userId,
        timestamp: Date.now(),
        reason: 'disconnected',
      });
    }

    console.log('Client disconnected:', socket.id);
  }

  private removeUserFromProject(projectId: string, userId: string): void {
    const room = this.rooms.get(projectId);
    if (!room) return;

    // 협업자 제거
    room.collaborators.delete(userId);

    // 해당 사용자의 잠금 모두 해제
    for (const [elementId, lockUserId] of room.lockedElements) {
      if (lockUserId === userId) {
        room.lockedElements.delete(elementId);
        this.io.to(projectId).emit('element-unlocked', {
          elementId,
          userId,
          reason: 'user_left',
        });
      }
    }

    // 소켓 맵에서 제거
    this.userSockets.delete(userId);

    // 룸이 비었으면 정리
    if (room.collaborators.size === 0) {
      this.rooms.delete(projectId);
    }

    // Redis 정리
    if (this.redis) {
      this.redis.hdel(`project:${projectId}:collaborators`, userId);
    }
  }

  // ============================================================
  // 공개 메서드
  // ============================================================

  getProjectCollaborators(projectId: string): CollaboratorInfo[] {
    const room = this.rooms.get(projectId);
    return room ? Array.from(room.collaborators.values()) : [];
  }

  isElementLocked(projectId: string, elementId: string): string | null {
    const room = this.rooms.get(projectId);
    return room?.lockedElements.get(elementId) || null;
  }

  broadcastToProject(projectId: string, event: string, data: unknown): void {
    this.io.to(projectId).emit(event, data);
  }

  notifyUser(userId: string, event: string, data: unknown): void {
    const socket = this.userSockets.get(userId);
    if (socket) {
      socket.emit(event, data);
    }
  }

  close(): void {
    this.io.close();
    if (this.redis) {
      this.redis.disconnect();
    }
  }
}

// ============================================================
// 버전 관리
// ============================================================

export interface VersionManager {
  createVersion(projectId: string, userId: string, description?: string): Promise<ProjectVersion>;
  getVersions(projectId: string, limit?: number): Promise<ProjectVersion[]>;
  restoreVersion(projectId: string, versionId: string): Promise<void>;
  compareVersions(projectId: string, version1Id: string, version2Id: string): Promise<ChangeRecord[]>;
}

export class RedisVersionManager implements VersionManager {
  private redis: Redis;

  constructor(redisUrl: string) {
    this.redis = new Redis(redisUrl);
  }

  async createVersion(
    projectId: string,
    userId: string,
    description?: string
  ): Promise<ProjectVersion> {
    // 현재 버전 번호 가져오기
    const versionCount = await this.redis.llen(`project:${projectId}:versions`);
    const newVersionNumber = versionCount + 1;

    // 최근 변경 사항 가져오기
    const changesJson = await this.redis.lrange(`project:${projectId}:changes`, 0, -1);
    const changes: ChangeRecord[] = changesJson.map((json) => JSON.parse(json));

    const version: ProjectVersion = {
      id: uuidv4(),
      projectId,
      version: newVersionNumber,
      createdBy: userId,
      createdAt: new Date(),
      changes,
    };

    // 버전 저장
    await this.redis.lpush(`project:${projectId}:versions`, JSON.stringify(version));

    // 변경 사항 초기화 (새 버전 시작)
    await this.redis.del(`project:${projectId}:changes`);

    return version;
  }

  async getVersions(projectId: string, limit: number = 10): Promise<ProjectVersion[]> {
    const versionsJson = await this.redis.lrange(`project:${projectId}:versions`, 0, limit - 1);
    return versionsJson.map((json) => JSON.parse(json));
  }

  async restoreVersion(projectId: string, versionId: string): Promise<void> {
    // 버전 복원 로직 구현
    // 실제 구현에서는 해당 버전의 스냅샷을 로드하고 적용
  }

  async compareVersions(
    projectId: string,
    version1Id: string,
    version2Id: string
  ): Promise<ChangeRecord[]> {
    // 두 버전 간의 차이점 계산
    // 실제 구현에서는 변경 기록을 분석하여 차이점 반환
    return [];
  }
}

// ============================================================
// 권한 관리
// ============================================================

export interface PermissionCheck {
  canEdit: boolean;
  canComment: boolean;
  canManage: boolean;
  canInvite: boolean;
  canExport: boolean;
}

export function checkPermissions(role: MemberRole): PermissionCheck {
  const permissions: Record<MemberRole, PermissionCheck> = {
    owner: {
      canEdit: true,
      canComment: true,
      canManage: true,
      canInvite: true,
      canExport: true,
    },
    editor: {
      canEdit: true,
      canComment: true,
      canManage: false,
      canInvite: false,
      canExport: true,
    },
    viewer: {
      canEdit: false,
      canComment: true,
      canManage: false,
      canInvite: false,
      canExport: false,
    },
  };

  return permissions[role];
}

// ============================================================
// 알림 시스템
// ============================================================

export interface Notification {
  id: string;
  type: 'mention' | 'comment' | 'invitation' | 'export_complete' | 'share';
  title: string;
  message: string;
  projectId?: string;
  fromUserId?: string;
  read: boolean;
  createdAt: Date;
  data?: Record<string, unknown>;
}

export async function sendNotification(
  redis: Redis,
  userId: string,
  notification: Omit<Notification, 'id' | 'createdAt' | 'read'>
): Promise<void> {
  const fullNotification: Notification = {
    ...notification,
    id: uuidv4(),
    createdAt: new Date(),
    read: false,
  };

  await redis.lpush(
    `user:${userId}:notifications`,
    JSON.stringify(fullNotification)
  );

  // 최대 100개 알림 유지
  await redis.ltrim(`user:${userId}:notifications`, 0, 99);
}

export async function getNotifications(
  redis: Redis,
  userId: string,
  limit: number = 20
): Promise<Notification[]> {
  const notificationsJson = await redis.lrange(
    `user:${userId}:notifications`,
    0,
    limit - 1
  );

  return notificationsJson.map((json) => JSON.parse(json));
}

export async function markNotificationAsRead(
  redis: Redis,
  userId: string,
  notificationId: string
): Promise<void> {
  const notifications = await getNotifications(redis, userId, 100);
  const updated = notifications.map((n) =>
    n.id === notificationId ? { ...n, read: true } : n
  );

  await redis.del(`user:${userId}:notifications`);
  for (const notification of updated.reverse()) {
    await redis.lpush(
      `user:${userId}:notifications`,
      JSON.stringify(notification)
    );
  }
}
