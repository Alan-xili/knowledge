export type SegmentKind = 'text' | 'formula' | 'diagram_label' | 'question' | 'knowledge'
export interface SourceSegment { id: string; kind: SegmentKind; text: string; uncertain: boolean }
export interface Transcription { segments: SourceSegment[]; warnings: string[] }
export interface Evidence { segmentId: string; quote: string }
export interface Formula { text: string; latex: string; symbols: string[]; segmentId: string }
export interface Example { text: string; segmentId: string }
export interface ExtractedCard {
  title: string; coreKnowledge: string; explanation: string; summary: string; keyTerms: string[]
  formulas: Formula[]; examples: Example[]; commonMistakes: string[]; evidence: Evidence[]
  question: string; answer: string; templateHint: 'journal' | 'grid' | 'flow' | 'compare'
  definition: string; conditions: string[]; originalExercise: string; standardAnswer: string; solutionSteps: string[]
  reasoning: string; extension: string; practiceQuestion: string; practiceAnswer: string; practiceExplanation: string; practiceIsAiExtension: boolean
  mathChecks?: { example: MathCheck; practice: MathCheck }
}
export type MathCheck = 'review' | 'verified' | 'mismatch'
export interface LearningAnalysis { subject: string; chapter: string; theme: string; relations: { from: string; to: string; relation: string }[] }
interface AiResult<T> { requestId: string; result: T; usage?: TokenUsage }

export function transcribeImage(file: File, config: AiRequest, signal: AbortSignal) {
  const form = new FormData()
  form.set('image', file)
  return aiApi<AiResult<Transcription>>('extraction/transcribe', config, form, signal, 2)
}
export function extractCards(segments: SourceSegment[], course: string, config: AiRequest, signal: AbortSignal, focus?: string) {
  return aiApi<AiResult<{ analysis: LearningAnalysis; cards: ExtractedCard[] }>>('extraction/cards', config, { segments, course, focus }, signal, 2)
}

export function validateTranscriptionInBrowser(result: Transcription): Transcription {
  if (!result || !Array.isArray(result.segments) || !Array.isArray(result.warnings) || result.segments.length === 0 || result.segments.length > 250) throw new Error('图片识别结果无效，请重试。')
  result.segments.forEach((segment) => {
    if (!segment.id || !['text', 'formula', 'diagram_label', 'question', 'knowledge'].includes(segment.kind) || typeof segment.text !== 'string' || !segment.text.trim() || segment.text.length > 3000 || typeof segment.uncertain !== 'boolean') throw new Error('图片识别片段无效，请重新识别。')
  })
  if (result.warnings.some((warning) => typeof warning !== 'string')) throw new Error('图片识别提示无效。')
  return result
}
import { aiApi, type AiRequest, type TokenUsage } from './aiClient'

