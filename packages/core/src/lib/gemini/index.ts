// ============================================================
// WebtoonCinema Pro - Gemini AI Integration
// 웹툰 패널 분석, OCR, 캐릭터 인식, 감정 분석
// ============================================================

import { GoogleGenerativeAI, GenerativeModel, Part } from '@google/generative-ai';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  Panel,
  Dialogue,
  Character,
  PanelAnalysis,
  EmotionType,
  DialogueType,
  Gender,
  AgeGroup,
  BoundingBox,
  GenreType,
} from '../../types';
import { v4 as uuidv4 } from 'uuid';

// ============================================================
// 설정 및 초기화
// ============================================================

let genAI: GoogleGenerativeAI | null = null;
let visionModel: GenerativeModel | null = null;
let textModel: GenerativeModel | null = null;

export function initializeGemini(apiKey: string): void {
  if (!apiKey) {
    throw new Error('Gemini API key is required');
  }
  genAI = new GoogleGenerativeAI(apiKey);
  visionModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  textModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
}

export function getVisionModel(): GenerativeModel {
  if (!visionModel) {
    throw new Error('Gemini not initialized. Call initializeGemini() first.');
  }
  return visionModel;
}

export function getTextModel(): GenerativeModel {
  if (!textModel) {
    throw new Error('Gemini not initialized. Call initializeGemini() first.');
  }
  return textModel;
}

// ============================================================
// 이미지 유틸리티
// ============================================================

async function fileToGenerativePart(filePath: string): Promise<Part> {
  const data = await fs.readFile(filePath);
  const base64 = data.toString('base64');
  const mimeType = getMimeType(filePath);

  return {
    inlineData: {
      data: base64,
      mimeType,
    },
  };
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
  };
  return mimeTypes[ext] || 'image/jpeg';
}

export async function imageToBase64(filePath: string): Promise<string> {
  const data = await fs.readFile(filePath);
  return data.toString('base64');
}

export async function base64ToFile(base64: string, outputPath: string): Promise<void> {
  const buffer = Buffer.from(base64, 'base64');
  await fs.writeFile(outputPath, buffer);
}

// ============================================================
// 웹툰 패널 종합 분석
// ============================================================

export interface PanelAnalysisResult {
  dialogues: Dialogue[];
  characters: Partial<Character>[];
  analysis: PanelAnalysis;
  faceRegions: Array<{
    characterName: string;
    boundingBox: BoundingBox;
    confidence: number;
  }>;
}

