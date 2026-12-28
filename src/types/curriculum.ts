export type CurriculumTrack = 'comprehension' | 'essay' | 'editing';

export const TRACK_LABELS: Record<CurriculumTrack, string> = {
  comprehension: 'წაკითხულის გააზრება',
  essay: 'წერითი დავალება (თემა)',
  editing: 'ტექსტის რედაქტირება',
};

export const TRACK_SHORT_LABELS: Record<CurriculumTrack, string> = {
  comprehension: 'გააზრება',
  essay: 'თემა',
  editing: 'რედაქტირება',
};

export const TRACK_MAX_POINTS: Record<CurriculumTrack, number> = {
  comprehension: 12,
  essay: 32,
  editing: 16,
};

export const EXAM_2027_META = {
  year: 2027,
  totalPoints: 60,
  durationMinutes: 210, // 3 სთ 30 წთ
  durationLabel: '3 საათი და 30 წუთი',
  editingPoints: 16,
  comprehensionPoints: 12,
  essayPoints: 32,
  editingSchemeNote:
    '2026 წლის გამოქვეყნებული ოფიციალური სქემით: მორფოლოგიურ-ორთოგრაფიული, სინტაქსური და მექანიკური (8 ქ.), სტილისტური და ტექსტური უზუსტობები (2 ქ.), პუნქტუაცია (6 ქ.). 2027 წლის საბოლოო ქვეკრიტერიუმები გადამოწმდება ოფიციალურ სქემასთან.',
  essayRubricNote:
    'მნიშვნელოვანი შენიშვნა: 2027 წლის წერითი დავალების საბოლოო ოფიციალური 32-ქულიანი დეტალური რუბრიკა ჯერ დადასტურებული არ არის. ქვემოთ მოცემული განაწილება არის Prepex-ის სასწავლო რუბრიკა და არა NAEC-ის ოფიციალური ქულათა განაწილება.',
} as const;

export const ESSAY_LEARNING_RUBRIC = [
  { key: 'task', label: 'დავალების პირობის გაგება და შესრულება', maxScore: 4 },
  { key: 'structure', label: 'ნაშრომის აგება და ლოგიკური თანმიმდევრობა', maxScore: 4 },
  { key: 'analysis', label: 'მხატვრული ტექსტის ანალიზი', maxScore: 10 },
  { key: 'actuality', label: 'საკითხის აქტუალობის დასაბუთება', maxScore: 8 },
  { key: 'argumentation', label: 'არგუმენტაცია და დამოუკიდებელი აზროვნება', maxScore: 3 },
  { key: 'language', label: 'ენობრივი გამართულობა', maxScore: 3 },
] as const;

export const EDITING_OFFICIAL_CATEGORIES = [
  {
    key: 'grammar',
    label: 'მორფოლოგიურ-ორთოგრაფიული, სინტაქსური და მექანიკური შეცდომები',
    shortLabel: 'გრამატიკა და მექანიკა',
    maxScore: 8,
  },
  {
    key: 'style',
    label: 'სტილისტური ხარვეზები და ტექსტური უზუსტობები',
    shortLabel: 'სტილი და უზუსტობები',
    maxScore: 2,
  },
  {
    key: 'punctuation',
    label: 'პუნქტუაციური შეცდომები',
    shortLabel: 'პუნქტუაცია',
    maxScore: 6,
  },
] as const;

export interface LessonMiniExercise {
  prompt: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  writingHint?: string;
  sampleAnswer?: string;
}

export interface CurriculumLesson {
  id: string;
  track: CurriculumTrack;
  category: string;
  title: string;
  explanation: string;
  exampleTitle: string;
  exampleText: string;
  exampleWeakText: string;
  exampleAnalysis: string;
  miniExercise: LessonMiniExercise;
  sortOrder: number;
  completed?: boolean;
  miniScore?: number | null;
}

export interface CompExerciseSummary {
  id: string;
  title: string;
  genre: string;
  authorName: string;
  description: string;
  questionCount: number;
  maxScore: number;
  sortOrder: number;
  bestScore?: number | null;
  attemptsCount?: number;
}

export interface CompExerciseQuestionPublic {
  id: string;
  skillTag: string;
  prompt: string;
  options: string[];
}

export interface CompExerciseDetail extends CompExerciseSummary {
  mainText: string;
  questions: CompExerciseQuestionPublic[];
}

export interface CompExerciseResultItem {
  questionId: string;
  skillTag: string;
  prompt: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
  wrongExplanation: string;
  sourceExcerpt: string;
}

