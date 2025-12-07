import 'dotenv/config';
import { Worker, Queue, Job } from 'bullmq';
import Redis from 'ioredis';
import { PrismaClient } from '@prisma/client';
import { logger } from './lib/logger';
import { processVideoGeneration } from './jobs/video-generation';
import { processTtsGeneration } from './jobs/tts-generation';
import { processImageAnalysis } from './jobs/image-analysis';
import { processLipsync } from './jobs/lipsync';
import { processOutpainting } from './jobs/outpainting';
import { processPlatformUpload } from './jobs/platform-upload';

const prisma = new PrismaClient();

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

// Job queues
export const videoQueue = new Queue('video-generation', { connection });
export const ttsQueue = new Queue('tts-generation', { connection });
export const analysisQueue = new Queue('image-analysis', { connection });
export const lipsyncQueue = new Queue('lipsync', { connection });
export const outpaintingQueue = new Queue('outpainting', { connection });
export const uploadQueue = new Queue('platform-upload', { connection });

// Update job status in database
async function updateJobStatus(
  jobId: string,
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED',
  result?: any,
  error?: string
) {
  try {
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status,
        result: result ? JSON.stringify(result) : undefined,
        error,
        completedAt: status === 'COMPLETED' || status === 'FAILED' ? new Date() : undefined,
      },
    });
  } catch (err) {
    logger.error('Failed to update job status', { jobId, error: err });
  }
}

// Video Generation Worker
const videoWorker = new Worker(
  'video-generation',
  async (job: Job) => {
    const { jobId, projectId, options } = job.data;

    logger.info('Starting video generation', { jobId, projectId });
    await updateJobStatus(jobId, 'PROCESSING');

    try {
      const result = await processVideoGeneration(projectId, options, (progress) => {
        job.updateProgress(progress);
      });

      await updateJobStatus(jobId, 'COMPLETED', result);
      logger.info('Video generation completed', { jobId, projectId });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await updateJobStatus(jobId, 'FAILED', undefined, errorMessage);
      logger.error('Video generation failed', { jobId, projectId, error: errorMessage });
      throw error;
    }
  },
  { connection, concurrency: 2 }
);

// TTS Generation Worker
const ttsWorker = new Worker(
  'tts-generation',
  async (job: Job) => {
    const { jobId, dialogueId, options } = job.data;

    logger.info('Starting TTS generation', { jobId, dialogueId });
    await updateJobStatus(jobId, 'PROCESSING');

    try {
      const result = await processTtsGeneration(dialogueId, options);
      await updateJobStatus(jobId, 'COMPLETED', result);
      logger.info('TTS generation completed', { jobId, dialogueId });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await updateJobStatus(jobId, 'FAILED', undefined, errorMessage);
      logger.error('TTS generation failed', { jobId, dialogueId, error: errorMessage });
      throw error;
    }
  },
  { connection, concurrency: 5 }
);

// Image Analysis Worker
const analysisWorker = new Worker(
  'image-analysis',
  async (job: Job) => {
    const { jobId, panelId } = job.data;

    logger.info('Starting image analysis', { jobId, panelId });
    await updateJobStatus(jobId, 'PROCESSING');

    try {
      const result = await processImageAnalysis(panelId);
      await updateJobStatus(jobId, 'COMPLETED', result);
      logger.info('Image analysis completed', { jobId, panelId });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await updateJobStatus(jobId, 'FAILED', undefined, errorMessage);
      logger.error('Image analysis failed', { jobId, panelId, error: errorMessage });
      throw error;
    }
  },
  { connection, concurrency: 3 }
);

// Lipsync Worker
const lipsyncWorker = new Worker(
  'lipsync',
  async (job: Job) => {
    const { jobId, panelId, audioUrl, options } = job.data;

    logger.info('Starting lipsync processing', { jobId, panelId });
    await updateJobStatus(jobId, 'PROCESSING');

    try {
      const result = await processLipsync(panelId, audioUrl, options, (progress) => {
        job.updateProgress(progress);
      });
      await updateJobStatus(jobId, 'COMPLETED', result);
      logger.info('Lipsync processing completed', { jobId, panelId });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await updateJobStatus(jobId, 'FAILED', undefined, errorMessage);
      logger.error('Lipsync processing failed', { jobId, panelId, error: errorMessage });
      throw error;
    }
  },
  { connection, concurrency: 1 }
);

// Outpainting Worker
const outpaintingWorker = new Worker(
  'outpainting',
  async (job: Job) => {
    const { jobId, panelId, options } = job.data;

    logger.info('Starting outpainting', { jobId, panelId });
    await updateJobStatus(jobId, 'PROCESSING');

    try {
      const result = await processOutpainting(panelId, options, (progress) => {
        job.updateProgress(progress);
      });
      await updateJobStatus(jobId, 'COMPLETED', result);
      logger.info('Outpainting completed', { jobId, panelId });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await updateJobStatus(jobId, 'FAILED', undefined, errorMessage);
      logger.error('Outpainting failed', { jobId, panelId, error: errorMessage });
      throw error;
    }
  },
  { connection, concurrency: 1 }
);

// Platform Upload Worker
const uploadWorker = new Worker(
  'platform-upload',
  async (job: Job) => {
    const { jobId, exportId, platform, options } = job.data;

    logger.info('Starting platform upload', { jobId, exportId, platform });
    await updateJobStatus(jobId, 'PROCESSING');

    try {
      const result = await processPlatformUpload(exportId, platform, options);
      await updateJobStatus(jobId, 'COMPLETED', result);
      logger.info('Platform upload completed', { jobId, exportId, platform });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await updateJobStatus(jobId, 'FAILED', undefined, errorMessage);
      logger.error('Platform upload failed', { jobId, exportId, platform, error: errorMessage });
      throw error;
    }
  },
  { connection, concurrency: 3 }
);

// Worker event handlers
const workers = [videoWorker, ttsWorker, analysisWorker, lipsyncWorker, outpaintingWorker, uploadWorker];

workers.forEach((worker) => {
  worker.on('completed', (job) => {
    logger.info(`Job ${job.id} completed on ${worker.name}`);
  });

  worker.on('failed', (job, error) => {
    logger.error(`Job ${job?.id} failed on ${worker.name}`, { error: error.message });
  });

  worker.on('error', (error) => {
    logger.error(`Worker ${worker.name} error`, { error: error.message });
  });
});

// Graceful shutdown
const shutdown = async () => {
  logger.info('Shutting down workers...');

  await Promise.all(workers.map((worker) => worker.close()));
  await connection.quit();
  await prisma.$disconnect();

  logger.info('Workers shut down successfully');
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

logger.info('Worker service started');
logger.info(`Connected to Redis: ${process.env.REDIS_URL || 'redis://localhost:6379'}`);
