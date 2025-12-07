import Link from 'next/link';
import {
  Upload,
  Sparkles,
  Play,
  Music,
  MessageCircle,
  Globe,
  Youtube,
  Smartphone,
  Zap,
  Wand2,
  Video,
  Users,
  ChevronRight,
  Star,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
              <Video className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl gradient-text">WebtoonCinema</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            <Link href="/features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              기능
            </Link>
            <Link href="/pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              가격
            </Link>
            <Link href="/docs" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              문서
            </Link>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              로그인
            </Link>
            <Link
              href="/projects/new"
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              시작하기
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto text-center max-w-4xl">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm mb-6">
            <Sparkles className="w-4 h-4" />
            <span>AI 기반 웹툰 영상화 플랫폼</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            웹툰을{' '}
            <span className="gradient-text">시네마틱 영상</span>
            으로
            <br />
            자동 변환하세요
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            웹툰 이미지만 업로드하면 AI가 캐릭터 음성, 립싱크 애니메이션,
            BGM을 자동 적용하여 드라마처럼 감상할 수 있는 영상을 생성합니다.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/projects/new"
              className="flex items-center gap-2 px-8 py-4 bg-primary text-primary-foreground rounded-xl text-lg font-semibold hover:bg-primary/90 transition-all hover:scale-105"
            >
              <Upload className="w-5 h-5" />
              무료로 시작하기
            </Link>
            <Link
              href="/demo"
              className="flex items-center gap-2 px-8 py-4 bg-secondary text-secondary-foreground rounded-xl text-lg font-semibold hover:bg-secondary/80 transition-colors"
            >
              <Play className="w-5 h-5" />
              데모 보기
            </Link>
          </div>

          {/* Preview Image */}
          <div className="relative mx-auto max-w-5xl">
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent z-10" />
            <div className="rounded-2xl overflow-hidden border border-border shadow-2xl shadow-primary/20">
              <div className="aspect-video bg-gradient-to-br from-purple-900/50 to-pink-900/50 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <Video className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p>영상 미리보기 영역</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              올인원 웹툰 영상화 솔루션
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              업로드부터 유튜브 게시까지 모든 과정을 자동화합니다
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="p-6 rounded-2xl bg-card border border-border card-hover">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 text-purple-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">AI 패널 분석</h3>
              <p className="text-muted-foreground">
                Gemini Vision AI로 말풍선 OCR, 캐릭터 인식, 감정 분석을 자동 수행합니다.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-6 rounded-2xl bg-card border border-border card-hover">
              <div className="w-12 h-12 rounded-xl bg-pink-500/10 flex items-center justify-center mb-4">
                <MessageCircle className="w-6 h-6 text-pink-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">캐릭터 음성</h3>
              <p className="text-muted-foreground">
                각 캐릭터에 맞는 고유 음성을 할당하고, 감정에 따라 톤을 자동 조절합니다.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-6 rounded-2xl bg-card border border-border card-hover">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-4">
                <Wand2 className="w-6 h-6 text-blue-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">립싱크 애니메이션</h3>
              <p className="text-muted-foreground">
                SadTalker AI로 캐릭터가 실제로 말하는 것처럼 입 모양 애니메이션을 적용합니다.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-6 rounded-2xl bg-card border border-border card-hover">
              <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center mb-4">
                <Music className="w-6 h-6 text-green-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">자동 BGM</h3>
              <p className="text-muted-foreground">
                장면 분위기에 맞는 BGM과 효과음을 자동 삽입하고, 대사 시 자동 덕킹 처리합니다.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-6 rounded-2xl bg-card border border-border card-hover">
              <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">16:9 확장</h3>
              <p className="text-muted-foreground">
                Stability AI로 웹툰 패널을 시네마틱 16:9 비율로 자연스럽게 확장합니다.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="p-6 rounded-2xl bg-card border border-border card-hover">
              <div className="w-12 h-12 rounded-xl bg-yellow-500/10 flex items-center justify-center mb-4">
                <Globe className="w-6 h-6 text-yellow-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">다국어 지원</h3>
              <p className="text-muted-foreground">
                한국어, 영어, 일본어, 중국어 등 다양한 언어로 번역 및 음성 생성이 가능합니다.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Section */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              모든 플랫폼에 최적화
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              YouTube, TikTok, Instagram Reels 등 다양한 플랫폼에 맞게 자동 변환됩니다
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center p-8 rounded-2xl bg-card border border-border">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 flex items-center justify-center mb-4">
                <Youtube className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">YouTube</h3>
              <p className="text-muted-foreground text-sm">
                16:9 영상 + 챕터 + 자막 + 직접 업로드
              </p>
            </div>

            <div className="text-center p-8 rounded-2xl bg-card border border-border">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-pink-500/10 flex items-center justify-center mb-4">
                <Smartphone className="w-8 h-8 text-pink-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Shorts / Reels</h3>
              <p className="text-muted-foreground text-sm">
                9:16 세로 영상 자동 변환 + 하이라이트 추출
              </p>
            </div>

            <div className="text-center p-8 rounded-2xl bg-card border border-border">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/10 flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-cyan-500" />
              </div>
              <h3 className="text-xl font-semibold mb-2">팀 협업</h3>
              <p className="text-muted-foreground text-sm">
                실시간 동시 편집 + 댓글 + 버전 관리
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Genre Templates */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              장르별 프리셋
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              로맨스, 액션, 공포 등 장르에 맞는 BGM, 전환 효과, 색보정이 자동 적용됩니다
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 max-w-5xl mx-auto">
            {[
              { name: '로맨스', icon: '💕', color: 'from-pink-500 to-rose-500' },
              { name: '액션', icon: '🔥', color: 'from-orange-500 to-red-500' },
              { name: '공포', icon: '👻', color: 'from-gray-600 to-gray-800' },
              { name: '코미디', icon: '🤣', color: 'from-yellow-400 to-orange-400' },
              { name: '드라마', icon: '🎭', color: 'from-purple-500 to-violet-600' },
              { name: '판타지', icon: '✨', color: 'from-cyan-400 to-blue-500' },
            ].map((genre) => (
              <div
                key={genre.name}
                className={`p-6 rounded-xl bg-gradient-to-br ${genre.color} text-white text-center cursor-pointer transition-transform hover:scale-105`}
              >
                <span className="text-3xl mb-2 block">{genre.icon}</span>
                <span className="font-medium">{genre.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="max-w-4xl mx-auto text-center p-12 rounded-3xl bg-gradient-to-br from-purple-600 to-pink-600">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              지금 바로 시작하세요
            </h2>
            <p className="text-white/80 mb-8 max-w-xl mx-auto">
              무료로 시작할 수 있으며, 기본 기능은 무료로 제공됩니다.
              고급 AI 기능은 사용한 만큼만 결제하세요.
            </p>
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-2 px-8 py-4 bg-white text-purple-600 rounded-xl text-lg font-semibold hover:bg-white/90 transition-colors"
            >
              무료로 시작하기
              <ChevronRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 border-t border-border">
        <div className="container mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold">WebtoonCinema Pro</span>
            </div>

            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link href="/terms" className="hover:text-foreground transition-colors">
                이용약관
              </Link>
              <Link href="/privacy" className="hover:text-foreground transition-colors">
                개인정보처리방침
              </Link>
              <Link href="/contact" className="hover:text-foreground transition-colors">
                문의
              </Link>
            </div>

            <p className="text-sm text-muted-foreground">
              © 2024 WebtoonCinema Pro. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
