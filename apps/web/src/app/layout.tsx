import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { Toaster } from 'sonner';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'WebtoonCinema Pro - 웹툰 영상화 올인원 플랫폼',
  description:
    '웹툰을 AI 음성, 립싱크, BGM과 함께 시네마틱 영상으로 자동 변환하세요. YouTube, TikTok 최적화 출력 지원.',
  keywords: [
    '웹툰',
    '영상화',
    '웹툰영상',
    'webtoon',
    'AI',
    'TTS',
    '립싱크',
    'YouTube',
    'TikTok',
  ],
  authors: [{ name: 'WebtoonCinema Pro' }],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    url: 'https://webtooncinema.pro',
    title: 'WebtoonCinema Pro - 웹툰 영상화 올인원 플랫폼',
    description:
      '웹툰을 AI 음성, 립싱크, BGM과 함께 시네마틱 영상으로 자동 변환하세요.',
    siteName: 'WebtoonCinema Pro',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WebtoonCinema Pro',
    description: '웹툰을 시네마틱 영상으로 자동 변환',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: 'hsl(var(--card))',
                color: 'hsl(var(--card-foreground))',
                border: '1px solid hsl(var(--border))',
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
