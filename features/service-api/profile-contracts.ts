// PR #17 contract at 308e9fa, 2026-11-29. Server-returned IDs and levels stay unchanged.
export type ProfileInputs = {
  profileQuestions: Record<string, never>;
  profileRegions: Record<string, never>;
  seniorProfile: Record<string, never>;
  saveBasicInfo: {
    body: {
      name?: string;
      birthDate?: string | null;
      postalCode?: string | null;
      address?: string | null;
      addressDetail?: string | null;
      emergencyContactRelation?: string | null;
      emergencyContactPhone?: string | null;
      educationLevel?:
        | "ELEMENTARY"
        | "MIDDLE"
        | "HIGH"
        | "COLLEGE"
        | "UNIVERSITY"
        | "GRADUATE"
        | null;
      householdType?:
        | "ALONE"
        | "COUPLE"
        | "WITH_DEPENDENT_FAMILY"
        | "WITH_EARNING_FAMILY"
        | "OTHER"
        | null;
      programType?: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY" | null;
      hasPriorParticipation?: boolean | null;
      priorParticipationNote?: string | null;
      availableFrom?: string | null;
      preferredTaskNote?: string | null;
      avoidedTaskNote?: string | null;
    };
  };
  saveProfileConsents: {
    body: {
      aiProcessing?: boolean;
      optionalInfo?: boolean;
      adminInfo?: boolean;
      publicProfile?: boolean;
    };
  };
  saveProfileRegions: {
    body: { regionAny: boolean; regionIds: Array<string> };
  };
  saveProfileAnswers: {
    body: {
      answers: Array<{
        itemCode: string;
        level: number;
        textValue?: string | null;
        source?: "SELF" | "INTERVIEW" | "AI";
      }>;
    };
  };
  interviewState: Record<string, never>;
  createInterview: {
    body: {
      questionCode: "ROLE" | "STORY" | "TASKS";
      inputMode: "TEXT" | "VOICE";
      rawText: string;
    };
  };
  experiences: { query?: { type?: string } };
  createExperiences: {
    body: {
      experiences: Array<{
        experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
        title: string;
        organizationName?: string | null;
        periodRange?: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
        acquiredYear?: number | null;
        periodNote?: string | null;
        description?: string | null;
        skills?: string | null;
        categoryItemCode?:
          | "PREF_TASK_CARE"
          | "PREF_TASK_EDUCATION"
          | "PREF_TASK_GUIDE"
          | "PREF_TASK_MEAL"
          | "PREF_TASK_CLEANING"
          | "PREF_TASK_CRAFT"
          | "PREF_TASK_DELIVERY"
          | null;
        fileKey?: string | null;
        source?: "SELF" | "INTERVIEW" | "OCR";
        interviewId?: string | null;
      }>;
    };
  };
  saveExperience: {
    params: { id: string };
    body: {
      fileKey?: string | null;
      title?: string;
      organizationName?: string | null;
      periodRange?: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
      acquiredYear?: number | null;
      periodNote?: string | null;
      description?: string | null;
      skills?: string | null;
      categoryItemCode?:
        | "PREF_TASK_CARE"
        | "PREF_TASK_EDUCATION"
        | "PREF_TASK_GUIDE"
        | "PREF_TASK_MEAL"
        | "PREF_TASK_CLEANING"
        | "PREF_TASK_CRAFT"
        | "PREF_TASK_DELIVERY"
        | null;
    };
  };
  deleteExperience: { params: { id: string } };
};
export type ProfileData = {
  profileQuestions: {
    fields: Array<{
      code: string;
      name: string;
      category: string;
      isRequired: boolean;
      questions: Array<{
        questionCode: string;
        responseType: "YES_NO" | "SCALE_3" | "SINGLE_CHOICE" | "MULTI_CHOICE";
        items: Array<{
          code: string;
          label: string;
          hasText: boolean;
          options: Array<{ level: number; label: string }>;
        }>;
      }>;
    }>;
  };
  profileRegions: {
    regions: Array<{ id: string; sido: string; sigungu: string; dong: string }>;
  };
  seniorProfile: {
    profileId: string | null;
    basicInfo: {
      name: string | null;
      birthDate: string | null;
      postalCode: string | null;
      address: string | null;
      addressDetail: string | null;
      emergencyContactRelation: string | null;
      emergencyContactPhone: string | null;
      educationLevel:
        | "ELEMENTARY"
        | "MIDDLE"
        | "HIGH"
        | "COLLEGE"
        | "UNIVERSITY"
        | "GRADUATE"
        | null;
      householdType:
        | "ALONE"
        | "COUPLE"
        | "WITH_DEPENDENT_FAMILY"
        | "WITH_EARNING_FAMILY"
        | "OTHER"
        | null;
      programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY" | null;
      hasPriorParticipation: boolean | null;
      priorParticipationNote: string | null;
      availableFrom: string | null;
      preferredTaskNote: string | null;
      avoidedTaskNote: string | null;
      phone: string;
    };
    consents: {
      aiProcessing: { agreed: boolean; agreedAt: string | null };
      optionalInfo: { agreed: boolean; agreedAt: string | null };
      adminInfo: { agreed: boolean; agreedAt: string | null };
      publicProfile: { agreed: boolean; agreedAt: string | null };
    };
    workRegion: { regionAny: boolean; regionIds: Array<string> };
    answers: Array<{
      itemCode: string;
      level: number;
      textValue: string | null;
      source: "SELF" | "INTERVIEW" | "AI" | "ORG" | "IMPORT";
      updatedAt: string;
    }>;
    experiences: Array<{
      id: string;
      experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
      title: string;
      organizationName: string | null;
      periodRange: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
      acquiredYear: number | null;
      periodNote: string | null;
      description: string | null;
      skills: string | null;
      categoryItemCode: string | null;
      hasFile: boolean;
      source: "SELF" | "INTERVIEW" | "OCR" | "ORG" | "IMPORT";
      interviewId: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  saveBasicInfo: {
    profileId: string;
    basicInfo: {
      name: string | null;
      birthDate: string | null;
      postalCode: string | null;
      address: string | null;
      addressDetail: string | null;
      emergencyContactRelation: string | null;
      emergencyContactPhone: string | null;
      educationLevel:
        | "ELEMENTARY"
        | "MIDDLE"
        | "HIGH"
        | "COLLEGE"
        | "UNIVERSITY"
        | "GRADUATE"
        | null;
      householdType:
        | "ALONE"
        | "COUPLE"
        | "WITH_DEPENDENT_FAMILY"
        | "WITH_EARNING_FAMILY"
        | "OTHER"
        | null;
      programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY" | null;
      hasPriorParticipation: boolean | null;
      priorParticipationNote: string | null;
      availableFrom: string | null;
      preferredTaskNote: string | null;
      avoidedTaskNote: string | null;
      phone: string;
    };
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  saveProfileConsents: {
    consents: {
      aiProcessing: { agreed: boolean; agreedAt: string | null };
      optionalInfo: { agreed: boolean; agreedAt: string | null };
      adminInfo: { agreed: boolean; agreedAt: string | null };
      publicProfile: { agreed: boolean; agreedAt: string | null };
    };
  };
  saveProfileRegions: {
    workRegion: { regionAny: boolean; regionIds: Array<string> };
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  saveProfileAnswers: {
    savedCount: number;
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  interviewState: {
    hasName: boolean;
    aiConsent: boolean;
    speakingQuestions: Array<{
      questionCode: "ROLE" | "STORY" | "TASKS";
      answered: boolean;
      interviewId: string | null;
      extractStatus: "PENDING" | "DONE" | "FAILED" | null;
    }>;
    nextQuestionCode: string | null;
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  createInterview: {
    id: string;
    questionCode: "ROLE" | "STORY" | "TASKS";
    inputMode: "TEXT" | "VOICE";
    extractStatus: "PENDING" | "DONE" | "FAILED";
    createdAt: string;
  };
  experiences: {
    experiences: Array<{
      id: string;
      experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
      title: string;
      organizationName: string | null;
      periodRange: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
      acquiredYear: number | null;
      periodNote: string | null;
      description: string | null;
      skills: string | null;
      categoryItemCode: string | null;
      hasFile: boolean;
      source: "SELF" | "INTERVIEW" | "OCR" | "ORG" | "IMPORT";
      interviewId: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
  };
  createExperiences: {
    experiences: Array<{
      id: string;
      experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
      title: string;
      organizationName: string | null;
      periodRange: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
      acquiredYear: number | null;
      periodNote: string | null;
      description: string | null;
      skills: string | null;
      categoryItemCode: string | null;
      hasFile: boolean;
      source: "SELF" | "INTERVIEW" | "OCR" | "ORG" | "IMPORT";
      interviewId: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  saveExperience: {
    experience: {
      id: string;
      experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
      title: string;
      organizationName: string | null;
      periodRange: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
      acquiredYear: number | null;
      periodNote: string | null;
      description: string | null;
      skills: string | null;
      categoryItemCode: string | null;
      hasFile: boolean;
      source: "SELF" | "INTERVIEW" | "OCR" | "ORG" | "IMPORT";
      interviewId: string | null;
      createdAt: string;
      updatedAt: string;
    };
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
  deleteExperience: {
    completeness: {
      isComplete: boolean;
      /** Optional until the updated BE contract is deployed. Never calculate these in FE. */
      percent?: number;
      requiredCount?: number;
      completedCount?: number;
      missingBasicInfo: Array<"birthDate" | "address" | "programType">;
      missingFields: Array<string>;
    };
  };
};

export type SpeakingCode = "ROLE" | "STORY" | "TASKS";
export type ExperienceCandidate = {
  experienceType: "CAREER" | "LIFE";
  title: string;
  organizationName: string | null;
  periodRange: "UNDER_3Y" | "3_TO_10Y" | "OVER_10Y" | null;
  description: string | null;
  skills: string | null;
  categoryItemCode: ProfileInputs["createExperiences"]["body"]["experiences"][number]["categoryItemCode"];
  interviewId: string;
};
export type AnswerCandidate = {
  itemCode: string;
  level: 1;
  textValue: null;
  interviewId: string;
};
export type OcrResult = {
  status: "DONE" | "FAILED" | "SKIPPED";
  candidate: {
    experienceType: "LICENSE" | "EDUCATION" | "CAREER";
    title: string | null;
    organizationName: string | null;
    acquiredYear: number | null;
    periodNote: string | null;
  } | null;
  lowConfidenceFields: Array<
    "title" | "organizationName" | "acquiredYear" | "periodNote"
  >;
  rawText: string | null;
};
export type EvidenceUpload = {
  fileKey: string;
  expiresAt: string;
  ocr: OcrResult;
};
export type AiInputs = {
  interviewFollowUp: {
    body: {
      questionCode: SpeakingCode;
      turns: Array<{ question: string; answer: string }>;
    };
  };
  extractInterviews: { body: { interviewIds?: string[] } };
  retryEvidenceOcr: { params: { fileKey: string } };
};
export type AiData = {
  interviewFollowUp: { followUpQuestion: string | null };
  extractInterviews: {
    interviews: Array<{ id: string; extractStatus: "DONE" }>;
    candidates: {
      experiences: ExperienceCandidate[];
      answers: AnswerCandidate[];
    };
  };
  retryEvidenceOcr: { ocr: OcrResult };
};
