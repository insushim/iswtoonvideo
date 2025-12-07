import { PrismaClient } from '@prisma/client';
import { FFmpegService, KenBurnsEffect } from '@isw/core';
import { logger } from '../lib/logger';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';

const prisma = new PrismaClient();

interface VideoGenerationOptions {
  resolution: '1080p' | '720p' | '480p';
  aspectRatio: '16:9' | '9:16' | '1:1';
  fps: number;
  quality: 'high' | 'medium' | 'low';
  includeBgm: boolean;
  includeSubtitles: boolean;
  transitionStyle: 'fade' | 'dissolve' | 'slide' | 'zoom';
  panelDuration: number;
}

interface PanelWithDialogues {
  id: string;
  imageUrl: string;
  expandedImageUrl?: string | null;
  order: number;
  duration: number;
  dialogues: {
    id: string;
    text: string;
    audioUrl?: string | null;
    duration: number;
    order: number;
  }[];
}

export async function processVideoGeneration(
  projectId: string,
  options: VideoGenerationOptions,
  onProgress: (progress: number) => void
): Promise<{ videoUrl: string; duration: number }> {
  const ffmpeg = new FFmpegService();
  const tempDir = path.join(os.tmpdir(), `video-${projectId}-${Date.now()}`);

  try {
    await fs.mkdir(tempDir, { recursive: true });

    // Fetch project with panels and dialogues
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        panels: {
          orderBy: { order: 'asc' },
          include: {
            dialogues: {
              orderBy: { order: 'asc' },
            },
          },
        },
        bgmTracks: {
          orderBy: { startTime: 'asc' },
        },
      },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    if (project.panels.length === 0) {
      throw new Error('No panels found in project');
    }

    logger.info('Starting video generation', {
      projectId,
      panelCount: project.panels.length,
      options
    });

    onProgress(5);

    // Download all images
    const panelImages: string[] = [];
    for (let i = 0; i < project.panels.length; i++) {
      const panel = project.panels[i];
      const imageUrl = panel.expandedImageUrl || panel.imageUrl;
      const imagePath = path.join(tempDir, `panel-${i}.jpg`);

      await downloadFile(imageUrl, imagePath);
      panelImages.push(imagePath);

      onProgress(5 + Math.floor((i / project.panels.length) * 15));
    }

    logger.info('Downloaded all panel images', { count: panelImages.length });
    onProgress(20);

    // Download all audio files
    const audioTracks: { path: string; startTime: number; duration: number }[] = [];
    let currentTime = 0;

    for (const panel of project.panels as PanelWithDialogues[]) {
      for (const dialogue of panel.dialogues) {
        if (dialogue.audioUrl) {
          const audioPath = path.join(tempDir, `audio-${dialogue.id}.mp3`);
          await downloadFile(dialogue.audioUrl, audioPath);
          audioTracks.push({
            path: audioPath,
            startTime: currentTime,
            duration: dialogue.duration,
          });
        }
        currentTime += dialogue.duration;
      }
      // Add panel transition time
      currentTime += 0.5; // 500ms transition
    }

    onProgress(35);

    // Calculate Ken Burns effects for each panel
    const kenBurnsEffects: KenBurnsEffect[] = project.panels.map((panel, index) => ({
      panelIndex: index,
      effect: index % 4 === 0 ? 'zoomIn' :
              index % 4 === 1 ? 'zoomOut' :
              index % 4 === 2 ? 'panLeft' : 'panRight',
      intensity: 0.15,
    }));

    // Get resolution dimensions
    const resolutions = {
      '1080p': { width: 1920, height: 1080 },
      '720p': { width: 1280, height: 720 },
      '480p': { width: 854, height: 480 },
    };

    const aspectRatios = {
      '16:9': { width: 16, height: 9 },
      '9:16': { width: 9, height: 16 },
      '1:1': { width: 1, height: 1 },
    };

    const res = resolutions[options.resolution];
    const ar = aspectRatios[options.aspectRatio];

    // Adjust dimensions for aspect ratio
    let outputWidth = res.width;
    let outputHeight = res.height;

    if (options.aspectRatio === '9:16') {
      outputWidth = res.height * (ar.width / ar.height);
      outputHeight = res.height;
    } else if (options.aspectRatio === '1:1') {
      outputWidth = res.height;
      outputHeight = res.height;
    }

    onProgress(40);

    // Generate video with FFmpeg
    const outputPath = path.join(tempDir, 'output.mp4');

    const panelDurations = (project.panels as PanelWithDialogues[]).map(panel => {
      const dialogueDuration = panel.dialogues.reduce((sum, d) => sum + d.duration, 0);
      return Math.max(dialogueDuration, options.panelDuration);
    });

    await ffmpeg.createVideoFromImages({
      images: panelImages,
      durations: panelDurations,
      outputPath,
      fps: options.fps,
      width: Math.round(outputWidth),
      height: Math.round(outputHeight),
      transition: options.transitionStyle,
      transitionDuration: 0.5,
      kenBurns: kenBurnsEffects,
      onProgress: (progress) => {
        onProgress(40 + Math.floor(progress * 0.3));
      },
    });

    onProgress(70);

    // Add audio tracks
    if (audioTracks.length > 0) {
      const videoWithAudioPath = path.join(tempDir, 'output-with-audio.mp4');
      await ffmpeg.addAudioToVideo({
        videoPath: outputPath,
        audioTracks,
        outputPath: videoWithAudioPath,
        onProgress: (progress) => {
          onProgress(70 + Math.floor(progress * 0.1));
        },
      });
      await fs.rename(videoWithAudioPath, outputPath);
    }

    onProgress(80);

    // Add BGM if enabled
    if (options.includeBgm && project.bgmTracks.length > 0) {
      const videoWithBgmPath = path.join(tempDir, 'output-with-bgm.mp4');
      const bgmTracks = project.bgmTracks.map(track => ({
        path: track.audioUrl,
        startTime: track.startTime,
        duration: track.duration,
        volume: track.volume,
        fadeIn: track.fadeIn,
        fadeOut: track.fadeOut,
      }));

      await ffmpeg.addBackgroundMusic({
        videoPath: outputPath,
        bgmTracks,
        outputPath: videoWithBgmPath,
        onProgress: (progress) => {
          onProgress(80 + Math.floor(progress * 0.1));
        },
      });
      await fs.rename(videoWithBgmPath, outputPath);
    }

    onProgress(90);

    // Add subtitles if enabled
    if (options.includeSubtitles) {
      const subtitles: { text: string; startTime: number; endTime: number }[] = [];
      let time = 0;

      for (const panel of project.panels as PanelWithDialogues[]) {
        for (const dialogue of panel.dialogues) {
          subtitles.push({
            text: dialogue.text,
            startTime: time,
            endTime: time + dialogue.duration,
          });
          time += dialogue.duration;
        }
        time += 0.5; // Transition
      }

      const videoWithSubsPath = path.join(tempDir, 'output-with-subs.mp4');
      await ffmpeg.addSubtitles({
        videoPath: outputPath,
        subtitles,
        outputPath: videoWithSubsPath,
        style: {
          fontName: 'NanumGothic',
          fontSize: 24,
          primaryColor: '#FFFFFF',
          outlineColor: '#000000',
          outlineWidth: 2,
          position: 'bottom',
        },
      });
      await fs.rename(videoWithSubsPath, outputPath);
    }

    onProgress(95);

    // Upload to storage
    const videoBuffer = await fs.readFile(outputPath);
    const videoUrl = await uploadToStorage(videoBuffer, `videos/${projectId}/output.mp4`);

    // Get video duration
    const duration = await ffmpeg.getVideoDuration(outputPath);

    // Create export record
    await prisma.export.create({
      data: {
        projectId,
        platform: 'DOWNLOAD',
        videoUrl,
        duration,
        resolution: `${Math.round(outputWidth)}x${Math.round(outputHeight)}`,
        status: 'COMPLETED',
      },
    });

    // Update project status
    await prisma.project.update({
      where: { id: projectId },
      data: {
        status: 'COMPLETED',
        videoUrl,
        duration,
      },
    });

    onProgress(100);

    // Cleanup temp directory
    await fs.rm(tempDir, { recursive: true, force: true });

    return { videoUrl, duration };
  } catch (error) {
    // Cleanup on error
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

async function downloadFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download file: ${url}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(destPath, buffer);
}

async function uploadToStorage(buffer: Buffer, key: string): Promise<string> {
  // TODO: Implement actual storage upload (S3, GCS, etc.)
  // For now, return a mock URL
  const baseUrl = process.env.STORAGE_URL || 'https://storage.example.com';
  return `${baseUrl}/${key}`;
}
