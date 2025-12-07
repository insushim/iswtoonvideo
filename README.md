# WebtoonCinema Pro

웹툰 이미지를 시네마틱 영상으로 자동 변환하는 AI 기반 풀스택 플랫폼

## 주요 기능

### 코어 기능
- **AI 이미지 분석**: Gemini Vision API를 활용한 웹툰 패널 자동 분석
  - 대사/텍스트 OCR 추출
  - 캐릭터 인식 및 감정 분석
  - 장면 분위기 판단

### 음성 생성 (TTS)
- **무료**: Edge TTS (Microsoft)
- **프리미엄**: ElevenLabs (고품질, 감정 표현)
- 캐릭터별 음성 지정
- 음성 클로닝 지원

### 영상 생성
- FFmpeg 기반 고품질 영상 렌더링
- Ken Burns 효과 (줌인/줌아웃, 패닝)
- 다양한 전환 효과 (페이드, 디졸브, 슬라이드)
- 자동 자막 생성

### AI 고급 기능 (프리미엄)
- **립싱크**: SadTalker/Wav2Lip 기반 캐릭터 립싱크 애니메이션
- **배경 확장**: AI Outpainting으로 16:9/9:16 비율 자동 변환
- **음성 클로닝**: 나만의 목소리로 캐릭터 음성 생성

### 플랫폼 연동
- YouTube / YouTube Shorts 직접 업로드
- TikTok 업로드
- Instagram Reels 업로드
- 플랫폼별 최적화 (해상도, 비율)

### 협업 기능
- 팀 프로젝트 관리
- 실시간 댓글/피드백
- 역할 기반 권한 관리

## 기술 스택

### Frontend
- **Web**: Next.js 14 (App Router)
- **Mobile**: React Native + Expo

### Backend
- **API**: Next.js API Routes
- **Database**: PostgreSQL + Prisma
- **Queue**: BullMQ + Redis
- **Storage**: MinIO (S3 호환)

### AI/ML
- Google Gemini Vision API
- Edge TTS / ElevenLabs
- SadTalker / Wav2Lip
- Stability AI / Replicate

## 시작하기

### 요구사항
- Node.js 20+
- pnpm 8+
- Docker & Docker Compose
- FFmpeg

### 설치

```bash
# 저장소 클론
git clone https://github.com/your-repo/webtoon-cinema.git
cd webtoon-cinema

# 의존성 설치
pnpm install

# 환경 변수 설정
cp .env.sample .env
# .env 파일 수정

# Docker 서비스 시작 (DB, Redis, MinIO)
docker-compose up -d postgres redis minio

# 데이터베이스 마이그레이션
cd apps/web
npx prisma migrate dev

# 개발 서버 시작
cd ../..
pnpm dev
```

### 프로덕션 배포

```bash
# Docker Compose로 전체 배포
docker-compose up -d

# 또는 개별 서비스 빌드
pnpm build
pnpm start
```

## 프로젝트 구조

```
webtoon-cinema/
├── apps/
│   ├── web/          # Next.js 웹 애플리케이션
│   ├── mobile/       # React Native 모바일 앱
│   └── worker/       # 백그라운드 작업 처리
├── packages/
│   └── core/         # 공유 라이브러리 (AI, TTS, FFmpeg 등)
├── docker-compose.yml
└── turbo.json
```

## API 키 발급

### 필수 (무료)
- **Google AI (Gemini)**: [Google AI Studio](https://makersuite.google.com/)

### 선택 (프리미엄 기능)
- **ElevenLabs**: [ElevenLabs](https://elevenlabs.io/)
- **Stability AI**: [Stability AI](https://platform.stability.ai/)
- **Replicate**: [Replicate](https://replicate.com/)

### OAuth (소셜 로그인)
- **Google**: [Google Cloud Console](https://console.cloud.google.com/)
- **카카오**: [Kakao Developers](https://developers.kakao.com/)
- **네이버**: [Naver Developers](https://developers.naver.com/)

## 라이선스

MIT License
