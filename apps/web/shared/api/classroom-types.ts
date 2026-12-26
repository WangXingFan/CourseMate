import type {
  AddStudentRequest as ContractAddStudentRequest,
  ClassroomStudentCredentialResponse as ContractStudentCredentialResponse,
  ClassroomStudentImportResponse as ContractStudentImportResult,
  ClassroomDataResponse,
  ClassroomListResponse,
  ClassroomMutationResponse,
  ClassroomResponse,
  CreateClassroomRequest as ContractCreateClassroomRequest,
  CreateClassroomStudentAccountResponse,
  CreateStudentAccountRequest as ContractCreateStudentAccountRequest,
  ImportClassroomStudentsRequest,
  CreateQuizRequest,
  GoalComparison,
  QuestionMapping,
  QuizComparisonResponse,
  QuizFieldResponse,
  StudentQuizQuestionResponse,
  QuizLessonListResponse,
  QuizLessonResponse,
  StudentListResponse,
  StudentResponse,
  UpdateClassroomRequest as ContractUpdateClassroomRequest,
} from "@deeix/api-contract";

export type ClassroomDTO = ClassroomResponse;
export type ClassroomListData = ClassroomListResponse;
export type ClassroomData = ClassroomDataResponse;
export type ClassroomMutationData = ClassroomMutationResponse;
export type ClassroomStudentDTO = StudentResponse;
export type ClassroomStudentListData = StudentListResponse;
export type CreateClassroomPayload = ContractCreateClassroomRequest;
export type UpdateClassroomPayload = ContractUpdateClassroomRequest;
export type AddClassroomStudentPayload = ContractAddStudentRequest;
export type CreateStudentAccountPayload = ContractCreateStudentAccountRequest;
export type CreateStudentAccountData = CreateClassroomStudentAccountResponse;
export type ImportStudentsPayload = ImportClassroomStudentsRequest;
export type StudentCredentialDTO = ContractStudentCredentialResponse;
export type StudentImportResultDTO = ContractStudentImportResult;
export type ClassroomQuizLessonDTO = QuizLessonResponse;
export type ClassroomQuizLessonListData = QuizLessonListResponse;

export type ClassroomQuizPhase = "pre_class" | "in_class" | "after_class";
export type ClassroomQuizStatus = "draft" | "open" | "closed";

export type ClassroomQuizQuestionDTO = {
  alignment?: QuestionMapping;
  formula: string;
  fields: QuizFieldResponse[];
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  lessonId: string;
  conceptId: string;
  conceptTitle: string;
  explanation: string;
};

export type ClassroomQuizDTO = {
  hasGoalBaseline?: boolean;
  startsAt: string | null;
  deadline: string | null;
  purpose: string;
  targetCount: number;
  id: string;
  title: string;
  sourceQuizId: string;
  phase: ClassroomQuizPhase;
  status: ClassroomQuizStatus;
  questions: ClassroomQuizQuestionDTO[];
  submissionCount: number;
  createdAt: string;
  openedAt: string | null;
  closedAt: string | null;
};

export type ClassroomQuizListData = {
  quizzes: ClassroomQuizDTO[];
};

export type ClassroomQuizData = {
  quiz: ClassroomQuizDTO;
};

export type CreateClassroomQuizPayload = CreateQuizRequest;

export type ClassroomQuizSubmissionDTO = {
  fieldAnswers: Record<string, Record<string, string>> | null;
  studentId: string;
  studentName: string;
  username: string;
  answers: number[];
  score: number;
  submittedAt: string;
};

export type ClassroomQuizQuestionStatisticsDTO = {
  formula: string;
  fields: QuizFieldResponse[];
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  optionCounts: number[];
  correctCount: number;
  conceptTitle: string;
  explanation: string;
};

export type ClassroomQuizReportDTO = {
  goalComparison?: GoalComparison;
  comparison: QuizComparisonResponse | null;
  quiz: ClassroomQuizDTO;
  students: ClassroomStudentDTO[];
  submissions: ClassroomQuizSubmissionDTO[];
  missing: ClassroomStudentDTO[];
  statistics: {
    studentCount: number;
    submissionCount: number;
    averageScore: number;
    questions: ClassroomQuizQuestionStatisticsDTO[];
  };
};

export type StudentClassroomQuizQuestionDTO = StudentQuizQuestionResponse;

export type StudentClassroomQuizDTO = {
 startsAt: string | null;
 deadline: string | null;
  purpose: string;
  sourceQuizId: string;
  fieldAnswers: Record<string, Record<string, string>> | null;
  id: string;
  title: string;
  phase: ClassroomQuizPhase;
  status: ClassroomQuizStatus | "scheduled";
  questions: StudentClassroomQuizQuestionDTO[];
  openedAt: string | null;
  submitted: boolean;
  score: number;
  answers: number[] | null;
};

export type StudentClassroomQuizListData = {
 serverTime: string;
  classroom: ClassroomDTO;
  quizzes: StudentClassroomQuizDTO[];
};

export type SubmitClassroomQuizPayload = {
  fieldAnswers: Record<string, Record<string, string>> | null;
  answers: number[];
};

export type SubmitClassroomQuizData = {
  score: number;
  total: number;
  submitted: boolean;
};