export async function analyzeWebtoonPanel(
  imagePath: string,
  panelIndex: number,
  existingCharacters: Character[] = []
): Promise<PanelAnalysisResult> {
  const model = getVisionModel();
  const imagePart = await fileToGenerativePart(imagePath);

  const existingCharacterNames = existingCharacters.map((c) => c.name).join(', ');
  const existingCharacterInfo = existingCharacters.length > 0
    ? `\n기존 캐릭터 목록: ${existingCharacterNames}`
    : '';

  const prompt = `당신은 웹툰 분석 전문가입니다. 이 웹툰 패널 이미지를 분석해주세요.
${existingCharacterInfo}

다음 정보를 JSON 형식으로 추출해주세요:

1. **말풍선/대사 분석** (dialogues):
   - 모든 말풍선의 텍스트 (OCR)
   - 말풍선 유형: speech(대사), narration(나레이션), thought(생각/구름형), sfx(효과음), inner_monologue(내면독백)
   - 말풍선 꼬리 방향으로 화자 추정
   - 각 대사의 감정 (happy, sad, angry, surprised, fear, romantic, tense, neutral, excited, confused)
   - 말풍선의 대략적인 위치 (x, y, width, height - 0~1 정규화 좌표)
   - 읽는 순서 (order)

2. **캐릭터 분석** (characters):
   - 등장 캐릭터 이름/식별자
   - 성별 (male, female, neutral)
   - 연령대 (child, teen, adult, elderly)
   - 캐릭터 설명 (외모, 특징)
   - 현재 감정 상태

3. **얼굴 영역** (faceRegions):
   - 각 캐릭터의 얼굴 위치 (boundingBox: x, y, width, height - 0~1 정규화)
   - 인식 신뢰도 (0~1)

4. **장면 분석** (analysis):
   - 장면 설명 (sceneDescription)
   - 등장 캐릭터 목록 (characters)
   - 전체 분위기/감정 (emotion)
   - 추천 BGM 장르 (suggestedBgmGenre: romantic, epic, sad, tense, funny, peaceful 등)
   - 추천 효과음 (suggestedSfx: footsteps, door, wind, crowd 등)
   - 장면 전환 여부 (isSceneBreak: 이전 컷과 완전히 다른 장소/시간이면 true)
   - 주요 시각 요소 (visualElements)

JSON 형식으로만 응답하세요:
{
  "dialogues": [
    {
      "text": "대사 내용",
      "type": "speech",
      "emotion": "happy",
      "speakerName": "캐릭터명 또는 null",
      "boundingBox": { "x": 0.1, "y": 0.2, "width": 0.3, "height": 0.1 },
      "tailDirection": "left",
      "order": 1
    }
  ],
  "characters": [
    {
      "name": "캐릭터명",
      "gender": "female",
      "ageGroup": "adult",
      "description": "캐릭터 설명",
      "currentEmotion": "happy"
    }
  ],
  "faceRegions": [
    {
      "characterName": "캐릭터명",
      "boundingBox": { "x": 0.4, "y": 0.1, "width": 0.2, "height": 0.3 },
      "confidence": 0.95
    }
  ],
  "analysis": {
    "sceneDescription": "장면 설명",
    "characters": ["캐릭터1", "캐릭터2"],
    "emotion": "romantic",
    "suggestedBgmGenre": ["romantic", "piano"],
    "suggestedSfx": ["heartbeat"],
    "isSceneBreak": false,
    "visualElements": ["꽃", "하늘", "벤치"]
  }
}`;

  try {
    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const text = response.text();

    // JSON 추출
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse Gemini response as JSON');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Dialogue 변환
    const dialogues: Dialogue[] = (parsed.dialogues || []).map((d: any, idx: number) => ({
      id: uuidv4(),
      text: d.text || '',
      type: validateDialogueType(d.type),
      emotion: validateEmotion(d.emotion),
      speakerId: null, // 나중에 매칭
      speakerName: d.speakerName || null,
      boundingBox: d.boundingBox,
      tailDirection: d.tailDirection || 'none',
      order: d.order || idx + 1,
      estimatedDuration: estimateSpeechDuration(d.text || ''),
    }));

    // Character 변환
    const characters: Partial<Character>[] = (parsed.characters || []).map((c: any) => ({
      id: uuidv4(),
      name: c.name || `Character_${panelIndex}`,
      gender: validateGender(c.gender),
      ageGroup: validateAgeGroup(c.ageGroup),
      description: c.description || '',
      defaultEmotion: validateEmotion(c.currentEmotion),
    }));

    // 얼굴 영역
    const faceRegions = (parsed.faceRegions || []).map((f: any) => ({
      characterName: f.characterName || '',
      boundingBox: f.boundingBox || { x: 0, y: 0, width: 0, height: 0 },
      confidence: f.confidence || 0.5,
    }));

    // 분석 결과
    const analysis: PanelAnalysis = {
      sceneDescription: parsed.analysis?.sceneDescription || '',
      characters: parsed.analysis?.characters || [],
      emotion: validateEmotion(parsed.analysis?.emotion),
      suggestedBgmGenre: parsed.analysis?.suggestedBgmGenre || ['neutral'],
      suggestedSfx: parsed.analysis?.suggestedSfx || [],
      isSceneBreak: parsed.analysis?.isSceneBreak || false,
      visualElements: parsed.analysis?.visualElements || [],
    };

    return {
      dialogues,
      characters,
      analysis,
      faceRegions,
    };
  } catch (error) {
    console.error('Panel analysis error:', error);
    throw new Error(`Failed to analyze panel: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// ============================================================
// 다중 패널 일괄 분석
// ============================================================

export interface BatchAnalysisResult {
  panels: PanelAnalysisResult[];
  allCharacters: Partial<Character>[];
  detectedGenre: GenreType;
}

export async function analyzeMultiplePanels(
  imagePaths: string[],
  onProgress?: (current: number, total: number) => void
): Promise<BatchAnalysisResult> {
  const allPanelResults: PanelAnalysisResult[] = [];
  const characterMap = new Map<string, Partial<Character>>();

  for (let i = 0; i < imagePaths.length; i++) {
    onProgress?.(i + 1, imagePaths.length);

    const existingCharacters = Array.from(characterMap.values()) as Character[];
    const result = await analyzeWebtoonPanel(imagePaths[i], i, existingCharacters);
    allPanelResults.push(result);

    // 캐릭터 통합 (이름 기반 중복 제거)
    for (const char of result.characters) {
      if (char.name && !characterMap.has(char.name)) {
        characterMap.set(char.name, char);
      }
    }

    // API 레이트 리밋 방지
    if (i < imagePaths.length - 1) {
      await delay(500);
    }
  }

  // 전체 장르 추론
  const detectedGenre = await detectOverallGenre(allPanelResults);

  return {
    panels: allPanelResults,
    allCharacters: Array.from(characterMap.values()),
    detectedGenre,
  };
}

// ============================================================
// 장르 자동 감지
// ============================================================

async function detectOverallGenre(panels: PanelAnalysisResult[]): Promise<GenreType> {
  const model = getTextModel();

  const emotions = panels.map((p) => p.analysis.emotion);
  const bgmGenres = panels.flatMap((p) => p.analysis.suggestedBgmGenre);
  const descriptions = panels.map((p) => p.analysis.sceneDescription).join('\n');

  const prompt = `다음 웹툰 분석 결과를 바탕으로 가장 적합한 장르를 하나만 선택하세요:

감정들: ${emotions.join(', ')}
BGM 장르들: ${bgmGenres.join(', ')}
장면 설명들:
${descriptions}

선택 가능한 장르:
- romance: 로맨스, 연애
- action: 액션, 격투, 전투
- horror: 공포, 스릴러
- comedy: 코미디, 개그
- drama: 드라마, 감동
- slice_of_life: 일상물
- fantasy: 판타지
- sci_fi: SF, 과학
- mystery: 미스터리, 추리
- thriller: 스릴러, 서스펜스

장르 이름만 답하세요 (예: romance):`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const genre = response.text().trim().toLowerCase() as GenreType;

    const validGenres: GenreType[] = [
      'romance', 'action', 'horror', 'comedy', 'drama',
      'slice_of_life', 'fantasy', 'sci_fi', 'mystery', 'thriller'
    ];

    return validGenres.includes(genre) ? genre : 'drama';
  } catch {
    return 'drama';
  }
}

// ============================================================
// 번역 기능
// ============================================================

export interface TranslationResult {
  originalText: string;
  translatedText: string;
  fromLanguage: string;
  toLanguage: string;
}

export async function translateText(
  text: string,
  fromLang: string,
  toLang: string,
  emotion?: EmotionType,
  context?: string
): Promise<TranslationResult> {
  const model = getTextModel();

  const emotionContext = emotion ? `\n감정/분위기: ${emotion}` : '';
  const additionalContext = context ? `\n맥락: ${context}` : '';

  const prompt = `다음 텍스트를 ${fromLang}에서 ${toLang}로 번역해주세요.
원문의 감정과 뉘앙스를 최대한 살려서 번역해주세요.
${emotionContext}${additionalContext}

원문: ${text}

번역문만 출력하세요:`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const translatedText = response.text().trim();

    return {
      originalText: text,
      translatedText,
      fromLanguage: fromLang,
      toLanguage: toLang,
    };
  } catch (error) {
    throw new Error(`Translation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function translateDialogues(
  dialogues: Dialogue[],
  fromLang: string,
  toLang: string
): Promise<Dialogue[]> {
  const translatedDialogues: Dialogue[] = [];

  for (const dialogue of dialogues) {
    const result = await translateText(
      dialogue.text,
      fromLang,
      toLang,
      dialogue.emotion
    );

    translatedDialogues.push({
      ...dialogue,
      id: uuidv4(),
      text: result.translatedText,
    });

    await delay(200);
  }

  return translatedDialogues;
}

// ============================================================
// 챕터/제목 생성
// ============================================================

export async function generateChapterTitle(
  dialogues: Dialogue[],
  emotion: EmotionType
): Promise<string> {
  const model = getTextModel();

  const dialogueTexts = dialogues.map((d) => d.text).join(' ');

  const prompt = `다음 대사들을 기반으로 짧은 챕터 제목(10자 이내)을 만들어주세요.
감정: ${emotion}
대사: ${dialogueTexts.slice(0, 300)}

제목만 출력하세요:`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text().trim().slice(0, 20);
  } catch {
    return '장면';
  }
}

export async function generateVideoTitle(
  projectTitle: string,
  genre: GenreType,
  dialogues: Dialogue[]
): Promise<string> {
  const model = getTextModel();

  const keyDialogues = dialogues.slice(0, 5).map((d) => d.text).join(', ');

  const prompt = `웹툰 영상화 콘텐츠의 제목을 만들어주세요.

웹툰 제목: ${projectTitle}
장르: ${genre}
주요 대사: ${keyDialogues}

요구사항:
- 클릭을 유도하는 매력적인 제목
- 50자 이내
- 이모지 사용 가능

제목만 출력하세요:`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text().trim();
  } catch {
    return projectTitle;
  }
}

// ============================================================
// SEO 메타데이터 생성
// ============================================================

export interface SEOGenerationResult {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  category: string;
}

export async function generateSEOMetadata(
  projectTitle: string,
  genre: GenreType,
  dialogues: Dialogue[],
  platform: 'youtube' | 'tiktok' | 'instagram'
): Promise<SEOGenerationResult> {
  const model = getTextModel();

  const keyDialogues = dialogues.slice(0, 10).map((d) => d.text).join(' ');
  const maxDescLength = platform === 'youtube' ? 5000 : 300;

  const prompt = `웹툰 영상 콘텐츠를 위한 ${platform} SEO 메타데이터를 생성해주세요.

웹툰 제목: ${projectTitle}
장르: ${genre}
주요 대사: ${keyDialogues.slice(0, 500)}

다음 형식의 JSON으로 응답해주세요:
{
  "title": "시선을 끄는 제목 (60자 이내)",
  "description": "설명 (${maxDescLength}자 이내, ${platform === 'youtube' ? '타임스탬프 포함 가능' : '간결하게'})",
  "tags": ["관련", "태그", "배열", "최대 10개"],
  "hashtags": ["#관련해시태그", "최대 5개"],
  "category": "카테고리"
}`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse SEO metadata');
    }

    return JSON.parse(jsonMatch[0]);
  } catch {
    return {
      title: projectTitle,
      description: `${projectTitle} - 웹툰 영상화`,
      tags: [genre, '웹툰', '영상화', 'webtoon'],
      hashtags: [`#${genre}`, '#웹툰', '#웹툰영상화'],
      category: 'Entertainment',
    };
  }
}

