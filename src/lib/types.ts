export type Difficulty = "Easy" | "Medium" | "Hard";

export type PracticeQuestion = {
  type: "MCQ" | "Short" | "Long";
  difficulty: Difficulty;
  question: string;
  options?: string[]; // for MCQ
  answer: string;
  explanation: string;
};

export type ImportantQuestion = {
  question: string;
  why_important: string;
  model_answer: string;
};

export type StudyNotes = {
  title: string;
  simple_explanation: string;
  detailed_notes_md: string; // markdown-ish (supports h2,h3,ul,ol,strong,mark)
  key_points: string[];
  concept_breakdown: { concept: string; steps: string[] }[];
  practice_questions: PracticeQuestion[];
  important_questions: ImportantQuestion[];
  summary_md: string;
  formulas_definitions: { term: string; meaning: string }[];
  keywords: string[];
};

export type GenerateInput = {
  text: string;
  classLevel: string;
  subject: string;
  language: "English" | "Hindi" | "Auto";
};
