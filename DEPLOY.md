# WebtoonCinema Pro 배포 가이드

## 빌드 완료 상태

모든 패키지 빌드가 완료되었습니다:
- ✅ Core 패키지 (packages/core)
- ✅ Web 앱 (apps/web)
- ✅ Worker 서비스 (apps/worker)

## 로컬 개발 서버 실행

```bash
# 개발 서버 시작
pnpm dev

# 또는 개별 앱 실행
pnpm dev:web     # 웹 앱만
pnpm dev:worker  # 워커만
```

## 프로덕션 배포

### 옵션 1: Docker Compose (권장)

```bash
# 환경 변수 설정
cp .env.sample .env
# .env 파일 수정

# 모든 서비스 시작
docker-compose up -d

# 로그 확인
docker-compose logs -f
```

### 옵션 2: 개별 서비스 배포

#### 1. 데이터베이스 및 Redis 설정

```bash
# PostgreSQL
docker run -d \
  --name webtoon-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=your-password \
  -e POSTGRES_DB=webtooncinema \
  -p 5432:5432 \
  postgres:16-alpine

# Redis
docker run -d \
  --name webtoon-redis \
  -p 6379:6379 \
  redis:7-alpine

# MinIO (S3 호환 스토리지)
docker run -d \
  --name webtoon-minio \
  -e MINIO_ROOT_USER=minioadmin \
  -e MINIO_ROOT_PASSWORD=minioadmin \
  -p 9000:9000 -p 9001:9001 \
  minio/minio server /data --console-address ":9001"
```

#### 2. 데이터베이스 마이그레이션

```bash
cd apps/web
npx prisma migrate deploy
```

#### 3. Web 앱 실행

```bash
cd apps/web
pnpm start
# 또는 PM2 사용
pm2 start npm --name "webtoon-web" -- start
```

#### 4. Worker 서비스 실행

```bash
cd apps/worker
node dist/index.js
# 또는 PM2 사용
pm2 start dist/index.js --name "webtoon-worker"
```

### 옵션 3: Vercel + Railway/Render

#### Web 앱 (Vercel)

1. Vercel에 GitHub 레포지토리 연결
2. 빌드 설정:
   - Root Directory: `apps/web`
   - Build Command: `pnpm build`
   - Output Directory: `.next`
3. 환경 변수 설정

#### Worker + Database (Railway/Render)

1. PostgreSQL 서비스 생성
2. Redis 서비스 생성
3. Worker 서비스 배포

## 환경 변수 설정

필수 환경 변수:

```env
# Database
DATABASE_URL="postgresql://user:password@host:5432/webtooncinema"

# Redis
REDIS_URL="redis://host:6379"

# NextAuth
NEXTAUTH_URL="https://your-domain.com"
NEXTAUTH_SECRET="your-secret-key"

# AI Services
GOOGLE_AI_API_KEY="your-gemini-api-key"  # 필수

# 선택 (프리미엄 기능)
ELEVENLABS_API_KEY=""
STABILITY_API_KEY=""
REPLICATE_API_TOKEN=""
```

## 헬스체크

- Web: `http://localhost:3000`
- MinIO Console: `http://localhost:9001`

## 모니터링

```bash
# 로그 확인
docker-compose logs -f web
docker-compose logs -f worker

# 서비스 상태
docker-compose ps
```

## 스케일링

```bash
# Worker 인스턴스 추가
docker-compose up -d --scale worker=3
```

## 백업

```bash
# PostgreSQL 백업
docker exec webtoon-db pg_dump -U postgres webtooncinema > backup.sql

# 복원
docker exec -i webtoon-db psql -U postgres webtooncinema < backup.sql
```
