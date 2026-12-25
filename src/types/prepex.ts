export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';

export interface ChapterComponentMeta {
  key: ComponentKey;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
}

export type ComponentKey =
  | 'short_summary'
  | 'long_summary'
  | 'audio_text'
  | 'dictionary'
  | 'characters'
  | 'main_idea'
  | 'key_episodes'
  | 'literary_devices'
  | 'thematic_analysis';

export const CHAPTER_COMPONENTS: ChapterComponentMeta[] = [
  {
    key: 'short_summary',
    order: 1,
    label: 'მოკლე შინაარსი — განმარტებებით',
    shortLabel: 'მოკლე შინაარსი',
    description: 'თავის ლაკონიური მიმოხილვა ძირითადი განმარტებებით.',
  },
  {
    key: 'long_summary',
    order: 2,
    label: 'ვრცელი შინაარსი — განმარტებებით',
    shortLabel: 'ვრცელი შინაარსი',
    description: 'თავის დეტალური თხრობა და კონტექსტური ახსნა-განმარტებები.',
  },
  {
    key: 'audio_text',
    order: 3,
    label: 'აუდიოტექსტი',
    shortLabel: 'აუდიოტექსტი',
    description: 'თავის MP3 აუდიოჩანაწერი და თანმხლები ტექსტი.',
  },
  {
    key: 'dictionary',
    order: 4,
    label: 'ცალკე ლექსიკონი',
    shortLabel: 'ლექსიკონი',
    description: 'ძველი ქართული, არქაული და დიალექტური სიტყვების განმარტებები.',
  },
  {
    key: 'characters',
    order: 5,
    label: 'პერსონაჟების დახასიათება',
    shortLabel: 'პერსონაჟები',
    description: 'გმირთა ხასიათი, მოტივები, განვითარება და ურთიერთდამოკიდებულება.',
  },
  {
    key: 'main_idea',
    order: 6,
    label: 'მთავარი სათქმელი',
    shortLabel: 'მთავარი სათქმელი',
    description: 'ავტორის ძირითადი იდეა და ღირებულებითი გზავნილი.',
  },
  {
    key: 'key_episodes',
    order: 7,
    label: 'მნიშვნელოვანი ეპიზოდები',
    shortLabel: 'ეპიზოდები',
    description: 'საკვანძო სცენები და მათი როლი სიუჟეტის განვითარებაში.',
  },
  {
    key: 'literary_devices',
    order: 8,
    label: 'მხატვრული ხერხები',
    shortLabel: 'მხატვრული ხერხები',
    description: 'ეპითეტები, მეტაფორები, შედარებები, სიმბოლოები და სხვა ტროპები.',
  },
  {
    key: 'thematic_analysis',
    order: 9,
    label: 'თემატური ანალიზი',
    shortLabel: 'თემატური ანალიზი',
    description: 'პრობლემატიკა, თემების ურთიერთკავშირი და გამოცდისთვის მნიშვნელოვანი აქცენტები.',
  },
];

export type QuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'text_comprehension'
  | 'text_based'
  | 'editing'
  | 'grammar'
  | 'open_ended';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: 'ერთი სწორი პასუხი',
  multiple_choice: 'რამდენიმე სწორი პასუხი',
  text_comprehension: 'ტექსტის გააზრება',
  text_based: 'ტექსტზე დაფუძნებული კითხვა',
  editing: 'რედაქტირება',
  grammar: 'გრამატიკული დავალება',
  open_ended: 'ღია ტიპის პასუხი',
};

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  firstName: string;
  lastName: string;
  targetYear: number;
  bio: string;
  lastWorkId: string | null;
  lastChapterId: string | null;
  lastComponentKey: ComponentKey | null;
  createdAt: string;
}

export interface WorkSummary {
  id: string;
  title: string;
  author: string;
  description: string;
  coverUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
  chapterCount: number;
  audioCount: number;
  updatedAt: string;
}

export interface ChapterSummary {
  id: string;
  workId: string;
  title: string;
  sortOrder: number;
  hasAudio: boolean;
  filledComponents: number;
  completedComponents: number;
  updatedAt: string;
}

export interface WorkDetail extends WorkSummary {
  chapters: ChapterSummary[];
}

export interface ChapterMaterialItem {
  id: string;
  chapterId: string;
  componentKey: ComponentKey;
  title: string;
  content: string;
  updatedAt: string;
  completed: boolean;
}

export interface AudioFileItem {
  id: string;
  chapterId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  uploadedAt: string;
  streamUrl: string;
  savedPositionSec: number;
}

export interface ChapterDetail {
  id: string;
  workId: string;
  workTitle: string;
  workAuthor: string;
  title: string;
  sortOrder: number;
  materials: ChapterMaterialItem[];
  audio: AudioFileItem | null;
  prevChapter: { id: string; title: string } | null;
  nextChapter: { id: string; title: string } | null;
  allChapters: { id: string; title: string; sortOrder: number }[];
}

