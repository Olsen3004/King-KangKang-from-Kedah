import { DiagnosticRule } from '../expert/knowledgeBase';
import { NlpAnalysisResult } from '../expert/nlpProcessor';

export type StudioTab = 'anatomy' | 'doctor' | 'nlp';
export type ChatLanguage = 'en' | 'ms';

export interface ChatChoice {
  label: string;
  prompt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  language?: ChatLanguage;
  choices?: ChatChoice[];
  activeNodeIds?: string[];
  activeEdgeIds?: string[];
  ruleFired?: string;
  matchedDiagnosis?: DiagnosticRule | null;
  analysis?: NlpAnalysisResult;
  engine?: 'expert-system' | 'hybrid-gemini-expert';
}
