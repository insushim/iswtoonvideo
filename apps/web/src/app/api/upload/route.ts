import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const UPLOAD_DIR = join(process.cwd(), 'public', 'uploads');

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const projectId = formData.get('projectId') as string;

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: '파일을 선택해주세요.' },
        { status: 400 }
      );
    }

    // Verify project access if projectId provided
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          OR: [
            { userId: session.user.id },
            {
              team: {
                members: {
                  some: { userId: session.user.id },
                },
              },
            },
          ],
        },
      });

      if (!project) {
        return NextResponse.json(
          { error: '프로젝트에 접근할 수 없습니다.' },
          { status: 403 }
        );
      }
    }

    // Ensure upload directory exists
    await mkdir(UPLOAD_DIR, { recursive: true });

    const uploadedFiles = [];

    for (const file of files) {
      // Validate file type
      if (!ALLOWED_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: `지원하지 않는 파일 형식입니다: ${file.name}` },
          { status: 400 }
        );
      }

      // Validate file size
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `파일 크기가 너무 큽니다: ${file.name} (최대 10MB)` },
          { status: 400 }
        );
      }

      // Generate unique filename
      const ext = file.name.split('.').pop() || 'jpg';
      const filename = `${uuidv4()}.${ext}`;
      const filepath = join(UPLOAD_DIR, filename);

      // Read file buffer
      const buffer = Buffer.from(await file.arrayBuffer());

      // Process image with sharp
      const metadata = await sharp(buffer).metadata();

      // Optimize and save
      await sharp(buffer)
        .jpeg({ quality: 90 })
        .toFile(filepath);

      const fileUrl = `/uploads/${filename}`;

      uploadedFiles.push({
        filename,
        originalName: file.name,
        url: fileUrl,
        width: metadata.width || 0,
        height: metadata.height || 0,
        size: file.size,
        mimeType: file.type,
      });
    }

    return NextResponse.json({
      success: true,
      files: uploadedFiles,
    });
  } catch (error) {
    console.error('Error uploading files:', error);
    return NextResponse.json(
      { error: '파일 업로드에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// Presigned URL for direct upload to cloud storage
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('filename');
    const contentType = searchParams.get('contentType');

    if (!filename || !contentType) {
      return NextResponse.json(
        { error: '파일 정보가 필요합니다.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(contentType)) {
      return NextResponse.json(
        { error: '지원하지 않는 파일 형식입니다.' },
        { status: 400 }
      );
    }

    // Generate unique key
    const key = `uploads/${session.user.id}/${uuidv4()}-${filename}`;

    // In production, generate presigned URL for S3/GCS
    // For now, return local upload endpoint
    return NextResponse.json({
      uploadUrl: '/api/upload',
      key,
      method: 'POST',
    });
  } catch (error) {
    console.error('Error generating upload URL:', error);
    return NextResponse.json(
      { error: '업로드 URL 생성에 실패했습니다.' },
      { status: 500 }
    );
  }
}