export interface CompExerciseSubmitResult {
  attemptId: string | null;
  savedToProfile: boolean;
  exerciseTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  results: CompExerciseResultItem[];
  weakTopics: string[];
}

export interface EditingExerciseSummary {
  id: string;
  title: string;
  categoryFocus: string;
  difficulty: string;
  errorCount: number;
  maxScore: number;
  sortOrder: number;
  bestScore?: number | null;
  attemptsCount?: number;
}

export interface EditingExerciseDetail extends EditingExerciseSummary {
  instruction: string;
  originalText: string;
}

export interface EditingErrorAnalysisItem {
  id: string;
  incorrectFragment: string;
  correctFragment: string;
  category: 'grammar' | 'style' | 'punctuation';
  subtype: string;
  points: number;
  status: 'fixed' | 'missed' | 'wrong_fix';
  explanation: string;
}

export interface EditingCategoryScore {
  key: 'grammar' | 'style' | 'punctuation';
  label: string;
  score: number;
  maxScore: number;
  earnedPoints?: number;
  penaltyPoints?: number;
  fixedCount: number;
  missedCount?: number;
  wrongCount?: number;
  totalCount: number;
}

export interface EditingSubmitResult {
  attemptId: string | null;
  savedToProfile: boolean;
  exerciseTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  rawEarned?: number;
  totalPenalty?: number;
  integrityOk: boolean;
  integrityNote: string;
  categoryScores: EditingCategoryScore[];
  fixedErrors: EditingErrorAnalysisItem[];
  missedErrors: EditingErrorAnalysisItem[];
  wrongFixes: EditingErrorAnalysisItem[];
  unnecessaryEdits: string[];
  studentText: string;
  correctedText: string;
  weakTopics: string[];
  schemeNote: string;
}

export interface EssayTextOption {
  key: 'A' | 'B';
  title: string;
  author: string;
  genre: string;
  excerpt: string;
  prompt: string;
  themes: string[];
}

export interface EssayTaskSummary {
  id: string;
  taskKind: 'full' | 'intro' | 'analysis' | 'actuality';
  title: string;
  description: string;
  maxScore: number;
  hasChoice: boolean;
  sortOrder: number;
  bestScore?: number | null;
  attemptsCount?: number;
}

export interface EssayTaskDetail extends EssayTaskSummary {
  optionA: EssayTextOption;
  optionB: EssayTextOption | null;
  structureGuide: Array<{ part: string; title: string; tip: string }>;
}

export interface EssayCriterionResult {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface EssayIssueFlag {
  excerpt: string;
  category: string;
  message: string;
}

export interface EssaySubmitResult {
  attemptId: string | null;
  savedToProfile: boolean;
  status?: 'submitted' | 'graded';
  awaitingAdminReview?: boolean;
  message?: string;
  taskTitle: string;
  taskKind: 'full' | 'intro' | 'analysis' | 'actuality';
  selectedOption: 'A' | 'B';
  selectedTextTitle: string;
  score: number | null;
  maxScore: number;
  percentage: number | null;
  wordCount: number;
  paragraphCount: number;
  criteria: EssayCriterionResult[];
  strengths?: string[];
  weaknesses?: string[];
  issueFlags?: EssayIssueFlag[];
  languageNotes?: string[];
  recommendations?: string[];
  rubricNote: string;
  essayText: string;
}

export interface CurriculumAttemptSummary {
  id: string;
  track: CurriculumTrack;
  exerciseId: string;
  exerciseTitle: string;
  selectedOption: string;
  score: number;
  maxScore: number;
  percentage: number;
  weakTopics: string[];
  createdAt: string;
}

export interface TrackProgressStats {
  track: CurriculumTrack;
  label: string;
  maxExamPoints: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  exercisesCompleted: number;
  exercisesTotal: number;
  attemptsCount: number;
  averagePercentage: number;
  projectedExamScore: number;
  bestScore: number;
  commonMistakes: Array<{ topic: string; count: number }>;
  weakTopics: string[];
  trend: Array<{ date: string; percentage: number; score: number; maxScore: number }>;
  recommendations: Array<{ topic: string; reason: string; lessonId?: string }>;
}

export interface CurriculumOverview {
  examMeta: typeof EXAM_2027_META;
  totalProjectedScore: number;
  totalMaxScore: number;
  tracks: Record<CurriculumTrack, TrackProgressStats>;
  recentAttempts: CurriculumAttemptSummary[];
}
