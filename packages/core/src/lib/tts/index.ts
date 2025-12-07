// ============================================================
// WebtoonCinema Pro - TTS (Text-to-Speech) System
// Edge TTS (무료) + ElevenLabs (유료) + Azure + Google Cloud
// ============================================================

import { spawn } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';
import axios from 'axios';
import FormData from 'form-data';
import { v4 as uuidv4 } from 'uuid';
import {
  TTSProvider,
  EmotionType,
  Gender,
  CharacterVoiceSettings,
} from '../../types';

// ============================================================
// 타입 정의
// ============================================================

export interface TTSOptions {
  text: string;
  provider: TTSProvider;
  voiceId: string;
  outputPath: string;
  pitch?: number; // -20 to 20 (Edge TTS), 0-2 (others)
  rate?: number; // 0.5 to 2.0
  volume?: number; // 0 to 1
  emotion?: EmotionType;
  style?: string;
}

export interface TTSResult {
  audioPath: string;
  duration: number;
  provider: TTSProvider;
}

export interface VoiceInfo {
  id: string;
  name: string;
  displayName: string;
  gender: Gender;
  language: string;
  locale: string;
  provider: TTSProvider;
  styles?: string[];
  preview?: string;
}

// ============================================================
// 감정별 프로소디(운율) 설정
// ============================================================

export const EMOTION_PROSODY: Record<EmotionType, { pitch: number; rate: number; volume: number }> = {
  happy: { pitch: 5, rate: 1.1, volume: 1.0 },
  sad: { pitch: -5, rate: 0.85, volume: 0.8 },
  angry: { pitch: 3, rate: 1.2, volume: 1.1 },
  surprised: { pitch: 10, rate: 1.3, volume: 1.0 },
  fear: { pitch: 5, rate: 1.15, volume: 0.85 },
  romantic: { pitch: -2, rate: 0.9, volume: 0.9 },
  tense: { pitch: 0, rate: 1.05, volume: 0.95 },
  neutral: { pitch: 0, rate: 1.0, volume: 1.0 },
  excited: { pitch: 8, rate: 1.25, volume: 1.05 },
  confused: { pitch: 3, rate: 0.95, volume: 0.9 },
  disgusted: { pitch: -3, rate: 0.95, volume: 0.95 },
  content: { pitch: -2, rate: 0.95, volume: 0.95 },
};

// ============================================================
// Edge TTS 음성 목록 (무료, 다국어)
// ============================================================

