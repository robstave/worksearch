import type { ApplicationDetail, WorkLocationType } from '@/api';
import { getApplicationDateValue, getLocalDateValue } from '@/lib/applicationDate';

export function makeDraft(app: ApplicationDetail | null, companyId = '') {
  return {
    resumeId: app?.resumeId ?? '',
    companyId: app?.company.id ?? companyId,
    jobTitle: app?.jobTitle ?? '',
    jobReqUrl: app?.jobReqUrl ?? '',
    salaryRange: app?.salaryRange ?? '',
    salaryRequirements: app?.salaryRequirements ?? '',
    workLocation: (app ? app.workLocation || '' : 'HYBRID') as WorkLocationType | '',
    easyApply: !!app?.easyApply,
    coverLetter: !!app?.coverLetter,
    hot: !!app?.hot,
    shady: !!app?.shady,
    longShot: !!app?.longShot,
    securityClearance: !!app?.securityClearance,
    appliedAt: app?.appliedAt ? getApplicationDateValue(app.appliedAt) : getLocalDateValue(),
    otherNotes: app?.otherNotesMd ?? '',
    description: app?.jobDescriptionMd ?? '',
    tags: app?.tags ?? [],
  };
}

export type ApplicationDraft = ReturnType<typeof makeDraft>;

export function getJobPostingHref(value: string) {
  const url = value.trim();
  const hasBareHostname = /^[^\s/:?#]+\.[^\s/:?#]+(?=[:/?#]|$)/.test(url);
  try {
    const parsed = new URL(hasBareHostname ? `https://${url}` : url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}
