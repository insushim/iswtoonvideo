'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import Link from 'next/link';
import {
  ArrowLeft,
  Upload,
  Image as ImageIcon,
  X,
  Loader2,
  Sparkles,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';

const GENRES = [
  { value: 'ROMANCE', label: '로맨스', icon: '💕', color: 'from-pink-500 to-rose-500' },
  { value: 'ACTION', label: '액션', icon: '🔥', color: 'from-orange-500 to-red-500' },
  { value: 'HORROR', label: '공포', icon: '👻', color: 'from-gray-600 to-gray-800' },
  { value: 'COMEDY', label: '코미디', icon: '🤣', color: 'from-yellow-400 to-orange-400' },
  { value: 'DRAMA', label: '드라마', icon: '🎭', color: 'from-purple-500 to-violet-600' },
  { value: 'FANTASY', label: '판타지', icon: '✨', color: 'from-cyan-400 to-blue-500' },
  { value: 'THRILLER', label: '스릴러', icon: '🔪', color: 'from-red-700 to-gray-900' },
  { value: 'SLICE_OF_LIFE', label: '일상', icon: '☕', color: 'from-green-400 to-teal-500' },
];

interface UploadedFile {
  file: File;
  preview: string;
  uploading?: boolean;
  uploaded?: boolean;
  url?: string;
  width?: number;
  height?: number;
}

export default function NewProjectPage() {
  const router = useRouter();
  const [step, setStep] = useState<'info' | 'upload' | 'creating'>('info');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('DRAMA');
  const [files, setFiles] = useState<UploadedFile[]>([]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp', '.gif'],
    },
    maxSize: 10 * 1024 * 1024,
  });

  const removeFile = (index: number) => {
    setFiles((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const createProjectMutation = useMutation({
    mutationFn: async () => {
      // 1. Upload all files first
      const uploadedFiles = await uploadFiles();

      // 2. Create project
      const projectRes = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          genre,
        }),
      });

      if (!projectRes.ok) {
        const error = await projectRes.json();
        throw new Error(error.error || '프로젝트 생성에 실패했습니다.');
      }

      const project = await projectRes.json();

      // 3. Add panels to project
      if (uploadedFiles.length > 0) {
        const panelsRes = await fetch(`/api/projects/${project.id}/panels`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            uploadedFiles.map((file) => ({
              imageUrl: file.url,
              imageWidth: file.width,
              imageHeight: file.height,
            }))
          ),
        });

        if (!panelsRes.ok) {
          console.error('Failed to create panels');
        }
      }

      return project;
    },
    onSuccess: (project) => {
      toast.success('프로젝트가 생성되었습니다.');
      router.push(`/projects/${project.id}`);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : '프로젝트 생성에 실패했습니다.');
      setStep('upload');
    },
  });

  const uploadFiles = async () => {
    const uploadedFiles: { url: string; width: number; height: number }[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setFiles((prev) =>
        prev.map((f, idx) =>
          idx === i ? { ...f, uploading: true } : f
        )
      );

      const formData = new FormData();
      formData.append('files', file.file);

      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          throw new Error('Upload failed');
        }

        const data = await res.json();
        const uploadedFile = data.files[0];

        uploadedFiles.push({
          url: uploadedFile.url,
          width: uploadedFile.width,
          height: uploadedFile.height,
        });

        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i
              ? {
                  ...f,
                  uploading: false,
                  uploaded: true,
                  url: uploadedFile.url,
                  width: uploadedFile.width,
                  height: uploadedFile.height,
                }
              : f
          )
        );
      } catch (error) {
        console.error('Upload error:', error);
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, uploading: false } : f
          )
        );
      }
    }

    return uploadedFiles;
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      toast.error('프로젝트 제목을 입력해주세요.');
      return;
    }

    setStep('creating');
    createProjectMutation.mutate();
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/projects"
          className="p-2 rounded-lg hover:bg-muted transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">새 프로젝트</h1>
          <p className="text-muted-foreground">
            웹툰을 업로드하고 영상으로 변환해보세요
          </p>
        </div>
      </div>

      {/* Steps */}
      <div className="flex items-center gap-4 mb-8">
        <StepIndicator
          step={1}
          label="프로젝트 정보"
          active={step === 'info'}
          completed={step !== 'info'}
        />
        <div className="flex-1 h-0.5 bg-border" />
        <StepIndicator
          step={2}
          label="이미지 업로드"
          active={step === 'upload'}
          completed={step === 'creating'}
        />
        <div className="flex-1 h-0.5 bg-border" />
        <StepIndicator
          step={3}
          label="생성"
          active={step === 'creating'}
          completed={false}
        />
      </div>

      {/* Step 1: Project Info */}
      {step === 'info' && (
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              프로젝트 제목 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 나의 첫 번째 웹툰"
              className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">설명</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="프로젝트에 대한 간단한 설명을 입력하세요"
              rows={3}
              className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-3">장르</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {GENRES.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setGenre(g.value)}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    genre === g.value
                      ? 'border-primary bg-primary/10'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <span className="text-2xl block mb-1">{g.icon}</span>
                  <span className="text-sm font-medium">{g.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setStep('upload')}
              disabled={!title.trim()}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              다음
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Image Upload */}
      {step === 'upload' && (
        <div className="space-y-6">
          <div
            {...getRootProps()}
            className={`dropzone ${isDragActive ? 'active' : ''}`}
          >
            <input {...getInputProps()} />
            <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">
              {isDragActive
                ? '여기에 이미지를 놓으세요'
                : '이미지를 드래그하거나 클릭하여 업로드'}
            </p>
            <p className="text-sm text-muted-foreground">
              JPEG, PNG, WebP, GIF (최대 10MB)
            </p>
          </div>

          {files.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-medium">
                  업로드한 이미지 ({files.length})
                </h3>
                <button
                  onClick={() => {
                    files.forEach((f) => URL.revokeObjectURL(f.preview));
                    setFiles([]);
                  }}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  전체 삭제
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {files.map((file, index) => (
                  <div
                    key={index}
                    className="relative aspect-[3/4] rounded-lg overflow-hidden bg-muted group"
                  >
                    <img
                      src={file.preview}
                      alt={`Panel ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button
                        onClick={() => removeFile(index)}
                        className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                      >
                        <X className="w-5 h-5 text-white" />
                      </button>
                    </div>
                    <div className="absolute bottom-1 left-1 px-2 py-0.5 rounded bg-black/70 text-xs text-white">
                      {index + 1}
                    </div>
                    {file.uploading && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 text-white animate-spin" />
                      </div>
                    )}
                    {file.uploaded && (
                      <div className="absolute top-1 right-1 p-1 rounded-full bg-green-500">
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <button
              onClick={() => setStep('info')}
              className="px-6 py-3 border border-border rounded-lg font-medium hover:bg-muted transition-colors"
            >
              이전
            </button>
            <button
              onClick={handleCreate}
              disabled={createProjectMutation.isPending}
              className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {createProjectMutation.isPending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  생성 중...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  프로젝트 생성
                </>
              )}
            </button>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            이미지 없이 프로젝트를 생성하고 나중에 추가할 수도 있습니다
          </p>
        </div>
      )}

      {/* Step 3: Creating */}
      {step === 'creating' && (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-6 relative">
            <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
            <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          </div>
          <h2 className="text-xl font-bold mb-2">프로젝트 생성 중...</h2>
          <p className="text-muted-foreground">
            이미지를 업로드하고 프로젝트를 설정하고 있습니다
          </p>
        </div>
      )}
    </div>
  );
}

function StepIndicator({
  step,
  label,
  active,
  completed,
}: {
  step: number;
  label: string;
  active: boolean;
  completed: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
          completed
            ? 'bg-primary text-primary-foreground'
            : active
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground'
        }`}
      >
        {completed ? <Check className="w-4 h-4" /> : step}
      </div>
      <span
        className={`text-sm font-medium hidden sm:block ${
          active ? 'text-foreground' : 'text-muted-foreground'
        }`}
      >
        {label}
      </span>
    </div>
  );
}
