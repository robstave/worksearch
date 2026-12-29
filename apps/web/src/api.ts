const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000';

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || 'Request failed');
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json();
}

// Auth
export interface User {
  id: string;
  email: string;
  role: 'admin' | 'aiuser' | 'user';
  timezone: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<User>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  me: () => request<User>('/auth/me'),
  updateProfile: (data: { timezone?: string }) =>
    request<User>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export interface McpToken {
  id: string;
  name: string;
  permission: 'read' | 'write';
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export const mcpTokensApi = {
  list: () => request<McpToken[]>('/mcp-tokens'),
  create: (data: { name: string; permission: 'read' | 'write' }) =>
    request<McpToken & { token: string }>('/mcp-tokens', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  revoke: (id: string) => request<{ ok: true }>(`/mcp-tokens/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// Companies
export interface Company {
  id: string;
  name: string;
  website: string | null;
  notesMd: string;
  star: boolean;
  revisit: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CompanyApplicationStatus = Pick<Application, 'id' | 'jobTitle' | 'currentState' | 'appliedAt' | 'lastTransitionAt'>;

export interface CompanyListItem extends Company {
  tags: string[];
  applicationCount: number;
  applicationStatuses: CompanyApplicationStatus[];
}

export interface CompanyDetail extends Company {
  tags: string[];
  applications: (CompanyApplicationStatus & Pick<Application, 'hot' | 'hotDate' | 'matchScore'>)[];
}

export interface CompanyVisit {
  id: string;
  visitedAt: string;
  note: string | null;
  status: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const companiesApi = {
  list: (options?: { search?: string; tag?: string; filter?: 'star' | 'revisit' | 'all'; sort?: 'name' | 'applicationCount' | 'createdAt' | 'star' | 'revisit'; order?: 'asc' | 'desc'; page?: number; limit?: number }) => {
    const params = new URLSearchParams();
    if (options?.search) params.set('search', options.search);
    if (options?.tag) params.set('tag', options.tag);
    if (options?.filter) params.set('filter', options.filter);
    if (options?.sort) params.set('sort', options.sort);
    if (options?.order) params.set('order', options.order);
    if (options?.page) params.set('page', options.page.toString());
    if (options?.limit) params.set('limit', options.limit.toString());
    const query = params.toString();
    return request<PaginatedResponse<CompanyListItem>>(`/companies${query ? `?${query}` : ''}`);
  },
  get: (id: string) => request<CompanyDetail>(`/companies/${id}`),
  create: (data: { name: string; website?: string; notesMd?: string; star?: boolean; revisit?: boolean }) =>
    request<Omit<Company, 'updatedAt'>>('/companies', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { name?: string; website?: string; notesMd?: string; star?: boolean; revisit?: boolean }) =>
    request<Company>(`/companies/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/companies/${id}`, { method: 'DELETE' }),
  getVisits: (id: string) => request<CompanyVisit[]>(`/companies/${id}/visits`),
  createVisit: (id: string, data: { note?: string; status?: string }) =>
    request<CompanyVisit>(`/companies/${id}/visits`, { method: 'POST', body: JSON.stringify(data) }),
};

export type ResumeSummary = { id: string; key: string };
export type ResumeListItem = ResumeSummary & { applicationCount: number };
export type ResumeDraft = { key: string; text: string };
export type SavedResume = ResumeSummary & ResumeDraft & { revision: string };

export const resumesApi = {
  list: () => request<ResumeListItem[]>('/resumes'),
  get: (id: string) => request<SavedResume>(`/resumes/${id}`),
  create: (draft: ResumeDraft) => request<ResumeSummary>('/resumes', { method: 'POST', body: JSON.stringify(draft) }),
  update: (resume: SavedResume, applicationId?: string) =>
    request<ResumeSummary>(`/resumes/${resume.id}${applicationId ? '/applications/' + applicationId : ''}`, {
      method: 'PATCH', body: JSON.stringify({ key: resume.key, text: resume.text, revision: resume.revision }),
    }),
};

// Applications
export type AppState =
  | 'INTERESTED'
  | 'APPLIED'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'INTERVIEW_2'
  | 'INTERVIEW_3'
  | 'OFFER'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'REJECTED'
  | 'GHOSTED'
  | 'TRASH';

export type WorkLocationType = 'REMOTE' | 'ONSITE' | 'HYBRID' | 'CONTRACT';

export interface Application {
  matchScore?: number | null;
  matchStale?: boolean;
  id: string;
  company: { id: string; name: string };
  jobTitle: string;
  jobReqUrl: string | null;
  salaryRange: string | null;
  salaryRequirements?: string | null;
  currentState: AppState;
  workLocation: WorkLocationType | null;
  shady: boolean;
  longShot: boolean;
  securityClearance: boolean;
  hot: boolean;
  hotDate: string | null;
  tags: string[];
  lastTransitionAt: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationDetail extends Application {
  scoreNotesMd?: string | null;
  matchScoredAt?: string | null;
  otherNotesMd?: string;
  resumeId?: string | null;
  jobDescriptionMd: string;
  easyApply: boolean;
  coverLetter: boolean;
  hot: boolean;
  hotDate: string | null;
  transitions: {
    id: string;
    fromState: AppState | null;
    toState: AppState;
    transitionedAt: string;
    note: string | null;
  }[];
  events: {
    id: string;
    type: string;
    at: string;
    note: string | null;
  }[];
}

export const applicationsApi = {
  list: (options?: {
    state?: AppState;
    applicationId?: string;
    companyId?: string;
    search?: string;
    appliedDate?: string;
    sort?: 'updatedAt' | 'company' | 'appliedAt' | 'jobTitle' | 'state' | 'workLocation' | 'hot';
    order?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (options?.state) params.set('state', options.state);
    if (options?.applicationId) params.set('applicationId', options.applicationId);
    if (options?.companyId) params.set('companyId', options.companyId);
    if (options?.search) params.set('search', options.search);
    if (options?.appliedDate) params.set('appliedDate', options.appliedDate);
    if (options?.sort) params.set('sort', options.sort);
    if (options?.order) params.set('order', options.order);
    if (options?.page) params.set('page', options.page.toString());
    if (options?.limit) params.set('limit', options.limit.toString());
    const query = params.toString();
    return request<PaginatedResponse<Application>>(`/applications${query ? `?${query}` : ''}`);
  },
  get: (id: string) => request<ApplicationDetail>(`/applications/${id}`),
  create: (data: {
    companyId: string;
    jobTitle: string;
    jobReqUrl?: string;
    salaryRange?: string;
    salaryRequirements?: string;
    jobDescriptionMd?: string; otherNotesMd?: string;
    workLocation?: WorkLocationType;
    shady?: boolean;
    longShot?: boolean;
    securityClearance?: boolean;
    hot?: boolean;
    easyApply?: boolean;
    coverLetter?: boolean;
    initialState?: AppState;
    resumeId?: string | null;
    appliedAt?: string;
  }) => request<Application>('/applications', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { resumeId?: string | null; jobTitle?: string; jobReqUrl?: string | null; salaryRange?: string | null; salaryRequirements?: string | null; jobDescriptionMd?: string; otherNotesMd?: string; tags?: string[]; workLocation?: WorkLocationType; shady?: boolean; longShot?: boolean; securityClearance?: boolean; easyApply?: boolean; coverLetter?: boolean; hot?: boolean; appliedAt?: string }) =>
    request<Application>(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  move: (id: string, toState: AppState, options?: { note?: string; transitionedAt?: string }) =>
    request<{ applicationId: string; fromState: AppState; toState: AppState; transitionedAt: string }>(
      `/applications/${id}/move`,
      { method: 'POST', body: JSON.stringify({ toState, ...options }) }
    ),
  updateTransition: (applicationId: string, transitionId: string, data: { transitionedAt?: string; note?: string }) =>
    request<{ id: string; transitionedAt: string; note: string | null }>(
      `/applications/${applicationId}/transitions/${transitionId}`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),
  reset: (id: string) =>
    request<{ applicationId: string; currentState: AppState; remainingTransitions: number; deletedTransitions: number }>(
      `/applications/${id}/reset`,
      { method: 'POST' }
    ),
  delete: (id: string) => request<void>(`/applications/${id}`, { method: 'DELETE' }),
  getSankeyData: () => request<{
    nodes: Array<{ name: string }>;
    links: Array<{ source: number; target: number; value: number }>;
  }>('/applications/analytics/sankey'),
  getStats: () => request<{
    applied: number;
    interviewed: number;
    passedOn: number;
  }>('/applications/analytics/stats'),
  getTimeline: (days = 30) => request<{
    timeline: Array<{ date: string; count: number; companies: string[] }>;
  }>(`/applications/analytics/timeline?days=${days}`),
  getSwimlaneData: () => request<SwimlaneApp[]>('/applications/analytics/swimlane'),
  getWorkLocationDistribution: () => request<{
    items: Array<{ location: WorkLocationType | 'UNSPECIFIED'; count: number }>;
    total: number;
  }>('/applications/analytics/distribution/work-location'),
  getTagDistribution: (limit = 25) => request<{
    items: Array<{ tag: string; count: number }>;
    totalTags: number;
  }>(`/applications/analytics/distribution/tags?limit=${limit}`),
  getHotInterviews: () => request<{
    items: Array<{ id: string; company: string; jobTitle: string; appliedAt: string | null; hotDate: string | null }>;
    total: number;
  }>('/applications/analytics/distribution/hot-interviews'),
  cleanHot: () => request<{ cleaned: number }>('/applications/clean-hot', { method: 'POST' }),
  getBoardData: (options?: { limitPerState?: number }) => {
    const params = new URLSearchParams();
    if (options?.limitPerState) params.set('limitPerState', options.limitPerState.toString());
    const query = params.toString();
    return request<{
      limitPerState: number;
      columns: Record<AppState, { total: number; hasMore: boolean; items: Application[] }>;
    }>(`/applications/board${query ? `?${query}` : ''}`);
  },
};

export interface SwimlaneApp {
  id: string;
  company: string;
  jobTitle: string;
  appliedAt: string;
  currentState: AppState;
  transitions: {
    fromState: AppState | null;
    toState: AppState;
    date: string;
  }[];
}

// Job Boards
export interface JobBoard {
  id: string;
  name: string;
  starred: boolean;
  link: string | null;
  notesMd: string;
  createdAt: string;
  updatedAt: string;
}

export const jobBoardsApi = {
  list: (options?: { search?: string; sort?: 'name' | 'updatedAt' | 'starred'; order?: 'asc' | 'desc' }) => {
    const params = new URLSearchParams();
    if (options?.search) params.set('search', options.search);
    if (options?.sort) params.set('sort', options.sort);
    if (options?.order) params.set('order', options.order);
    const query = params.toString();
    return request<{ items: JobBoard[] }>(`/job-boards${query ? `?${query}` : ''}`);
  },
  get: (id: string) => request<JobBoard>(`/job-boards/${id}`),
  create: (data: { name: string; link?: string; notesMd?: string; starred?: boolean }) =>
    request<JobBoard>('/job-boards', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { name?: string; link?: string; notesMd?: string; starred?: boolean }) =>
    request<JobBoard>(`/job-boards/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/job-boards/${id}`, { method: 'DELETE' }),
};

export interface Note {
  id: string;
  name: string;
  value: string | null;
  notesMd: string;
  createdAt: string;
  updatedAt: string;
}

export const notesApi = {
  list: (options?: { search?: string; sort?: 'name' | 'updatedAt'; order?: 'asc' | 'desc' }) => {
    const params = new URLSearchParams();
    if (options?.search) params.set('search', options.search);
    if (options?.sort) params.set('sort', options.sort);
    if (options?.order) params.set('order', options.order);
    const query = params.toString();
    return request<{ items: Note[] }>(`/notes${query ? `?${query}` : ''}`);
  },
  get: (id: string) => request<Note>(`/notes/${id}`),
  create: (data: { name: string; value?: string; notesMd?: string }) =>
    request<Note>('/notes', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { name?: string; value?: string; notesMd?: string }) =>
    request<Note>(`/notes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/notes/${id}`, { method: 'DELETE' }),
};

// Admin (requires admin role)
export interface AdminUser {
  id: string;
  email: string;
  role: 'admin' | 'aiuser' | 'user';
  timezone: string;
  createdAt: string;
  updatedAt: string;
  companiesCount: number;
  applicationsCount: number;
  jobBoardsCount?: number;
}

// Events / Calendar
export type CalendarEventType =
  | 'SCREENING'
  | 'INTERVIEW'
  | 'TECH_SCREENING'
  | 'TODO'
  | 'MEETUP'
  | 'FOLLOWUP'
  | 'CALL'
  | 'DEADLINE'
  | 'NONE'
  | 'OTHER';

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  scheduledAt: string;
  notesMd: string;
  confirmed: boolean;
  companyId: string | null;
  applicationId: string | null;
  company: { id: string; name: string } | null;
  application: { id: string; jobTitle: string } | null;
  createdAt: string;
  updatedAt: string;
}

export const eventsApi = {
  list: (options?: { from?: string; to?: string; companyId?: string; applicationId?: string; type?: CalendarEventType }) => {
    const params = new URLSearchParams();
    if (options?.from) params.set('from', options.from);
    if (options?.to) params.set('to', options.to);
    if (options?.companyId) params.set('companyId', options.companyId);
    if (options?.applicationId) params.set('applicationId', options.applicationId);
    if (options?.type) params.set('type', options.type);
    const query = params.toString();
    return request<{ items: CalendarEvent[] }>(`/events${query ? `?${query}` : ''}`);
  },
  get: (id: string) => request<CalendarEvent>(`/events/${id}`),
  create: (data: {
    title: string;
    type?: CalendarEventType;
    scheduledAt: string;
    notesMd?: string;
    confirmed?: boolean;
    createFollowUp?: boolean;
    followUpAt?: string;
    companyId?: string;
    applicationId?: string;
  }) => request<CalendarEvent>('/events', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: {
    title?: string;
    type?: CalendarEventType;
    scheduledAt?: string;
    notesMd?: string;
    confirmed?: boolean;
    createFollowUp?: boolean;
    followUpAt?: string;
    companyId?: string;
    applicationId?: string;
  }) => request<CalendarEvent>(`/events/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/events/${id}`, { method: 'DELETE' }),
};

export const adminApi = {
  listUsers: () => request<AdminUser[]>('/admin/users'),
  getUser: (id: string) => request<AdminUser>(`/admin/users/${id}`),
  createUser: (data: { email: string; password: string; role?: 'admin' | 'aiuser' | 'user' }) =>
    request<AdminUser>('/admin/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id: string, data: { email?: string; role?: 'admin' | 'aiuser' | 'user'; timezone?: string }) =>
    request<AdminUser>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  setPassword: (id: string, password: string) =>
    request<{ message: string }>(`/admin/users/${id}/set-password`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  deleteUser: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}`, { method: 'DELETE' }),
  clearUserData: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}/clear-data`, { method: 'POST' }),
};

export type JobProfile = { jobProfileMd: string; revision: string };
export type MatchPreview = {
  token: string;
  inputs: Record<'resume' | 'jobDescriptionMd' | 'otherNotesMd' | 'jobProfileMd', string>;
};
const profilePath = '/auth/profile/job-profile';
export const matchApi = {
  profile: () => request<JobProfile>(profilePath),
  save: (data: JobProfile) => request<JobProfile>(profilePath, { method: 'PATCH', body: JSON.stringify(data) }),
  preview: (id: string) => request<MatchPreview>(`/applications/${id}/score/preview`, { method: 'POST' }),
  score: (id: string, data: MatchPreview) => request<Pick<ApplicationDetail, 'matchScore' | 'scoreNotesMd' | 'matchScoredAt'>>(
    `/applications/${id}/score`, { method: 'POST', body: JSON.stringify(data) }),
};

type InterviewDraft = { title: string; tags: string[]; storyMd: string; notesMd: string };
export type Interview = InterviewDraft & { id: string; createdAt: string; updatedAt: string };

export const interviewsApi = {
  list: ({ search, sort, order }: { search?: string; sort: 'name' | 'updatedAt'; order: 'asc' | 'desc' }) => {
    const query = new URLSearchParams({ sort, order });
    if (search) query.set('search', search);
    return request<{ items: Interview[] }>(`/interviews?${query}`);
  },
  get: (id: string) => request<Interview>(`/interviews/${id}`),
  create: (data: InterviewDraft) =>
    request<Interview>('/interviews', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<InterviewDraft>) =>
    request<Interview>(`/interviews/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<void>(`/interviews/${id}`, { method: 'DELETE' }),
};
