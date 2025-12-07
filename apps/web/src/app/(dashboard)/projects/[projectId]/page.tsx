'use client';

import { useState, use } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ArrowLeft,
  Play,
  Pause,
  Settings,
  Download,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  Edit2,
  Users,
  MessageCircle,
  Wand2,
  Music,
  Image as ImageIcon,
  Video,
  Loader2,
  ChevronRight,
  Youtube,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';

interface Panel {
  id: string;
  order: number;
  imageUrl: string;
  expandedUrl?: string;
  duration: number;
  analysisData?: Record<string, unknown>;
  dialogues: Dialogue[];
}

interface Dialogue {
  id: string;
  order: number;
  text: string;
  emotion: string;
  audioUrl?: string;
  audioDuration?: number;
  character?: {
    id: string;
    name: string;
    color: string;
  };
}

interface Character {
  id: string;
  name: string;
  color: string;
  gender: string;
  voiceId?: string;
  voiceProvider: string;
}

interface Project {
  id: string;
  title: string;
  description?: string;
  status: string;
  genre: string;
  language: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: number;
  settings: Record<string, unknown>;
  panels: Panel[];
  characters: Character[];
  _count: {
    panels: number;
    characters: number;
  };
}

export default function ProjectEditorPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const resolvedParams = use(params);
  const queryClient = useQueryClient();
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'panels' | 'characters' | 'audio' | 'settings'>('panels');
  const [isPlaying, setIsPlaying] = useState(false);

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ['project', resolvedParams.projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${resolvedParams.projectId}`);
      if (!res.ok) throw new Error('Failed to fetch project');
      return res.json();
    },
  });

  const analyzePanelMutation = useMutation({
    mutationFn: async (panelId: string) => {
      const res = await fetch(
        `/api/projects/${resolvedParams.projectId}/panels/${panelId}/analyze`,
        { method: 'POST' }
      );
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Analysis failed');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', resolvedParams.projectId] });
      toast.success('패널 분석이 완료되었습니다.');
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : '분석에 실패했습니다.');
    },
  });

  const generateVideoMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${resolvedParams.projectId}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quality: 'standard',
          resolution: '1080p',
          includeSubtitles: true,
          includeBGM: true,
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Generation failed');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', resolvedParams.projectId] });
      toast.success('영상 생성이 시작되었습니다.');
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : '영상 생성에 실패했습니다.');
    },
  });

  const selectedPanel = project?.panels.find((p) => p.id === selectedPanelId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)]">
        <p className="text-lg text-muted-foreground mb-4">프로젝트를 찾을 수 없습니다.</p>
        <Link href="/projects" className="text-primary hover:underline">
          프로젝트 목록으로
        </Link>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <Link
            href="/projects"
            className="p-2 rounded-lg hover:bg-muted transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-bold">{project.title}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{project._count.panels} 패널</span>
              <span>•</span>
              <span>{project._count.characters} 캐릭터</span>
              {project.duration && (
                <>
                  <span>•</span>
                  <span>{formatDuration(project.duration)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {project.status === 'PROCESSING' && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-500/10 text-yellow-500 rounded-lg text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              처리 중...
            </div>
          )}
          <button
            onClick={() => generateVideoMutation.mutate()}
            disabled={generateVideoMutation.isPending || project.panels.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {generateVideoMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                생성 중...
              </>
            ) : (
              <>
                <Video className="w-4 h-4" />
                영상 생성
              </>
            )}
          </button>
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <Share2 className="w-5 h-5" />
          </button>
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Panel List */}
        <aside className="w-64 border-r border-border bg-card overflow-y-auto">
          <div className="p-3 border-b border-border">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium">패널</span>
              <button className="p-1 rounded hover:bg-muted transition-colors">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-1">
              {(['panels', 'characters', 'audio', 'settings'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                    activeTab === tab
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  }`}
                >
                  {tab === 'panels' && '패널'}
                  {tab === 'characters' && '캐릭터'}
                  {tab === 'audio' && '오디오'}
                  {tab === 'settings' && '설정'}
                </button>
              ))}
            </div>
          </div>

          {activeTab === 'panels' && (
            <div className="p-2 space-y-2">
              {project.panels.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>아직 패널이 없습니다</p>
                  <Link
                    href={`/projects/${project.id}/upload`}
                    className="text-primary hover:underline text-xs mt-2 block"
                  >
                    이미지 업로드
                  </Link>
                </div>
              ) : (
                project.panels.map((panel, index) => (
                  <button
                    key={panel.id}
                    onClick={() => setSelectedPanelId(panel.id)}
                    className={`w-full p-2 rounded-lg border transition-colors ${
                      selectedPanelId === panel.id
                        ? 'border-primary bg-primary/5'
                        : 'border-transparent hover:bg-muted'
                    }`}
                  >
                    <div className="flex gap-2">
                      <div className="w-16 h-20 rounded bg-muted overflow-hidden flex-shrink-0">
                        <img
                          src={panel.imageUrl}
                          alt={`Panel ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 text-left min-w-0">
                        <div className="text-xs font-medium">패널 {index + 1}</div>
                        <div className="text-xs text-muted-foreground">
                          {panel.duration}초
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {panel.dialogues.length}개 대사
                        </div>
                        {!panel.analysisData && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 bg-yellow-500/10 text-yellow-500 rounded text-[10px]">
                            분석 필요
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {activeTab === 'characters' && (
            <div className="p-2 space-y-2">
              {project.characters.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>캐릭터가 없습니다</p>
                  <p className="text-xs mt-1">패널을 분석하면 자동 생성됩니다</p>
                </div>
              ) : (
                project.characters.map((char) => (
                  <div
                    key={char.id}
                    className="p-3 rounded-lg border border-border"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
                        style={{ backgroundColor: char.color }}
                      >
                        {char.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{char.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {char.voiceProvider === 'edge' ? 'Edge TTS' : 'ElevenLabs'}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="p-2">
              <div className="p-3 rounded-lg border border-border mb-2">
                <div className="flex items-center gap-2 text-sm font-medium mb-2">
                  <Music className="w-4 h-4" />
                  BGM
                </div>
                <p className="text-xs text-muted-foreground">
                  장르에 맞는 BGM이 자동 선택됩니다
                </p>
              </div>
              <div className="p-3 rounded-lg border border-border">
                <div className="flex items-center gap-2 text-sm font-medium mb-2">
                  <Volume2 className="w-4 h-4" />
                  효과음
                </div>
                <p className="text-xs text-muted-foreground">
                  장면에 맞는 효과음이 자동 삽입됩니다
                </p>
              </div>
            </div>
          )}
        </aside>

        {/* Main Editor Area */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Preview Area */}
          <div className="flex-1 p-4 overflow-auto">
            {selectedPanel ? (
              <div className="max-w-4xl mx-auto">
                {/* Panel Preview */}
                <div className="aspect-video bg-black rounded-xl overflow-hidden relative mb-4">
                  <img
                    src={selectedPanel.expandedUrl || selectedPanel.imageUrl}
                    alt="Panel preview"
                    className="w-full h-full object-contain"
                  />
                  {/* Overlay controls */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 hover:opacity-100 transition-opacity">
                    <div className="absolute bottom-4 left-4 right-4">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => setIsPlaying(!isPlaying)}
                          className="p-3 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                        >
                          {isPlaying ? (
                            <Pause className="w-6 h-6 text-white" />
                          ) : (
                            <Play className="w-6 h-6 text-white" />
                          )}
                        </button>
                        <div className="flex-1 h-1 bg-white/20 rounded-full">
                          <div className="w-1/3 h-full bg-white rounded-full" />
                        </div>
                        <span className="text-white text-sm">
                          0:00 / {selectedPanel.duration}s
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Panel Actions */}
                <div className="flex items-center gap-2 mb-4">
                  <button
                    onClick={() => analyzePanelMutation.mutate(selectedPanel.id)}
                    disabled={analyzePanelMutation.isPending}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-500/10 text-purple-500 rounded-lg text-sm font-medium hover:bg-purple-500/20 transition-colors disabled:opacity-50"
                  >
                    {analyzePanelMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    AI 분석
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg text-sm font-medium hover:bg-muted/80 transition-colors">
                    <Wand2 className="w-4 h-4" />
                    16:9 확장
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg text-sm font-medium hover:bg-muted/80 transition-colors">
                    <MessageCircle className="w-4 h-4" />
                    립싱크
                  </button>
                </div>

                {/* Dialogues */}
                <div className="bg-card border border-border rounded-xl p-4">
                  <h3 className="font-medium mb-3">대사 ({selectedPanel.dialogues.length})</h3>
                  {selectedPanel.dialogues.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      AI 분석을 실행하면 대사가 자동으로 추출됩니다
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedPanel.dialogues.map((dialogue, index) => (
                        <div
                          key={dialogue.id}
                          className="p-3 rounded-lg bg-muted/50 border border-border"
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium flex-shrink-0"
                              style={{
                                backgroundColor: dialogue.character?.color || '#6366f1',
                              }}
                            >
                              {dialogue.character?.name?.charAt(0) || index + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-medium">
                                  {dialogue.character?.name || `화자 ${index + 1}`}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-xs emotion-${dialogue.emotion.toLowerCase()}`}>
                                  {getEmotionLabel(dialogue.emotion)}
                                </span>
                              </div>
                              <p className="text-sm">{dialogue.text}</p>
                              {dialogue.audioUrl ? (
                                <div className="flex items-center gap-2 mt-2">
                                  <button className="p-1.5 rounded bg-primary/10 text-primary">
                                    <Play className="w-3 h-3" />
                                  </button>
                                  <div className="flex-1 h-1 bg-muted rounded-full">
                                    <div className="w-full h-full bg-primary/50 rounded-full" />
                                  </div>
                                  <span className="text-xs text-muted-foreground">
                                    {dialogue.audioDuration?.toFixed(1)}s
                                  </span>
                                </div>
                              ) : (
                                <button className="mt-2 text-xs text-primary hover:underline">
                                  음성 생성
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : project.videoUrl ? (
              <div className="max-w-4xl mx-auto">
                <div className="aspect-video bg-black rounded-xl overflow-hidden relative">
                  <video
                    src={project.videoUrl}
                    controls
                    className="w-full h-full"
                  />
                </div>
                <div className="flex items-center justify-center gap-4 mt-4">
                  <button className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg text-sm font-medium hover:bg-muted/80 transition-colors">
                    <Download className="w-4 h-4" />
                    다운로드
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-500 rounded-lg text-sm font-medium hover:bg-red-500/20 transition-colors">
                    <Youtube className="w-4 h-4" />
                    YouTube 업로드
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <ImageIcon className="w-16 h-16 mb-4 opacity-50" />
                <p className="text-lg font-medium mb-2">패널을 선택하세요</p>
                <p className="text-sm">왼쪽에서 편집할 패널을 선택하거나</p>
                <p className="text-sm">새 이미지를 업로드하세요</p>
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="h-24 border-t border-border bg-card px-4 py-2">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">타임라인</span>
            </div>
            <div className="flex gap-1 overflow-x-auto pb-2">
              {project.panels.map((panel, index) => (
                <button
                  key={panel.id}
                  onClick={() => setSelectedPanelId(panel.id)}
                  className={`flex-shrink-0 w-20 h-12 rounded overflow-hidden border-2 transition-colors ${
                    selectedPanelId === panel.id
                      ? 'border-primary'
                      : 'border-transparent hover:border-primary/50'
                  }`}
                >
                  <img
                    src={panel.imageUrl}
                    alt={`Panel ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
              {project.panels.length === 0 && (
                <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
                  패널을 추가하면 여기에 타임라인이 표시됩니다
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getEmotionLabel(emotion: string): string {
  const labels: Record<string, string> = {
    NEUTRAL: '보통',
    HAPPY: '기쁨',
    SAD: '슬픔',
    ANGRY: '분노',
    SURPRISED: '놀람',
    FEAR: '공포',
    ROMANTIC: '로맨틱',
    TENSE: '긴장',
    EXCITED: '흥분',
    CONFUSED: '혼란',
  };
  return labels[emotion] || emotion;
}