export const EDGE_TTS_VOICES: Record<string, VoiceInfo[]> = {
  'ko-KR': [
    { id: 'ko-KR-InJoonNeural', name: 'InJoon', displayName: '인준 (남성)', gender: 'male', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-HyunsuNeural', name: 'Hyunsu', displayName: '현수 (남성)', gender: 'male', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-SunHiNeural', name: 'SunHi', displayName: '선희 (여성)', gender: 'female', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-JiMinNeural', name: 'JiMin', displayName: '지민 (여성)', gender: 'female', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-BongJinNeural', name: 'BongJin', displayName: '봉진 (나레이션)', gender: 'male', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-GookMinNeural', name: 'GookMin', displayName: '국민 (남성)', gender: 'male', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-YuJinNeural', name: 'YuJin', displayName: '유진 (여성)', gender: 'female', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
    { id: 'ko-KR-SoonBokNeural', name: 'SoonBok', displayName: '순복 (여성, 노년)', gender: 'female', language: 'Korean', locale: 'ko-KR', provider: 'edge' },
  ],
  'en-US': [
    { id: 'en-US-GuyNeural', name: 'Guy', displayName: 'Guy (Male)', gender: 'male', language: 'English', locale: 'en-US', provider: 'edge', styles: ['newscast', 'angry', 'cheerful', 'sad', 'excited', 'friendly', 'terrified', 'shouting', 'unfriendly', 'whispering', 'hopeful'] },
    { id: 'en-US-JennyNeural', name: 'Jenny', displayName: 'Jenny (Female)', gender: 'female', language: 'English', locale: 'en-US', provider: 'edge', styles: ['assistant', 'chat', 'customerservice', 'newscast', 'angry', 'cheerful', 'sad', 'excited', 'friendly', 'terrified', 'shouting', 'unfriendly', 'whispering', 'hopeful'] },
    { id: 'en-US-AriaNeural', name: 'Aria', displayName: 'Aria (Female)', gender: 'female', language: 'English', locale: 'en-US', provider: 'edge', styles: ['chat', 'customerservice', 'narration', 'newscast', 'cheerful', 'empathetic', 'angry', 'sad', 'excited', 'friendly', 'terrified', 'shouting', 'unfriendly', 'whispering', 'hopeful'] },
    { id: 'en-US-DavisNeural', name: 'Davis', displayName: 'Davis (Male)', gender: 'male', language: 'English', locale: 'en-US', provider: 'edge', styles: ['chat', 'angry', 'cheerful', 'excited', 'friendly', 'hopeful', 'sad', 'shouting', 'terrified', 'unfriendly', 'whispering'] },
    { id: 'en-US-TonyNeural', name: 'Tony', displayName: 'Tony (Male)', gender: 'male', language: 'English', locale: 'en-US', provider: 'edge', styles: ['chat', 'angry', 'cheerful', 'excited', 'friendly', 'hopeful', 'sad', 'shouting', 'terrified', 'unfriendly', 'whispering'] },
    { id: 'en-US-SaraNeural', name: 'Sara', displayName: 'Sara (Female)', gender: 'female', language: 'English', locale: 'en-US', provider: 'edge', styles: ['chat', 'angry', 'cheerful', 'excited', 'friendly', 'hopeful', 'sad', 'shouting', 'terrified', 'unfriendly', 'whispering'] },
    { id: 'en-US-ChristopherNeural', name: 'Christopher', displayName: 'Christopher (Narration)', gender: 'male', language: 'English', locale: 'en-US', provider: 'edge' },
    { id: 'en-US-MichelleNeural', name: 'Michelle', displayName: 'Michelle (Narration)', gender: 'female', language: 'English', locale: 'en-US', provider: 'edge' },
  ],
  'ja-JP': [
    { id: 'ja-JP-KeitaNeural', name: 'Keita', displayName: '圭太 (男性)', gender: 'male', language: 'Japanese', locale: 'ja-JP', provider: 'edge' },
    { id: 'ja-JP-NanamiNeural', name: 'Nanami', displayName: '七海 (女性)', gender: 'female', language: 'Japanese', locale: 'ja-JP', provider: 'edge', styles: ['chat', 'customerservice', 'cheerful'] },
    { id: 'ja-JP-NaokiNeural', name: 'Naoki', displayName: '直樹 (男性)', gender: 'male', language: 'Japanese', locale: 'ja-JP', provider: 'edge' },
    { id: 'ja-JP-AoiNeural', name: 'Aoi', displayName: '葵 (女性)', gender: 'female', language: 'Japanese', locale: 'ja-JP', provider: 'edge' },
    { id: 'ja-JP-DaichiNeural', name: 'Daichi', displayName: '大地 (男性)', gender: 'male', language: 'Japanese', locale: 'ja-JP', provider: 'edge' },
    { id: 'ja-JP-MayuNeural', name: 'Mayu', displayName: '真由 (女性)', gender: 'female', language: 'Japanese', locale: 'ja-JP', provider: 'edge' },
  ],
  'zh-CN': [
    { id: 'zh-CN-YunxiNeural', name: 'Yunxi', displayName: '云溪 (男性)', gender: 'male', language: 'Chinese', locale: 'zh-CN', provider: 'edge', styles: ['narration', 'cheerful', 'sad', 'angry', 'fearful', 'disgruntled', 'serious', 'depressed', 'embarrassed'] },
    { id: 'zh-CN-XiaoxiaoNeural', name: 'Xiaoxiao', displayName: '晓晓 (女性)', gender: 'female', language: 'Chinese', locale: 'zh-CN', provider: 'edge', styles: ['assistant', 'chat', 'customerservice', 'newscast', 'affectionate', 'angry', 'calm', 'cheerful', 'disgruntled', 'fearful', 'gentle', 'lyrical', 'sad', 'serious'] },
    { id: 'zh-CN-YunjianNeural', name: 'Yunjian', displayName: '云健 (男性)', gender: 'male', language: 'Chinese', locale: 'zh-CN', provider: 'edge', styles: ['narration', 'sports'] },
    { id: 'zh-CN-XiaoyiNeural', name: 'Xiaoyi', displayName: '晓伊 (女性)', gender: 'female', language: 'Chinese', locale: 'zh-CN', provider: 'edge', styles: ['angry', 'disgruntled', 'affectionate', 'cheerful', 'fearful', 'sad', 'embarrassed', 'serious', 'gentle'] },
    { id: 'zh-CN-YunyangNeural', name: 'Yunyang', displayName: '云扬 (나레이션)', gender: 'male', language: 'Chinese', locale: 'zh-CN', provider: 'edge', styles: ['customerservice', 'narration', 'newscast'] },
  ],
  'es-ES': [
    { id: 'es-ES-AlvaroNeural', name: 'Alvaro', displayName: 'Alvaro (Masculino)', gender: 'male', language: 'Spanish', locale: 'es-ES', provider: 'edge' },
    { id: 'es-ES-ElviraNeural', name: 'Elvira', displayName: 'Elvira (Femenino)', gender: 'female', language: 'Spanish', locale: 'es-ES', provider: 'edge' },
  ],
  'fr-FR': [
    { id: 'fr-FR-HenriNeural', name: 'Henri', displayName: 'Henri (Masculin)', gender: 'male', language: 'French', locale: 'fr-FR', provider: 'edge', styles: ['cheerful', 'sad'] },
    { id: 'fr-FR-DeniseNeural', name: 'Denise', displayName: 'Denise (Féminin)', gender: 'female', language: 'French', locale: 'fr-FR', provider: 'edge', styles: ['cheerful', 'sad'] },
  ],
  'de-DE': [
    { id: 'de-DE-ConradNeural', name: 'Conrad', displayName: 'Conrad (Männlich)', gender: 'male', language: 'German', locale: 'de-DE', provider: 'edge', styles: ['cheerful'] },
    { id: 'de-DE-KatjaNeural', name: 'Katja', displayName: 'Katja (Weiblich)', gender: 'female', language: 'German', locale: 'de-DE', provider: 'edge' },
  ],
};

// ============================================================
// Edge TTS 구현 (무료, Python edge-tts 패키지 사용)
// ============================================================

export async function generateEdgeTTS(options: TTSOptions): Promise<TTSResult> {
  const {
    text,
    voiceId,
    outputPath,
    pitch = 0,
    rate = 1.0,
    volume = 1.0,
    emotion,
    style,
  } = options;

  // 감정에 따른 프로소디 조정
  const emotionProsody = emotion ? EMOTION_PROSODY[emotion] : { pitch: 0, rate: 1, volume: 1 };
  const finalPitch = pitch + emotionProsody.pitch;
  const finalRate = rate * emotionProsody.rate;
  const finalVolume = volume * emotionProsody.volume;

  // pitch, rate 포맷팅
  const pitchStr = finalPitch >= 0 ? `+${finalPitch}Hz` : `${finalPitch}Hz`;
  const rateStr = `${Math.round((finalRate - 1) * 100)}%`;
  const volumeStr = `${Math.round((finalVolume - 1) * 100)}%`;

  // SSML 생성 (스타일 지원 시)
  let ssml = '';
  if (style) {
    ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="ko-KR">
      <voice name="${voiceId}">
        <mstts:express-as style="${style}">
          <prosody pitch="${pitchStr}" rate="${rateStr}" volume="${volumeStr}">
            ${escapeXml(text)}
          </prosody>
        </mstts:express-as>
      </voice>
    </speak>`;
  }

  return new Promise((resolve, reject) => {
    const args: string[] = [
      '-m', 'edge_tts',
      '--voice', voiceId,
      '--text', text,
      '--write-media', outputPath,
      '--pitch', pitchStr,
      '--rate', rateStr,
      '--volume', volumeStr,
    ];

    // SSML 사용 시 (스타일 지원)
    // edge-tts는 현재 SSML을 직접 지원하지 않으므로 기본 옵션 사용

    const process = spawn('python', args, {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stderr = '';
    process.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    process.on('close', async (code) => {
      if (code !== 0) {
        reject(new Error(`Edge TTS failed: ${stderr}`));
        return;
      }

      try {
        const duration = await getAudioDuration(outputPath);
        resolve({
          audioPath: outputPath,
          duration,
          provider: 'edge',
        });
      } catch (err) {
        reject(err);
      }
    });

    process.on('error', (err) => {
      reject(new Error(`Failed to spawn edge-tts: ${err.message}`));
    });
  });
}

// ============================================================
// ElevenLabs TTS 구현 (고품질 유료)
// ============================================================

export interface ElevenLabsOptions extends TTSOptions {
  stability?: number; // 0-1
  similarityBoost?: number; // 0-1
  modelId?: string;
}

export async function generateElevenLabsTTS(options: ElevenLabsOptions): Promise<TTSResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error('ElevenLabs API key not configured');
  }

  const {
    text,
    voiceId,
    outputPath,
    stability = 0.5,
    similarityBoost = 0.75,
    modelId = 'eleven_multilingual_v2',
    emotion,
  } = options;

  // 감정에 따른 안정성 조정
  let adjustedStability = stability;
  if (emotion === 'angry' || emotion === 'excited') {
    adjustedStability = Math.max(0.3, stability - 0.2);
  } else if (emotion === 'sad' || emotion === 'romantic') {
    adjustedStability = Math.min(0.8, stability + 0.2);
  }

  try {
    const response = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        text,
        model_id: modelId,
        voice_settings: {
          stability: adjustedStability,
          similarity_boost: similarityBoost,
        },
      },
      {
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        responseType: 'arraybuffer',
      }
    );

    await fs.writeFile(outputPath, Buffer.from(response.data));
    const duration = await getAudioDuration(outputPath);

    return {
      audioPath: outputPath,
      duration,
      provider: 'elevenlabs',
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`ElevenLabs API error: ${error.response?.data?.detail || error.message}`);
    }
    throw error;
  }
}

// ============================================================
// ElevenLabs 음성 클로닝
// ============================================================

export interface VoiceCloneOptions {
  name: string;
  description: string;
  samplePaths: string[];
  labels?: Record<string, string>;
}

export async function cloneVoice(options: VoiceCloneOptions): Promise<string> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error('ElevenLabs API key not configured');
  }

  const formData = new FormData();
  formData.append('name', options.name);
  formData.append('description', options.description);

  for (const samplePath of options.samplePaths) {
    const fileBuffer = await fs.readFile(samplePath);
    formData.append('files', fileBuffer, path.basename(samplePath));
  }

  if (options.labels) {
    formData.append('labels', JSON.stringify(options.labels));
  }

  try {
    const response = await axios.post(
      'https://api.elevenlabs.io/v1/voices/add',
      formData,
      {
        headers: {
          'xi-api-key': apiKey,
          ...formData.getHeaders(),
        },
      }
    );

    return response.data.voice_id;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`Voice cloning failed: ${error.response?.data?.detail || error.message}`);
    }
    throw error;
  }
}

export async function getElevenLabsVoices(): Promise<VoiceInfo[]> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return [];
  }

  try {
    const response = await axios.get('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
    });

    return response.data.voices.map((voice: any) => ({
      id: voice.voice_id,
      name: voice.name,
      displayName: voice.name,
      gender: voice.labels?.gender || 'neutral',
      language: voice.labels?.language || 'multilingual',
      locale: voice.labels?.accent || 'unknown',
      provider: 'elevenlabs' as TTSProvider,
      preview: voice.preview_url,
    }));
  } catch {
    return [];
  }
}

// ============================================================
// Azure Speech Services TTS (대안)
// ============================================================

export async function generateAzureTTS(options: TTSOptions): Promise<TTSResult> {
  const speechKey = process.env.AZURE_SPEECH_KEY;
  const speechRegion = process.env.AZURE_SPEECH_REGION;

  if (!speechKey || !speechRegion) {
    throw new Error('Azure Speech credentials not configured');
  }

  const { text, voiceId, outputPath, pitch = 0, rate = 1.0, emotion, style } = options;

  // 감정에 따른 조정
  const emotionProsody = emotion ? EMOTION_PROSODY[emotion] : { pitch: 0, rate: 1, volume: 1 };
  const finalPitch = pitch + emotionProsody.pitch;
  const finalRate = rate * emotionProsody.rate;

  // SSML 생성
  let expressAs = '';
  if (style) {
    expressAs = `<mstts:express-as style="${style}">`;
  }
  const expressAsClose = style ? '</mstts:express-as>' : '';

  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="ko-KR">
    <voice name="${voiceId}">
      ${expressAs}
      <prosody pitch="${finalPitch >= 0 ? '+' : ''}${finalPitch}%" rate="${finalRate}">
        ${escapeXml(text)}
      </prosody>
      ${expressAsClose}
    </voice>
  </speak>`;

  try {
    const tokenResponse = await axios.post(
      `https://${speechRegion}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
      null,
      {
        headers: { 'Ocp-Apim-Subscription-Key': speechKey },
      }
    );

    const accessToken = tokenResponse.data;

    const synthesisResponse = await axios.post(
      `https://${speechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
      ssml,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3',
        },
        responseType: 'arraybuffer',
      }
    );

    await fs.writeFile(outputPath, Buffer.from(synthesisResponse.data));
    const duration = await getAudioDuration(outputPath);

    return {
      audioPath: outputPath,
      duration,
      provider: 'azure',
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`Azure TTS error: ${error.response?.data || error.message}`);
    }
    throw error;
  }
}

