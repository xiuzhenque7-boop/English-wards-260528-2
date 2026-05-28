export interface Word {
  id: string;
  word: string;
  phonetic: string;
  translation: string;
  sentenceEn: string;
  sentenceZh: string;
  status: 'learning' | 'mastered';
  createdAt: string;
  wrongCount: number;
  correctCount: number;
  lastTestedAt?: string;
}

export type DictationMode = 'all' | 'wrong_book' | 'recent' | 'random';

export interface DictationSession {
  id: string;
  mode: DictationMode;
  wordIds: string[];
  currentIndex: number;
  answers: Record<string, string>; // word.id -> user input
  results: Record<string, 'correct' | 'incorrect'>; // word.id -> result
  isComplete: boolean;
  startedAt: string;
  completedAt?: string;
}

export interface DictationHistory {
  id: string;
  date: string;
  mode: DictationMode;
  totalWords: number;
  correctCount: number;
  wrongCount: number;
}
