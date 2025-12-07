'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  FolderOpen,
  Play,
  Clock,
  TrendingUp,
  Plus,
  ArrowRight,
  Video,
  Eye,
  Loader2,
} from 'lucide-react';

interface Project {
  id: string;
  title: string;
  status: string;
  genre: string;
  createdAt: string;
  updatedAt: string;
  thumbnailUrl?: string;
  panels: { imageUrl: string }[];
  _count: {
    panels: number;
    characters: number;
  };
}

export default function DashboardPage() {
  const { data: session } = useSession();

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['projects', 'recent'],
    queryFn: async () => {
      const res = await fetch('/api/projects?limit=6');
      if (!res.ok) throw new Error('Failed to fetch projects');
      return res.json();
    },
  });

  const projects: Project[] = projectsData?.projects || [];

  const stats = {
    totalProjects: projectsData?.pagination?.total || 0,
    processing: projects.filter((p) => p.status === 'PROCESSING').length,
    published: projects.filter((p) => p.status === 'PUBLISHED').length,
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Welcome Section */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-2">
          안녕하세요, {session?.user?.name || '사용자'}님!
        </h1>
        <p className="text-muted-foreground">
          웹툰을 시네마틱 영상으로 변환해보세요.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard
          icon={FolderOpen}
          label="전체 프로젝트"
          value={stats.totalProjects}
          color="purple"
        />
        <StatCard
          icon={Clock}
          label="처리 중"
          value={stats.processing}
          color="yellow"
        />
        <StatCard
          icon={TrendingUp}
          label="게시됨"
          value={stats.published}
          color="green"
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <Link
          href="/projects/new"
          className="p-6 rounded-2xl bg-gradient-to-br from-purple-600 to-pink-600 text-white hover:opacity-90 transition-opacity"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
              <Plus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">새 프로젝트 시작</h3>
              <p className="text-white/80 text-sm">
                웹툰 이미지를 업로드하고 영상을 만들어보세요
              </p>
            </div>
            <ArrowRight className="w-5 h-5 ml-auto" />
          </div>
        </Link>

        <Link
          href="/projects"
          className="p-6 rounded-2xl bg-card border border-border hover:border-primary/50 transition-colors"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <FolderOpen className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">프로젝트 관리</h3>
              <p className="text-muted-foreground text-sm">
                기존 프로젝트를 확인하고 편집하세요
              </p>
            </div>
            <ArrowRight className="w-5 h-5 ml-auto text-muted-foreground" />
          </div>
        </Link>
      </div>

      {/* Recent Projects */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">최근 프로젝트</h2>
          <Link
            href="/projects"
            className="text-sm text-primary hover:underline"
          >
            모두 보기
          </Link>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-2xl">
            <Video className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">아직 프로젝트가 없습니다</h3>
            <p className="text-muted-foreground mb-4">
              첫 번째 프로젝트를 만들어보세요
            </p>
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              새 프로젝트
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </div>

      {/* Tips Section */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <h2 className="text-lg font-semibold mb-4">시작하기 팁</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <TipCard
            number={1}
            title="이미지 업로드"
            description="웹툰 패널 이미지들을 드래그 앤 드롭으로 업로드하세요."
          />
          <TipCard
            number={2}
            title="AI 분석"
            description="AI가 자동으로 대사, 캐릭터, 감정을 분석합니다."
          />
          <TipCard
            number={3}
            title="영상 생성"
            description="음성, BGM, 효과가 적용된 영상이 자동 생성됩니다."
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: 'purple' | 'yellow' | 'green';
}) {
  const colorClasses = {
    purple: 'bg-purple-500/10 text-purple-500',
    yellow: 'bg-yellow-500/10 text-yellow-500',
    green: 'bg-green-500/10 text-green-500',
  };

  return (
    <div className="p-6 rounded-2xl bg-card border border-border">
      <div className="flex items-center gap-4">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const thumbnail = project.thumbnailUrl || project.panels?.[0]?.imageUrl;

  const statusColors: Record<string, string> = {
    DRAFT: 'bg-gray-500',
    PROCESSING: 'bg-yellow-500',
    READY: 'bg-green-500',
    PUBLISHED: 'bg-blue-500',
    ARCHIVED: 'bg-gray-400',
  };

  const statusLabels: Record<string, string> = {
    DRAFT: '초안',
    PROCESSING: '처리 중',
    READY: '완료',
    PUBLISHED: '게시됨',
    ARCHIVED: '보관됨',
  };

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group block rounded-2xl bg-card border border-border overflow-hidden hover:border-primary/50 transition-colors"
    >
      <div className="aspect-video bg-muted relative">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={project.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Video className="w-12 h-12 text-muted-foreground" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
            <Play className="w-6 h-6 text-white" />
          </div>
        </div>
        <div className="absolute top-2 right-2">
          <span className={`px-2 py-1 rounded-full text-xs text-white ${statusColors[project.status]}`}>
            {statusLabels[project.status]}
          </span>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-medium truncate">{project.title}</h3>
        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
          <span>{project._count.panels} 패널</span>
          <span>{project._count.characters} 캐릭터</span>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {new Date(project.updatedAt).toLocaleDateString('ko-KR')}
        </p>
      </div>
    </Link>
  );
}

function TipCard({
  number,
  title,
  description,
}: {
  number: number;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 font-bold">
        {number}
      </div>
      <div>
        <h4 className="font-medium mb-1">{title}</h4>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
