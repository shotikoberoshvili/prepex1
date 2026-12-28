export type StudyItemType = 'editing' | 'terminology' | 'comprehension';
export type StudyItemStatus = 'draft' | 'published' | 'hidden';

export const STUDY_TYPE_LABELS: Record<StudyItemType, string> = {
  editing: 'რედაქტირება',
  terminology: 'ტერმინოლოგია',
  comprehension: 'ტექსტის გააზრება',
};

export const STUDY_STATUS_LABELS: Record<StudyItemStatus, string> = {
  draft: 'მონახაზი',
  published: 'გამოქვეყნებული',
  hidden: 'დამალული',
};

export const GEORGIAN_OPTION_LETTERS = [
  'ა',
  'ბ',
  'გ',
  'დ',
  'ე',
  'ვ',
  'ზ',
  'თ',
  'ი',
  'კ',
  'ლ',
  'მ',
] as const;

export function getGeorgianOptionLetter(index: number): string {
  return GEORGIAN_OPTION_LETTERS[index] ?? String(index + 1);
}

export const COMPREHENSION_SKILL_TAGS = [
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

export const EDITING_ERROR_TYPES = [
  'პუნქტუაციური',
  'ორთოგრაფიული',
  'მორფოლოგიური',
  'სინტაქსური',
  'სტილისტური',
  'ლექსიკური',
  'გრამატიკული',
] as const;

export interface StudyItemSummary {
  id: string;
  itemType: StudyItemType;
  title: string;
  shortDescription: string;
  category: string;
  coverUrl: string | null;
  status: StudyItemStatus;
  sortOrder: number;
  elementCount: number; // errors count, examples count, or questions count
  relatedCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EditingErrorItem {
  id: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType: string;
  explanation: string;
  sortOrder: number;
}

export interface TermExampleItem {
  id: string;
  exampleText: string;
  explanation: string;
  sortOrder: number;
}

export interface RelatedTermLink {
  id: string;
  title: string;
  category: string;
  shortDescription: string;
  coverUrl: string | null;
}

export interface ComprehensionOptionItem {
  id: string;
  label: string;
  isCorrect?: boolean;
  sortOrder: number;
}

export interface ComprehensionQuestionItem {
  id: string;
  prompt: string;
  skillTag: string;
  explanation?: string;
  sortOrder: number;
  options: ComprehensionOptionItem[];
}

export interface StudyItemDetail extends StudyItemSummary {
  // Editing fields
  instruction?: string;
  originalText?: string;
  correctedText?: string;
  extraNotes?: string;
  errors?: EditingErrorItem[];

  // Terminology fields
  shortDefinition?: string;
  fullDefinition?: string;
  examples?: TermExampleItem[];
  relatedTerms?: RelatedTermLink[];

  // Comprehension fields
  textTitle?: string;
  authorName?: string;
  mainText?: string;
  questions?: ComprehensionQuestionItem[];
}

export interface EditingCheckResult {
  correctedText: string;
  extraNotes: string;
  errors: EditingErrorItem[];
}

export interface ComprehensionQuestionResult {
  questionId: string;
  prompt: string;
  skillTag: string;
  isCorrect: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  explanation: string;
  options: ComprehensionOptionItem[];
}

export interface ComprehensionSubmitResult {
  score: number;
  total: number;
  percentage: number;
  results: ComprehensionQuestionResult[];
}
