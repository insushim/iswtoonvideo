'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Plus,
  Search,
  Filter,
  Grid,
  List,
  Video,
  Play,
  MoreVertical,
  Trash2,
  Copy,
  Edit,
  Loader2,
} from 'lucide-react';

interface Project {
  id: string;
  title: string;
  description?: string;
  status: string;
  genre: string;
  createdAt: string;
  updatedAt: string;
  thumbnailUrl?: string;
  duration?: number;
  panels: { imageUrl: string }[];
  _count: {
    panels: number;
    characters: number;
  };
}

const GENRES = [
  { value: '', label: '전체 장르' },
  { value: 'ROMANCE', label: '로맨스' },
  { value: 'ACTION', label: '액션' },
  { value: 'HORROR', label: '공포' },
  { value: 'COMEDY', label: '코미디' },
  { value: 'DRAMA', label: '드라마' },
  { value: 'FANTASY', label: '판타지' },
  { value: 'THRILLER', label: '스릴러' },
  { value: 'SLICE_OF_LIFE', label: '일상' },
];

const STATUSES = [
  { value: '', label: '전체 상태' },
  { value: 'DRAFT', label: '초안' },
  { value: 'PROCESSING', label: '처리 중' },
  { value: 'READY', label: '완료' },
  { value: 'PUBLISHED', label: '게시됨' },
  { value: 'ARCHIVED', label: '보관됨' },
];

export default function ProjectsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['projects', { page, status: statusFilter, search }],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '12',
      });
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/projects?${params}`);
      if (!res.ok) throw new Error('Failed to fetch projects');
      return res.json();
    },
  });

  const projects: Project[] = data?.projects || [];
  const pagination = data?.pagination;

  const filteredProjects = projects.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">프로젝트</h1>
          <p className="text-muted-foreground">
            {pagination?.total || 0}개의 프로젝트
          </p>
        </div>
        <Link
          href="/projects/new"
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-5 h-5" />
          새 프로젝트
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="프로젝트 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-4 py-2 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
        >
          {STATUSES.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>

        <div className="flex items-center border border-border rounded-lg">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-2 ${viewMode === 'grid' ? 'bg-muted' : ''}`}
          >
            <Grid className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 ${viewMode === 'list' ? 'bg-muted' : ''}`}
          >
            <List className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="text-center py-24 bg-card border border-border rounded-2xl">
          <Video className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-xl font-medium mb-2">프로젝트가 없습니다</h3>
          <p className="text-muted-foreground mb-6">
            새 프로젝트를 만들어 웹툰 영상화를 시작해보세요
          </p>
          <Link
            href="/projects/new"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-5 h-5" />
            새 프로젝트 만들기
          </Link>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProjects.map((project) => (
            <ProjectGridCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredProjects.map((project) => (
            <ProjectListCard key={project.id} project={project} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 border border-border rounded-lg disabled:opacity-50"
          >
            이전
          </button>
          <span className="px-4 py-2">
            {page} / {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page === pagination.totalPages}
            className="px-4 py-2 border border-border rounded-lg disabled:opacity-50"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}

function ProjectGridCard({ project }: { project: Project }) {
  const [showMenu, setShowMenu] = useState(false);
  const thumbnail = project.thumbnailUrl || project.panels?.[0]?.imageUrl;

  const statusColors: Record<string, string> = {
    DRAFT: 'bg-gray-500',
    PROCESSING: 'bg-yellow-500 animate-pulse',
    READY: 'bg-green-500',
    PUBLISHED: 'bg-blue-500',
    ARCHIVED: 'bg-gray-400',
  };

  return (
    <div className="group rounded-xl bg-card border border-border overflow-hidden hover:border-primary/50 transition-colors relative">
      <Link href={`/projects/${project.id}`}>
        <div className="aspect-video bg-muted relative">
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={project.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Video className="w-10 h-10 text-muted-foreground" />
            </div>
          )}
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <Play className="w-5 h-5 text-white" />
            </div>
          </div>
          <div className="absolute top-2 left-2">
            <span className={`w-2 h-2 rounded-full inline-block ${statusColors[project.status]}`} />
          </div>
          {project.duration && (
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-xs text-white">
              {formatDuration(project.duration)}
            </div>
          )}
        </div>
      </Link>
      <div className="p-3">
        <div className="flex items-start justify-between">
          <Link href={`/projects/${project.id}`} className="flex-1 min-w-0">
            <h3 className="font-medium truncate hover:text-primary transition-colors">
              {project.title}
            </h3>
          </Link>
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 rounded hover:bg-muted transition-colors"
            >
              <MoreVertical className="w-4 h-4 text-muted-foreground" />
            </button>
            {showMenu && (
              <ProjectMenu
                projectId={project.id}
                onClose={() => setShowMenu(false)}
              />
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
          <span>{project._count.panels}개 패널</span>
          <span>{new Date(project.updatedAt).toLocaleDateString('ko-KR')}</span>
        </div>
      </div>
    </div>
  );
}

function ProjectListCard({ project }: { project: Project }) {
  const [showMenu, setShowMenu] = useState(false);
  const thumbnail = project.thumbnailUrl || project.panels?.[0]?.imageUrl;

  const statusLabels: Record<string, string> = {
    DRAFT: '초안',
    PROCESSING: '처리 중',
    READY: '완료',
    PUBLISHED: '게시됨',
    ARCHIVED: '보관됨',
  };

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-card border border-border hover:border-primary/50 transition-colors">
      <Link href={`/projects/${project.id}`} className="flex-shrink-0">
        <div className="w-24 h-14 rounded-lg bg-muted overflow-hidden">
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={project.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Video className="w-6 h-6 text-muted-foreground" />
            </div>
          )}
        </div>
      </Link>
      <div className="flex-1 min-w-0">
        <Link href={`/projects/${project.id}`}>
          <h3 className="font-medium truncate hover:text-primary transition-colors">
            {project.title}
          </h3>
        </Link>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span>{statusLabels[project.status]}</span>
          <span>{project._count.panels}개 패널</span>
          <span>{project._count.characters}명 캐릭터</span>
        </div>
      </div>
      <div className="text-sm text-muted-foreground">
        {new Date(project.updatedAt).toLocaleDateString('ko-KR')}
      </div>
      <div className="relative">
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="p-2 rounded hover:bg-muted transition-colors"
        >
          <MoreVertical className="w-5 h-5 text-muted-foreground" />
        </button>
        {showMenu && (
          <ProjectMenu
            projectId={project.id}
            onClose={() => setShowMenu(false)}
          />
        )}
      </div>
    </div>
  );
}

function ProjectMenu({
  projectId,
  onClose,
}: {
  projectId: string;
  onClose: () => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute right-0 top-full mt-1 w-40 py-1 bg-card border border-border rounded-lg shadow-lg z-20">
        <Link
          href={`/projects/${projectId}`}
          className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors"
        >
          <Edit className="w-4 h-4" />
          편집
        </Link>
        <button className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors">
          <Copy className="w-4 h-4" />
          복제
        </button>
        <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 transition-colors">
          <Trash2 className="w-4 h-4" />
          삭제
        </button>
      </div>
    </>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