export interface ExamSummary {
  id: string;
  title: string;
  description: string;
  instructions: string;
  timeLimitMinutes: number;
  isPublished: boolean;
  sortOrder: number;
  questionCount: number;
  totalPoints: number;
  updatedAt: string;
}

export interface AnswerOptionItem {
  id: string;
  questionId: string;
  label: string;
  isCorrect?: boolean;
  sortOrder: number;
}

export interface QuestionItem {
  id: string;
  examId: string;
  type: QuestionType;
  prompt: string;
  passage: string;
  explanation?: string;
  points: number;
  rubricKeywords?: string;
  sampleAnswer?: string;
  sortOrder: number;
  options: AnswerOptionItem[];
}

export interface ExamDetail extends ExamSummary {
  questions: QuestionItem[];
}

export interface ExamAttemptAnswerReview {
  questionId: string;
  type: QuestionType;
  prompt: string;
  passage: string;
  points: number;
  earnedPoints: number;
  isCorrect: boolean | null;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  openText: string;
  sampleAnswer: string;
  explanation: string;
  feedback: string;
  options: AnswerOptionItem[];
}

export interface ExamAttemptResult {
  id: string;
  examId: string;
  examTitle: string;
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  pendingCount: number;
  percentage: number;
  timeSpentSec: number;
  completedAt: string;
  disclaimer: string;
  answers?: ExamAttemptAnswerReview[];
}

export interface DailyActivityItem {
  date: string;
  actionCount: number;
  actionsSummary: string[];
}

export interface DashboardData {
  examDate: string;
  examTitle: string;
  daysLeft: number | null;
  worksCount: number;
  chaptersCount: number;
  examsCount: number;
  audioCount: number;
  currentStreak: number;
  bestStreak: number;
  activeDaysCount: number;
  todayActions: number;
  completedComponents: number;
  totalComponents: number;
  attemptsCount: number;
  averagePercentage: number;
  recentActivities: DailyActivityItem[];
  calendarDays: DailyActivityItem[];
  recentAttempts: ExamAttemptResult[];
  lastOpened: {
    workId: string;
    workTitle: string;
    chapterId: string;
    chapterTitle: string;
    componentKey: ComponentKey;
  } | null;
}

export interface PipoAction {
  label: string;
  route: 'home' | 'practice' | 'library' | 'exam' | 'about' | 'contact' | 'profile' | 'admin';
  workId?: string;
  chapterId?: string;
  componentKey?: ComponentKey;
}

export interface PipoMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  intent: string | null;
  actions: PipoAction[];
  createdAt: string;
}

export interface PipoCategory {
  id: string;
  slug: string;
  name: string;
  sourceType: 'conversation' | 'prepex' | 'study';
  sortOrder: number;
}

export interface PipoKnowledgeEntry {
  id: string;
  categoryId: string;
  categoryName?: string;
  sourceType?: 'conversation' | 'prepex' | 'study';
  title: string;
  questionPatterns: string;
  answer: string;
  keywords: string;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminUserItem {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  firstName: string;
  lastName: string;
  createdAt: string;
  attemptsCount: number;
  completedComponents: number;
  activeDaysCount: number;
  lastActiveDate: string | null;
}

export type PracticeIconKey =
  | 'book'
  | 'headphones'
  | 'pencil'
  | 'sparkles'
  | 'file-text'
  | 'timer'
  | 'graduation'
  | 'graduation-cap'
  | 'brain';

export interface PracticeModule {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: PracticeIconKey;
  targetRoute: 'practice' | 'library' | 'exam';
  sortOrder: number;
  isPublished: boolean;
  questionCount: number;
  updatedAt: string;
}

export interface PracticeOptionItem {
  id: string;
  questionId: string;
  label: string;
  isCorrect?: boolean;
  sortOrder: number;
}

export interface PracticeQuestionItem {
  id: string;
  moduleId: string;
  prompt: string;
  passage: string;
  explanation?: string;
  sortOrder: number;
  isPublished: boolean;
  options: PracticeOptionItem[];
}

export interface PracticeCheckResult {
  questionId: string;
  isCorrect: boolean;
  correctOptionIds: string[];
  explanation: string;
}

export interface AdminExamAttemptItem {
  id: string;
  examId: string;
  examTitle: string;
  userName: string;
  userEmail: string;
  score: number;
  maxScore: number;
  percentage: number;
  timeSpentSec: number;
  completedAt: string;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read';
  createdAt: string;
}

export type AppRoute = 'home' | 'practice' | 'library' | 'exam' | 'about' | 'contact' | 'profile' | 'admin';
