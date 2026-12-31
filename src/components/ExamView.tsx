import React from 'react';
import type { AuthUser } from '../types/prepex';
import type { CurriculumTrack } from '../types/curriculum';
import { ExamSimulationRunner } from './ExamSimulationRunner';

interface ExamViewProps {
  user: AuthUser | null;
  initialMode?: 'full' | 'focused' | 'legacy';
  initialTrack?: CurriculumTrack;
  onActivityRecorded: () => void;
  onOpenAuth: () => void;
  onNavigate?: (route: 'library', opts?: { libraryTab?: 'theory' }) => void;
}

export function ExamView({
  user,
  onActivityRecorded,
  onOpenAuth,
}: ExamViewProps) {
  return (
    <div className="animate-prepex-in">
      <ExamSimulationRunner
        user={user}
        onActivityRecorded={onActivityRecorded}
        onOpenAuth={onOpenAuth}
      />
    </div>
  );
}
