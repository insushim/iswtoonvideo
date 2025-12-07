'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Upload,
  Image as ImageIcon,
  X,
  Loader2,
  Check,
  AlertCircle,
  GripVertical,
} from 'lucide-react';
import { toast } from 'sonner';

interface UploadedFile {
  id: string;
  file: File;
  preview: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
  url?: string;
  width?: number;
  height?: number;
  error?: string;
}

interface PanelUploadProps {
  projectId: string;
  onUploadComplete?: () => void;
}

export function PanelUpload({ projectId, onUploadComplete }: PanelUploadProps) {
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: UploadedFile[] = acceptedFiles.map((file) => ({
      id: crypto.randomUUID(),
      file,
      preview: URL.createObjectURL(file),
      status: 'pending' as const,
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

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const moveFile = (fromIndex: number, toIndex: number) => {
    setFiles((prev) => {
      const result = [...prev];
      const [removed] = result.splice(fromIndex, 1);
      result.splice(toIndex, 0, removed);
      return result;
    });
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const pendingFiles = files.filter((f) => f.status === 'pending');
      const uploadedFiles: { url: string; width: number; height: number }[] = [];

      for (const file of pendingFiles) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === file.id ? { ...f, status: 'uploading' as const } : f
          )
        );

        try {
          const formData = new FormData();
          formData.append('files', file.file);
          formData.append('projectId', projectId);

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
            prev.map((f) =>
              f.id === file.id
                ? {
                    ...f,
                    status: 'success' as const,
                    url: uploadedFile.url,
                    width: uploadedFile.width,
                    height: uploadedFile.height,
                  }
                : f
            )
          );
        } catch {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === file.id
                ? { ...f, status: 'error' as const, error: '업로드 실패' }
                : f
            )
          );
        }
      }

      // Create panels
      if (uploadedFiles.length > 0) {
        const res = await fetch(`/api/projects/${projectId}/panels`, {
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

        if (!res.ok) {
          throw new Error('Failed to create panels');
        }
      }

      return uploadedFiles;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      toast.success('이미지가 업로드되었습니다.');
      onUploadComplete?.();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : '업로드에 실패했습니다.');
    },
    onSettled: () => {
      setIsUploading(false);
    },
  });

  const handleUpload = () => {
    const pendingFiles = files.filter((f) => f.status === 'pending');
    if (pendingFiles.length === 0) {
      toast.error('업로드할 이미지가 없습니다.');
      return;
    }
    setIsUploading(true);
    uploadMutation.mutate();
  };

  const pendingCount = files.filter((f) => f.status === 'pending').length;
  const successCount = files.filter((f) => f.status === 'success').length;

  return (
    <div className="space-y-4">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`dropzone ${isDragActive ? 'active' : ''}`}
      >
        <input {...getInputProps()} />
        <Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
        <p className="font-medium mb-1">
          {isDragActive
            ? '여기에 이미지를 놓으세요'
            : '이미지를 드래그하거나 클릭하여 업로드'}
        </p>
        <p className="text-sm text-muted-foreground">
          JPEG, PNG, WebP, GIF (최대 10MB)
        </p>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">
              이미지 ({pendingCount}개 대기, {successCount}개 완료)
            </span>
            <button
              onClick={() => {
                files.forEach((f) => URL.revokeObjectURL(f.preview));
                setFiles([]);
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              전체 삭제
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 max-h-80 overflow-y-auto">
            {files.map((file, index) => (
              <div
                key={file.id}
                className={`relative aspect-[3/4] rounded-lg overflow-hidden border-2 ${
                  file.status === 'success'
                    ? 'border-green-500'
                    : file.status === 'error'
                    ? 'border-red-500'
                    : 'border-transparent'
                }`}
              >
                <img
                  src={file.preview}
                  alt={file.file.name}
                  className="w-full h-full object-cover"
                />

                {/* Overlay */}
                <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                  <button
                    onClick={() => removeFile(file.id)}
                    className="p-1.5 rounded-full bg-red-500 text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Status */}
                {file.status === 'uploading' && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
                {file.status === 'success' && (
                  <div className="absolute top-1 right-1 p-1 rounded-full bg-green-500">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                )}
                {file.status === 'error' && (
                  <div className="absolute top-1 right-1 p-1 rounded-full bg-red-500">
                    <AlertCircle className="w-3 h-3 text-white" />
                  </div>
                )}

                {/* Order Number */}
                <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-medium">
                  {index + 1}
                </div>
              </div>
            ))}
          </div>

          {/* Upload Button */}
          <button
            onClick={handleUpload}
            disabled={isUploading || pendingCount === 0}
            className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                업로드 중...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                {pendingCount}개 이미지 업로드
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
