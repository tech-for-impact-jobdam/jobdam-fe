// Generated from the public Dev Swagger, 2026-11-28. No user data.
type CoreServiceInputs = {
  connectOrgSeniors: {
    params?: Record<string, never>;
    query?: Record<string, never>;
  };
  seniorJobs: {
    params?: Record<string, never>;
    query?: { interestOnly?: boolean; limit?: number; cursor?: string };
    idempotencyKey?: string;
  };
  seniorJob: {
    params: { jobId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  addInterest: {
    params: { jobId: string };
    query?: Record<string, never>;
    body: Record<string, never>;
    idempotencyKey?: string;
  };
  removeInterest: {
    params: { jobId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  seniorSummary: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  seniorOffer: {
    responseDeadline?: string | null;
    params: { offerId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  respondOffer: {
    params: { offerId: string };
    query?: Record<string, never>;
    body:
      | { decision: "ACCEPT"; conditionsRead: true }
      | { decision: "REJECT"; rejectReason: string };
    idempotencyKey: string;
  };
  seniorConsents: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  saveConsents: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    body: { marketing: boolean };
    idempotencyKey?: string;
  };
  consentEvents: {
    params?: Record<string, never>;
    query?: { cursor?: string; limit?: number };
    idempotencyKey?: string;
  };
  businessMe: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  talents: {
    params?: Record<string, never>;
    query?: { cursor?: string; limit?: number; q?: string };
    idempotencyKey?: string;
  };
  talent: {
    params: { publicId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  createInquiry: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    body: {
      publicId?: string | null;
      supportRequested?: boolean;
      content: string;
      contactConsent: true;
    };
    idempotencyKey?: string;
  };
  orgMe: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  dashboard: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  orgSeniors: {
    params?: Record<string, never>;
    query?: {
      q?: string;
      participationType?: "TYPE_1" | "TYPE_2" | "TYPE_3";
      applicationStatus?:
        | "NOT_APPLIED"
        | "RECEIVED"
        | "SCREENING"
        | "SELECTED"
        | "WAITLISTED"
        | "REJECTED";
      assignmentStatus?: "UNASSIGNED" | "PENDING" | "CONFIRMED";
      profileState?: "COMPLETE" | "INCOMPLETE";
      limit?: number;
      cursor?: string;
    };
    idempotencyKey?: string;
  };
  orgSenior: {
    params: { seniorId: string };
    query: { section: "WORK_PROFILE" | "CONDITIONS" | "ADMIN" | "EVIDENCE" };
    idempotencyKey?: string;
  };
  saveSelection: {
    params: { seniorId: string };
    query?: Record<string, never>;
    body: {
      applicationStatus?:
        | "NOT_APPLIED"
        | "RECEIVED"
        | "SCREENING"
        | "SELECTED"
        | "WAITLISTED"
        | "REJECTED";
      eligibilityStatus?: "UNCHECKED" | "ELIGIBLE" | "INELIGIBLE";
    };
    idempotencyKey?: string;
  };
  orgJobs: {
    params?: Record<string, never>;
    query?: {
      q?: string;
      jobType?: "TYPE_1" | "TYPE_2" | "TYPE_3";
      hasVacancy?: boolean;
      cursor?: string;
      limit?: number;
    };
    idempotencyKey?: string;
  };
  orgJob: {
    params: { jobId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  createJob: {
    params?: Record<string, never>;
    query?: Record<string, never>;
    body: {
      title: string;
      jobCategory?: string | null;
      jobType: "TYPE_1" | "TYPE_2" | "TYPE_3";
      programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY";
      description?: string | null;
      regionId: string;
      postalCode?: string | null;
      address?: string | null;
      addressDetail?: string | null;
      workDays: Array<"MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN">;
      timeSlot?: "MORNING" | "AFTERNOON" | "EVENING" | null | null;
      workStartTime?: string | null;
      workEndTime?: string | null;
      monthlyHours?: number | null;
      scheduleNote?: string | null;
      payAmount?: number | null;
      payType?: "MONTHLY" | "HOURLY";
      payNote?: string | null;
      supportNote?: string | null;
      qualificationNote?: string | null;
      capacity: number;
      occupiedCount?: number;
      status?: "OPEN" | "CLOSED";
      requirements?: Array<{
        profileItemId: string;
        requirementLevel: "REQUIRED" | "PREFERRED";
        requiredLevel: number;
      }>;
    };
    idempotencyKey?: string;
  };
  saveJob: {
    params: { jobId: string };
    query?: Record<string, never>;
    body: {
      title?: string;
      jobCategory?: string | null;
      jobType?: "TYPE_1" | "TYPE_2" | "TYPE_3";
      programType?: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY";
      description?: string | null;
      regionId?: string;
      postalCode?: string | null;
      address?: string | null;
      addressDetail?: string | null;
      workDays?: Array<"MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN">;
      timeSlot?: "MORNING" | "AFTERNOON" | "EVENING" | null | null;
      workStartTime?: string | null;
      workEndTime?: string | null;
      monthlyHours?: number | null;
      scheduleNote?: string | null;
      payAmount?: number | null;
      payType?: "MONTHLY" | "HOURLY";
      payNote?: string | null;
      supportNote?: string | null;
      qualificationNote?: string | null;
      capacity?: number;
      occupiedCount?: number;
      status?: "OPEN" | "CLOSED";
      requirements?: Array<{
        profileItemId: string;
        requirementLevel: "REQUIRED" | "PREFERRED";
        requiredLevel: number;
      }>;
    };
    idempotencyKey?: string;
  };
  inquiries: {
    params?: Record<string, never>;
    query?: {
      status?: "RECEIVED" | "IN_PROGRESS" | "COMPLETED" | "CLOSED" | "DONE";
      limit?: number;
      cursor?: string;
    };
    idempotencyKey?: string;
  };
  inquiry: {
    params: { inquiryId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  saveInquiryMemo: {
    params: { inquiryId: string };
    query?: Record<string, never>;
    body: { memo: string | null };
    idempotencyKey?: string;
  };
  readInquiry: {
    params: { inquiryId: string };
    query?: Record<string, never>;
    idempotencyKey?: string;
  };
  transitionInquiry: {
    params: { inquiryId: string };
    query?: Record<string, never>;
    body: { status: "IN_PROGRESS" | "COMPLETED" | "CLOSED" };
    idempotencyKey?: string;
  };
};
type CoreServiceData = {
  connectOrgSeniors: {
    connected: boolean;
    updatedCount: number;
    participationTypeCounts: Record<"TYPE_1" | "TYPE_2" | "TYPE_3", number>;
    programTypeCounts: Record<
      "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY",
      number
    >;
    scoreSummary: { min: number; max: number; average: number } | null;
  };
  seniorJobs: {
    items: Array<{
      id: string;
      title: string;
      programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY";
      description: string | null;
      regionId: string;
      workDays: Array<"MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN">;
      timeSlot: "MORNING" | "AFTERNOON" | "EVENING" | null | null;
      remaining: number;
      regionLabel: string;
      interested: boolean;
    }>;
    nextCursor: string | null;
  };
  seniorJob: {
    title: string;
    jobCategory: string | null;
    programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY";
    description: string | null;
    regionId: string;
    postalCode: string | null;
    address: string | null;
    addressDetail: string | null;
    workDays: Array<"MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN">;
    timeSlot: "MORNING" | "AFTERNOON" | "EVENING" | null | null;
    workStartTime: string | null;
    workEndTime: string | null;
    monthlyHours: number | null;
    scheduleNote: string | null;
    payAmount: number | null;
    payType: "MONTHLY" | "HOURLY";
    payNote: string | null;
    supportNote: string | null;
    qualificationNote: string | null;
    capacity: number;
    occupiedCount: number;
    status: "DRAFT" | "OPEN" | "CLOSED";
    requirements: Array<{
      profileItemId: string;
      requirementLevel: "REQUIRED" | "PREFERRED";
      requiredLevel: number;
    }>;
    id: string;
    pending: number;
    confirmed: number;
    remaining: number;
    organizationId: string;
    createdAt: string;
    updatedAt: string;
    interested: boolean;
  };
  addInterest: { jobId: string; interested: true };
  removeInterest: null;
  seniorSummary: {
    homeState:
      | "CONFIRMED"
      | "OFFERED"
      | "WAITING_ASSIGNMENT"
      | "UNDER_REVIEW"
      | "PROFILE";
    displayName: string;
    applicationStatus:
      | "NOT_APPLIED"
      | "RECEIVED"
      | "SCREENING"
      | "SELECTED"
      | "WAITLISTED"
      | "REJECTED";
    assignmentStatus: "UNASSIGNED" | "PENDING" | "CONFIRMED";
    offer: {
      id: string;
      title: string;
      status: "PROPOSED" | "ACCEPTED";
      jobSnapshot: {
        id: string;
        title: string;
        description: string | null;
        address: string | null;
        addressDetail: string | null;
        workDays: Array<string>;
        workStartTime: string | null;
        workEndTime: string | null;
        payAmount: number | null;
        payType: "MONTHLY" | "HOURLY";
        payNote: string | null;
        supportNote: string | null;
      } | null;
    } | null;
  };
  seniorOffer: {
    responseDeadline?: string | null;
    id: string;
    jobId: string;
    status: "PROPOSED" | "ACCEPTED" | "REJECTED" | "CANCELED";
    proposedAt: string;
    respondedAt: string | null;
    proposalNote: string | null;
    rejectReason: string | null;
    jobSnapshot: {
      id: string;
      title: string;
      description: string | null;
      address: string | null;
      addressDetail: string | null;
      workDays: Array<string>;
      workStartTime: string | null;
      workEndTime: string | null;
      payAmount: number | null;
      payType: "MONTHLY" | "HOURLY";
      payNote: string | null;
      supportNote: string | null;
    } | null;
  };
  respondOffer: {
    offerId: string;
    status: "ACCEPTED" | "REJECTED";
    assignmentStatus: "CONFIRMED" | "UNASSIGNED";
    respondedAt: string;
  };
  seniorConsents: {
    consents: { terms: boolean; privacy: boolean; marketing: boolean };
  };
  saveConsents: { consents: { marketing: boolean }; changedAt: string };
  consentEvents: {
    items: Array<{
      purpose: "TERMS" | "PRIVACY" | "MARKETING" | "PUBLIC_PROFILE";
      granted: boolean;
      version: string;
      at: string;
    }>;
    nextCursor: string | null;
  };
  businessMe: {
    name: string;
    phone: string;
    companyName: string;
    email: string | null;
    consents: { terms: boolean; privacy: boolean; marketing: boolean };
  };
  talents: {
    items: Array<{
      publicId: string;
      careerSummary: string;
      skills: Array<string>;
      wishes: {
        tasks: Array<string>;
        regions: Array<string>;
        timeSlots: Array<string>;
      };
    }>;
    nextCursor: string | null;
  };
  talent: {
    publicId: string;
    careerSummary: string;
    skills: Array<string>;
    wishes: {
      tasks: Array<string>;
      regions: Array<string>;
      timeSlots: Array<string>;
    };
  };
  createInquiry: {
    id: string;
    inquiryType: "TARGETED" | "GENERAL";
    publicId: string | null;
    status: "RECEIVED";
    createdAt: string;
  };
  orgMe: {
    name: string;
    organizationName: string;
    consents: { terms: boolean; privacy: boolean; marketing: boolean };
  };
  dashboard: {
    organization: { name: string };
    assignments: {
      pending: number;
      confirmed: number;
      unassigned: number;
    } | null;
    jobs: { remaining: number };
    inquiries: {
      total: number;
      unread: number;
      received: number;
      inProgress: number;
      completed: number;
      closed: number;
    };
    recentOffers: Array<{
      name: string;
      status: "PROPOSED" | "ACCEPTED" | "REJECTED" | "CANCELED";
    }>;
  };
  orgSeniors: {
    items: Array<{
      seniorId: string;
      name: string;
      participationType: "TYPE_1" | "TYPE_2" | "TYPE_3" | null | null;
      experienceSummary: string;
      applicationStatus:
        | "NOT_APPLIED"
        | "RECEIVED"
        | "SCREENING"
        | "SELECTED"
        | "WAITLISTED"
        | "REJECTED";
      profileState: "COMPLETE" | "INCOMPLETE";
      assignmentStatus: "UNASSIGNED" | "PENDING" | "CONFIRMED";
    }>;
    nextCursor: string | null;
  };
  orgSenior:
    | {
        seniorId: string;
        name: string;
        participationType: "TYPE_1" | "TYPE_2" | "TYPE_3" | null | null;
        section: "WORK_PROFILE";
        experiences: Array<{
          experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
          title: string;
          description: string | null;
          skills: string;
        }>;
        regionAny: boolean;
        regionIds: Array<string>;
        preferredTaskNote: string | null;
        interestedJobIds: Array<string>;
      }
    | {
        seniorId: string;
        section: "CONDITIONS";
        answers: Array<{
          profileItemId: string;
          level: number;
          textValue: string | null;
          source: "SELF" | "INTERVIEW" | "AI" | "ORG" | "IMPORT";
        }>;
      }
    | {
        seniorId: string;
        name: string;
        participationType: "TYPE_1" | "TYPE_2" | "TYPE_3" | null | null;
        section: "ADMIN";
        seniorSelection?: number | null;
        programType:
          "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY" | null | null;
        applicationStatus:
          | "NOT_APPLIED"
          | "RECEIVED"
          | "SCREENING"
          | "SELECTED"
          | "WAITLISTED"
          | "REJECTED";
        eligibilityStatus: "UNCHECKED" | "ELIGIBLE" | "INELIGIBLE";
      }
    | {
        documents: Array<{
          experienceId: string;
          experienceType: "CAREER" | "LIFE" | "EDUCATION" | "LICENSE";
          title: string;
          source: "SELF" | "INTERVIEW" | "OCR" | "ORG" | "IMPORT";
        }>;
        sources: Array<
          | {
              experienceId: string;
              source: "SELF" | "INTERVIEW" | "OCR" | "ORG" | "IMPORT";
            }
          | {
              profileItemId: string;
              source: "SELF" | "INTERVIEW" | "AI" | "ORG" | "IMPORT";
            }
        >;
      };
  saveSelection: {
    seniorId: string;
    applicationStatus:
      | "NOT_APPLIED"
      | "RECEIVED"
      | "SCREENING"
      | "SELECTED"
      | "WAITLISTED"
      | "REJECTED";
    eligibilityStatus: "UNCHECKED" | "ELIGIBLE" | "INELIGIBLE";
  };
  orgJobs: {
    items: Array<{
      id: string;
      title: string;
      jobCategory: string | null;
      jobType: "TYPE_1" | "TYPE_2" | "TYPE_3" | null | null;
      programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY";
      regionId: string;
      workDays: Array<"MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN">;
      timeSlot: "MORNING" | "AFTERNOON" | "EVENING" | null | null;
      status: "DRAFT" | "OPEN" | "CLOSED";
      capacity: number;
      occupiedCount: number;
      pending: number;
      confirmed: number;
      remaining: number;
    }>;
    nextCursor: string | null;
  };
  orgJob: {
    title: string;
    jobCategory: string | null;
    jobType: "TYPE_1" | "TYPE_2" | "TYPE_3" | null | null;
    programType: "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY";
    description: string | null;
    regionId: string;
    postalCode: string | null;
    address: string | null;
    addressDetail: string | null;
    workDays: Array<"MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN">;
    timeSlot: "MORNING" | "AFTERNOON" | "EVENING" | null | null;
    workStartTime: string | null;
    workEndTime: string | null;
    monthlyHours: number | null;
    scheduleNote: string | null;
    payAmount: number | null;
    payType: "MONTHLY" | "HOURLY";
    payNote: string | null;
    supportNote: string | null;
    qualificationNote: string | null;
    capacity: number;
    occupiedCount: number;
    status: "DRAFT" | "OPEN" | "CLOSED";
    requirements: Array<{
      profileItemId: string;
      requirementLevel: "REQUIRED" | "PREFERRED";
      requiredLevel: number;
    }>;
    id: string;
    pending: number;
    confirmed: number;
    remaining: number;
    organizationId: string;
    createdAt: string;
    updatedAt: string;
  };
  createJob: {
    id: string;
    status: "DRAFT" | "OPEN" | "CLOSED";
    remaining: number;
  };
  saveJob: {
    id: string;
    status: "DRAFT" | "OPEN" | "CLOSED";
    remaining: number;
  };
  inquiries: {
    counts: {
      total: number;
      received: number;
      inProgress: number;
      completed: number;
      closed: number;
    };
    items: Array<{
      id: string;
      companyName: string;
      seniorProfileId: string | null;
      status: "RECEIVED" | "IN_PROGRESS" | "COMPLETED" | "CLOSED";
      readAt: string | null;
      createdAt: string;
    }>;
    nextCursor: string | null;
  };
  inquiry: {
    id: string;
    companyName: string;
    seniorProfileId: string | null;
    status: "RECEIVED" | "IN_PROGRESS" | "COMPLETED" | "CLOSED";
    readAt: string | null;
    createdAt: string;
    businessProfileId: string;
    organizationId: string | null;
    contactName: string;
    contactPhone: string;
    contactEmail: string | null;
    supportRequested: boolean;
    content: string;
    readBy: string | null;
    memo: string | null;
    updatedAt: string;
  };
  saveInquiryMemo: { id: string; memo: string | null; updatedAt: string };
  readInquiry: null;
  transitionInquiry: {
    id: string;
    status: "RECEIVED" | "IN_PROGRESS" | "COMPLETED" | "CLOSED";
    updatedAt: string;
  };
};
export type ServiceOperation = keyof ServiceData;
export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { status: number; code: string; message: string } };

import type {
  ProfileInputs,
  ProfileData,
  AiInputs,
  AiData,
} from "./profile-contracts";
export type ServiceInputs = CoreServiceInputs &
  ProfileInputs &
  AiInputs &
  MatchingInputs;
export type ServiceData = CoreServiceData & ProfileData & AiData & MatchingData;

import type { MatchingInputs, MatchingData } from "./matching-contracts";
