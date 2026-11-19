export interface SorcererRank {
  grade: string;
  title: string;
  isSpecialGrade: boolean;
  nextGradeLabel: string | null;
}

/**
 * Derives a Jujutsu Sorcerer Grade purely from the existing current_streak integer.
 * Zero database changes required.
 */
export function getSorcererRank(streak: number): SorcererRank {
  if (streak >= 60) {
    return {
      grade: 'SPECIAL GRADE',
      title: 'Special Grade Sorcerer',
      isSpecialGrade: true,
      nextGradeLabel: 'Peak Domain Mastery',
    };
  }
  if (streak >= 30) {
    return {
      grade: 'GRADE 1',
      title: 'Grade 1 Sorcerer',
      isSpecialGrade: false,
      nextGradeLabel: `Special Grade in ${60 - streak}d`,
    };
  }
  if (streak >= 14) {
    return {
      grade: 'GRADE 2',
      title: 'Grade 2 Sorcerer',
      isSpecialGrade: false,
      nextGradeLabel: `Grade 1 in ${30 - streak}d`,
    };
  }
  if (streak >= 7) {
    return {
      grade: 'GRADE 3',
      title: 'Grade 3 Sorcerer',
      isSpecialGrade: false,
      nextGradeLabel: `Grade 2 in ${14 - streak}d`,
    };
  }
  return {
    grade: 'GRADE 4',
    title: 'Grade 4 Sorcerer',
    isSpecialGrade: false,
    nextGradeLabel: `Grade 3 in ${7 - streak}d`,
  };
}