// ============================================================
// Google Cloud TTS (대안)
// ============================================================

export async function generateGoogleTTS(options: TTSOptions): Promise<TTSResult> {
  const apiKey = process.env.GOOGLE_CLOUD_TTS_KEY;
  if (!apiKey) {
    throw new Error('Google Cloud TTS API key not configured');
  }

  const { text, voiceId, outputPath, pitch = 0, rate = 1.0, emotion } = options;

  const emotionProsody = emotion ? EMOTION_PROSODY[emotion] : { pitch: 0, rate: 1, volume: 1 };
  const finalPitch = pitch + emotionProsody.pitch;
  const finalRate = rate * emotionProsody.rate;

  // voiceId에서 언어 코드 추출 (예: ko-KR-Wavenet-A → ko-KR)
  const languageCode = voiceId.split('-').slice(0, 2).join('-');

  try {
    const response = await axios.post(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`,
      {
        input: { text },
        voice: {
          languageCode,
          name: voiceId,
        },
        audioConfig: {
          audioEncoding: 'MP3',
          pitch: finalPitch,
          speakingRate: finalRate,
        },
      }
    );

    const audioContent = Buffer.from(response.data.audioContent, 'base64');
    await fs.writeFile(outputPath, audioContent);
    const duration = await getAudioDuration(outputPath);

    return {
      audioPath: outputPath,
      duration,
      provider: 'google',
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`Google TTS error: ${error.response?.data?.error?.message || error.message}`);
    }
    throw error;
  }
}

// ============================================================
// 통합 TTS 인터페이스
// ============================================================

export async function generateSpeech(options: TTSOptions): Promise<TTSResult> {
  const { provider } = options;

  switch (provider) {
    case 'edge':
      return generateEdgeTTS(options);
    case 'elevenlabs':
      return generateElevenLabsTTS(options as ElevenLabsOptions);
    case 'azure':
      return generateAzureTTS(options);
    case 'google':
      return generateGoogleTTS(options);
    default:
      // 기본값으로 Edge TTS 사용
      return generateEdgeTTS({ ...options, provider: 'edge' });
  }
}

// ============================================================
// 캐릭터 음성 자동 할당
// ============================================================

export function assignVoiceToCharacter(
  gender: Gender,
  locale: string = 'ko-KR',
  usedVoices: string[] = []
): CharacterVoiceSettings {
  const voices = EDGE_TTS_VOICES[locale] || EDGE_TTS_VOICES['ko-KR'];
  const genderVoices = voices.filter((v) => v.gender === gender && !usedVoices.includes(v.id));

  // 사용 가능한 음성이 없으면 전체에서 선택
  const availableVoices = genderVoices.length > 0 ? genderVoices : voices.filter((v) => !usedVoices.includes(v.id));

  const selectedVoice = availableVoices[Math.floor(Math.random() * availableVoices.length)] || voices[0];

  return {
    provider: 'edge',
    voiceId: selectedVoice.id,
    voiceName: selectedVoice.displayName,
    pitch: gender === 'male' ? -2 : gender === 'female' ? 2 : 0,
    rate: 1.0,
    volume: 1.0,
    style: selectedVoice.styles?.[0],
  };
}

// ============================================================
// 음성 목록 조회
// ============================================================

export function getAvailableVoices(locale?: string, provider?: TTSProvider): VoiceInfo[] {
  const voices: VoiceInfo[] = [];

  if (!provider || provider === 'edge') {
    if (locale) {
      voices.push(...(EDGE_TTS_VOICES[locale] || []));
    } else {
      Object.values(EDGE_TTS_VOICES).forEach((v) => voices.push(...v));
    }
  }

  return voices;
}

export async function getAllAvailableVoices(locale?: string): Promise<VoiceInfo[]> {
  const voices = getAvailableVoices(locale);

  // ElevenLabs 음성 추가 (API 키가 있는 경우)
  if (process.env.ELEVENLABS_API_KEY) {
    const elevenLabsVoices = await getElevenLabsVoices();
    voices.push(...elevenLabsVoices);
  }

  return voices;
}

// ============================================================
// 유틸리티 함수
// ============================================================

async function getAudioDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const ffprobe = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);

    let output = '';
    ffprobe.stdout.on('data', (data) => {
      output += data.toString();
    });

    ffprobe.on('close', (code) => {
      if (code !== 0) {
        // 기본값 반환
        resolve(2);
        return;
      }
      const duration = parseFloat(output.trim());
      resolve(isNaN(duration) ? 2 : duration);
    });

    ffprobe.on('error', () => {
      resolve(2);
    });
  });
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ============================================================
// 배치 TTS 생성
// ============================================================

export interface BatchTTSOptions {
  items: Array<{
    id: string;
    text: string;
    voiceSettings: CharacterVoiceSettings;
    emotion?: EmotionType;
  }>;
  outputDir: string;
  onProgress?: (current: number, total: number) => void;
}

export interface BatchTTSResult {
  results: Array<{
    id: string;
    result: TTSResult;
  }>;
  totalDuration: number;
}

export async function generateBatchTTS(options: BatchTTSOptions): Promise<BatchTTSResult> {
  const { items, outputDir, onProgress } = options;

  await fs.mkdir(outputDir, { recursive: true });

  const results: Array<{ id: string; result: TTSResult }> = [];
  let totalDuration = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(i + 1, items.length);

    const outputPath = path.join(outputDir, `${item.id}.mp3`);

    try {
      const result = await generateSpeech({
        text: item.text,
        provider: item.voiceSettings.provider,
        voiceId: item.voiceSettings.voiceId,
        outputPath,
        pitch: item.voiceSettings.pitch,
        rate: item.voiceSettings.rate,
        volume: item.voiceSettings.volume,
        emotion: item.emotion,
        style: item.voiceSettings.style,
      });

      results.push({ id: item.id, result });
      totalDuration += result.duration;
    } catch (error) {
      console.error(`TTS generation failed for ${item.id}:`, error);
      // 실패해도 계속 진행
      results.push({
        id: item.id,
        result: {
          audioPath: '',
          duration: 0,
          provider: item.voiceSettings.provider,
        },
      });
    }

    // API 레이트 리밋 방지
    if (i < items.length - 1) {
      await delay(100);
    }
  }

  return { results, totalDuration };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
