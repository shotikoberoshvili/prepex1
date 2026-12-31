export type SimulationStatus = 'draft' | 'published' | 'hidden';
export type SimAttemptStatus = 'in_progress' | 'submitted' | 'graded';

export const SIMULATION_STATUS_LABELS: Record<SimulationStatus, string> = {
  draft: 'მონახაზი',
  published: 'გამოქვეყნებული',
  hidden: 'დამალული',
};

export const SIM_ATTEMPT_STATUS_LABELS: Record<SimAttemptStatus, string> = {
  in_progress: 'მიმდინარე',
  submitted: 'შესაფასებელია',
  graded: 'შეფასებულია',
};

export const SIM_ERROR_TYPES = [
  'პუნქტუაციური',
  'ორთოგრაფიული',
  'მორფოლოგიური',
  'სინტაქსური',
  'სტილისტური',
  'ლექსიკური',
  'გრამატიკული',
] as const;

export const SIM_SKILL_TAGS = [
  'მთავარი სათქმელი',
  'ტექსტის იდეა',
  'ავტორის პოზიცია',
  'პერსონაჟები',
  'მხატვრული ხერხები',
  'სიმბოლური მეტყველება',
  'ინტერპრეტაცია',
  'დასკვნა',
  'შინაარსობრივი ანალიზი',
] as const;

export interface SimEditingCategoryScore {
  key: 'grammar' | 'style' | 'punctuation';
  label: string;
  maxScore: number;
  earnedPoints: number;
  penaltyPoints: number;
  score: number;
  fixedCount: number;
  missedCount: number;
  wrongCount: number;
  totalCount: number;
}

export interface SimEditingErrorEval {
  id: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType: string;
  category: 'grammar' | 'style' | 'punctuation';
  points: number;
  alternatives: string[];
  explanation: string;
  status: 'fixed' | 'missed' | 'wrong_fix';
}

export interface SimEditingUnnecessaryItem {
  fragment: string;
  reason: string;
  penalty: number;
  category: 'grammar' | 'style' | 'punctuation';
}

export interface SimStage1Result {
  score: number;
  maxScore: number;
  percentage: number;
  rawEarned: number;
  totalPenalty: number;
  integrityOk: boolean;
  integrityNote: string;
  categoryScores: SimEditingCategoryScore[];
  fixedErrors: SimEditingErrorEval[];
  missedErrors: SimEditingErrorEval[];
  wrongFixes: SimEditingErrorEval[];
  unnecessaryEdits: SimEditingUnnecessaryItem[];
  studentText: string;
  originalText: string;
  correctedText: string;
  weakTopics: string[];
}

export interface SimEditingError {
  id: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType: string;
  category?: 'grammar' | 'style' | 'punctuation';
  points?: number;
  alternatives?: string[];
  explanation: string;
  sortOrder: number;
}

export interface SimCompOption {
  id: string;
  label: string;
  isCorrect?: boolean;
  sortOrder: number;
}

export interface SimCompQuestion {
  id: string;
  prompt: string;
  skillTag: string;
  explanation?: string;
  sourceExcerpt?: string;
  points: number;
  sortOrder: number;
  options: SimCompOption[];
}

export interface SimInProgressSummary {
  attemptId: string;
  currentStage: 1 | 2 | 3;
  startedAt: string;
  expiresAt: string | null;
  totalTimeLimitSec: number;
  remainingSec: number | null;
  updatedAt: string;
}

export interface SimAttemptSession {
  id: string;
  currentStage: 1 | 2 | 3;
  startedAt: string;
  expiresAt: string | null;
  totalTimeLimitSec: number;
  remainingSec: number | null;
  serverNow: string;
  stage1Text: string;
  stage1TimeSec: number;
  stage2Answers: Record<string, string[]>;
  stage2TimeSec: number;
  stage3EssayText: string;
  stage3TimeSec: number;
  stage3SavedAt: string | null;
}

export interface SimulationSummary {
  id: string;
  title: string;
  description: string;
  status: SimulationStatus;
  totalTimeMinutes: number;
  editingTimeMinutes: number;
  comprehensionTimeMinutes: number;
  essayTimeMinutes: number;
  compCoverUrl: string | null;
  errorCount: number;
  questionCount: number;
  compMaxScore: number;
  essayMaxScore: number;
  attemptCount?: number;
  inProgress?: SimInProgressSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface SimulationDetail extends SimulationSummary {
  instructions: string;
  // Part I: Editing
  editingInstruction: string;
  editingOriginalText: string;
  editingCorrectedText?: string;
  editingExtraNotes?: string;
  editingErrors?: SimEditingError[];
  // Part II: Comprehension
  compTextTitle: string;
  compAuthorName: string;
  compMainText: string;
  compQuestions: SimCompQuestion[];
  // Part III: Essay
  essayTitle: string;
  essayPrompt: string;
  essayLiteraryTitle?: string;
  essayLiteraryAuthor?: string;
  essayLiteraryText?: string;
  essayInstructions: string;
  essayCriteria: string;
  essayMaxScore: number;
}

export interface SimAttemptSummary {
  id: string;
  simulationId: string;
  simulationTitle: string;
  practiceMode?: string;
  userId?: string | null;
  userName?: string;
  userEmail?: string;
  status: SimAttemptStatus;
  currentStage: 1 | 2 | 3;
  stage1Score?: number | null;
  stage1MaxScore?: number;
  stage2Score: number;
  stage2MaxScore: number;
  essayScore: number | null;
  essayMaxScore: number;
  totalScore?: number;
  totalMaxScore?: number;
  isFinalTotal?: boolean;
  totalTimeSec: number;
  submittedAt: string | null;
  gradedAt: string | null;
  updatedAt: string;
}

export interface SimCompResultItem {
  questionId: string;
  prompt: string;
  skillTag: string;
  points: number;
  earnedPoints: number;
  isCorrect: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  explanation: string;
  sourceExcerpt?: string;
  options: SimCompOption[];
}

export interface SimAttemptResult {
  id: string | null;
  simulationId: string;
  simulationTitle: string;
  practiceMode?: string;
  status: SimAttemptStatus;
  savedToProfile: boolean;
  userName?: string;
  userEmail?: string;
  submittedAt: string | null;
  gradedAt: string | null;
  totalTimeSec: number;
  // Stage 1
  stage1StudentText: string;
  stage1TimeSec: number;
  stage1Score?: number;
  stage1MaxScore?: number;
  stage1Result?: SimStage1Result;
  editingOriginalText: string;
  editingCorrectedText: string;
  editingExtraNotes: string;
  editingErrors: SimEditingError[];
  // Stage 2
  stage2Score: number;
  stage2MaxScore: number;
  stage2Percentage: number;
  stage2TimeSec: number;
  stage2Results: SimCompResultItem[];
  // Stage 3
  essayTitle: string;
  essayPrompt: string;
  essayLiteraryTitle?: string;
  essayLiteraryAuthor?: string;
  essayLiteraryText?: string;
  essayInstructions: string;
  essayCriteria: string;
  essayMaxScore: number;
  stage3EssayText: string;
  stage3TimeSec: number;
  essayScore: number | null;
  essayCriteriaScores?: Record<string, number> | null;
  essayAdminComment: string;
  // Combined
  totalScore?: number;
  totalMaxScore?: number;
  isFinalTotal?: boolean;
}