// ============================================================
// 유틸리티 함수들
// ============================================================

function validateEmotion(emotion: string | undefined): EmotionType {
  const validEmotions: EmotionType[] = [
    'happy', 'sad', 'angry', 'surprised', 'fear', 'romantic',
    'tense', 'neutral', 'excited', 'confused', 'disgusted', 'content'
  ];
  return validEmotions.includes(emotion as EmotionType)
    ? (emotion as EmotionType)
    : 'neutral';
}

function validateDialogueType(type: string | undefined): DialogueType {
  const validTypes: DialogueType[] = ['speech', 'narration', 'thought', 'sfx', 'inner_monologue'];
  return validTypes.includes(type as DialogueType)
    ? (type as DialogueType)
    : 'speech';
}

function validateGender(gender: string | undefined): Gender {
  const validGenders: Gender[] = ['male', 'female', 'neutral'];
  return validGenders.includes(gender as Gender)
    ? (gender as Gender)
    : 'neutral';
}

function validateAgeGroup(age: string | undefined): AgeGroup {
  const validAges: AgeGroup[] = ['child', 'teen', 'adult', 'elderly'];
  return validAges.includes(age as AgeGroup)
    ? (age as AgeGroup)
    : 'adult';
}

function estimateSpeechDuration(text: string): number {
  // 한국어 기준 약 4글자/초, 영어 기준 약 150 단어/분
  const koreanChars = (text.match(/[\u3131-\uD79D]/g) || []).length;
  const otherChars = text.length - koreanChars;

  const koreanDuration = koreanChars / 4;
  const otherDuration = otherChars / 15;

  return Math.max(1, koreanDuration + otherDuration);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================
// 내보내기
// ============================================================

export {
  validateEmotion,
  validateDialogueType,
  validateGender,
  validateAgeGroup,
  estimateSpeechDuration,
  delay,
};
