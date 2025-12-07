import { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'secondary' | 'success' | 'warning' | 'error' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  className = '',
}: BadgeProps) {
  const variantClasses = {
    default: 'bg-primary/10 text-primary',
    secondary: 'bg-secondary text-secondary-foreground',
    success: 'bg-green-500/10 text-green-500',
    warning: 'bg-yellow-500/10 text-yellow-500',
    error: 'bg-red-500/10 text-red-500',
    outline: 'border border-border text-foreground',
  };

  const sizeClasses = {
    sm: 'px-1.5 py-0.5 text-[10px]',
    md: 'px-2 py-0.5 text-xs',
    lg: 'px-2.5 py-1 text-sm',
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {children}
    </span>
  );
}

interface StatusBadgeProps {
  status: 'draft' | 'processing' | 'ready' | 'published' | 'archived' | 'error';
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const statusConfig = {
    draft: { label: '초안', variant: 'secondary' as const },
    processing: { label: '처리 중', variant: 'warning' as const },
    ready: { label: '완료', variant: 'success' as const },
    published: { label: '게시됨', variant: 'default' as const },
    archived: { label: '보관됨', variant: 'secondary' as const },
    error: { label: '오류', variant: 'error' as const },
  };

  const config = statusConfig[status];

  return (
    <Badge variant={config.variant} className={className}>
      {status === 'processing' && (
        <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 animate-pulse" />
      )}
      {config.label}
    </Badge>
  );
}

interface EmotionBadgeProps {
  emotion: string;
  className?: string;
}

export function EmotionBadge({ emotion, className = '' }: EmotionBadgeProps) {
  const emotionConfig: Record<string, { label: string; color: string }> = {
    NEUTRAL: { label: '보통', color: 'bg-gray-100 text-gray-700' },
    HAPPY: { label: '기쁨', color: 'bg-yellow-100 text-yellow-800' },
    SAD: { label: '슬픔', color: 'bg-blue-100 text-blue-800' },
    ANGRY: { label: '분노', color: 'bg-red-100 text-red-800' },
    SURPRISED: { label: '놀람', color: 'bg-purple-100 text-purple-800' },
    FEAR: { label: '공포', color: 'bg-slate-100 text-slate-800' },
    ROMANTIC: { label: '로맨틱', color: 'bg-pink-100 text-pink-800' },
    TENSE: { label: '긴장', color: 'bg-amber-100 text-amber-800' },
    EXCITED: { label: '흥분', color: 'bg-orange-100 text-orange-800' },
    CONFUSED: { label: '혼란', color: 'bg-indigo-100 text-indigo-800' },
  };

  const config = emotionConfig[emotion] || emotionConfig.NEUTRAL;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.color} ${className}`}
    >
      {config.label}
    </span>
  );
}
