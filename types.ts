
export type View =
  | 'Dashboard' | 'Email Inbox' | 'Prospects' | 'Campaigns'
  | 'Lead Generation' | 'Products' | 'Analytics' | 'Live Call'
  | 'Integrations' | 'Settings' | 'Workflows' | 'Playbooks' | 'AI Generator' | 'Training Center'
  | 'Team Performance'
  | 'Settings - Team' | 'Settings - AI Provider' | 'Settings - Roles' | 'Settings - Billing' | 'Settings - Certificates' | 'Settings - Appearance' | 'Settings - Email' | 'Settings - System' | 'Settings - Approvals';

export type UserRole = 'Super Admin' | 'Admin' | 'Super Manager' | 'Manager' | 'Member';

export interface SystemSettings {
    systemName: string;
    logoUrl: string | null;
    standardTitles?: string[];
    allowSignup: boolean; 
    defaultLayout?: 'left' | 'top' | 'right' | 'bottom';
    isSidebarCollapsedDefault?: boolean;
}

export interface EmailServerConfig {
    provider: 'gmail' | 'outlook' | 'office365' | 'custom' | 'simulation';
    incomingProtocol?: 'imap' | 'pop3';
    imapHost: string;
    imapPort: number;
    popHost?: string;
    popPort?: number;
    smtpHost: string;
    smtpPort: number;
    username: string;
    password?: string; // Optional for UI security (masked)
    useSSL: boolean; // Legacy support
    security: 'none' | 'ssl' | 'tls';
}

export interface EmailSettings {
    server: EmailServerConfig;
    syncFrequency: 'realtime' | '5min' | '15min' | '1hour' | 'manual';
    autoBcc?: string;
    replyTo?: string;
    senderName?: string;
    dailyLimit?: number;
    isConnected: boolean;
    lastSync: string | null;
    aiFeaturesEnabled?: boolean;
    // Client Interface Settings
    clientType?: 'builtin' | 'external';
    webmailUrl?: string;
}

export interface LinkedInSettings {
    isConnected: boolean;
    username?: string;
    automationEnabled: boolean;
    connectedAt?: string;
    connectionMethod?: 'oauth' | 'cookie';
    clientId?: string;
    clientSecret?: string;
    redirectUri?: string;
    sessionCookie?: string;
    profileUrl?: string;
    connectionCount?: number;
    lastSyncedAt?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarColor: string;
  initials: string;
  avatarUrl?: string;
  trainingProgress?: { [resourceId: string]: 'completed' };
  isMentor?: boolean;
  isSeekingMentorship?: boolean;
  // Organizational Fields
  title?: string;
  department?: string;
  reportsToId?: string;
  phone?: string;
  // Connections
  emailSettings?: EmailSettings;
  linkedinSettings?: LinkedInSettings;
}

export interface ProfileUpdateRequest {
    id: string;
    userId: string;
    requesterName: string;
    currentValues: Partial<User>;
    requestedChanges: Partial<User>;
    status: 'Pending' | 'Approved' | 'Rejected';
    requestDate: string;
}

export type ChannelType = 'Email' | 'LinkedIn' | 'Call' | 'SMS' | 'Task';

export interface EmailSignature {
    id: string;
    name: string;
    content: string;
    isDefault?: boolean; // Legacy support
    useForNew?: boolean;
    useForReply?: boolean;
}

export interface Template {
    id: string;
    type: ChannelType;
    name: string;
    subject?: string;
    body: string;
    category?: string;
}

export type ProspectStatus = 'New' | 'Contacted' | 'Engaged' | 'Meeting' | 'Closed';
export type ConfidenceScore = 'High' | 'Medium' | 'Low';

export interface ContactHistoryItem {
    date: string;
    type: 'Email' | 'Call' | 'Meeting' | 'Live Call Practice';
    outcome: string;
    aiInsight: string;
    duration?: string;
    title?: string;
    summary?: string;
    transcript?: string;
}

export interface Note {
  id: string;
  content: string;
  createdAt: string; // ISO string
  authorId: string;
  authorName: string;
}

export interface Prospect {
    id: string;
    name: string;
    initials: string;
    avatarColor: string;
    company: string;
    email: string;
    phone?: string;
    title?: string;
    status: ProspectStatus;
    lastContact: string;
    lastContactDate: Date;
    tags: string[];
    dealIds?: string[];
    isEnriched: boolean;
    confidenceScore: ConfidenceScore;
    decisionAuthorityScore?: number;
    companyDetails?: {
        industry: string;
        revenue: string;
        employeeCount: string;
        description?: string;
    };
    contactHistory?: ContactHistoryItem[];
    notes?: Note[];
    linkedInUrl?: string;
    recentNews?: string[];
    aiAnalysis?: {
        communicationStyle: string;
        motivations: string[];
        painPoints: string[];
    };
    groundingSources?: any[];
    source?: string;
    assigneeId?: string;
}

export interface ResearchResult {
    id: string;
    companyName: string;
    industry: string;
    hqAddress: string;
    employeeCount: string;
    companySize: string;
    annualRevenue: string;
    website: string;
    mainPhone: string;
    yearFounded: number;
    executiveName: string;
    executivePosition: string;
    executiveEmail: string;
    directPhone: string;
    linkedInProfile: string;
    dataConfidenceScore: number;
    recommendedProducts?: string[];
    talkingPoints?: string[];
    personalizedEmail?: string;
    linkedinMessage1?: string;
    linkedinMessage2?: string;
    linkedinMessage3?: string;
    isGeneratingOutreach?: boolean;
    isOutreachGenerated?: boolean;
    outreachSources?: any[];
}


export interface Email {
    id: string;
    from: string;
    to: string;
    cc?: string;
    bcc?: string;
    subject: string;
    preview: string;
    body: string;
    time: string;
    fullTime: string;
    read: boolean;
    hasAttachment: boolean;
    isImportant: boolean;
    threadCount: number;
    status: 'sent' | 'delivered' | 'opened' | 'replied';
    tracking: {
        opened: boolean;
        clicked: boolean;
        replied: boolean;
    };
    avatarColor: string;
    initials: string;
    folder: 'Inbox' | 'Sent' | 'Drafts' | 'Trash';
    isNew?: boolean;
}

export interface NewProspectData {
    name: string;
    company: string;
    email: string;
    phone?: string;
    title?: string;
    status: ProspectStatus;
    tags: string[];
    source?: string;
}

export interface ProspectList {
    id: string;
    name: string;
    prospectIds: string[];
    createdAt: string;
}

export type DealStatus = 'Proposal' | 'Negotiating' | 'Won' | 'Lost';

export interface DealLineItem {
    id: string;
    productId: string;
    name: string;
    basePrice: number;
    commissionRate: number;
    billingType: 'Monthly' | 'One-time';
    negotiatedCommissionRate?: number;
    discountRate?: number;
}
  
export interface Deal {
    id: string;
    prospectId: string;
    name: string;
    status: DealStatus;
    lineItems: DealLineItem[];
    createdAt: Date;
    updatedAt: Date;
}

export interface Product {
    id: string;
    tier: string;
    name: string;
    description: string[];
    billingType: 'Monthly' | 'One-time';
    basePrice: number;
    commissionRate: number;
    negotiatedCommissionRate: number;
    discountRate: number;
}

export type SettingsTab = 'profile' | 'security' | 'account' | 'team' | 'appearance' | 'billing' | 'notifications' | 'ai-provider' | 'roles' | 'certificates' | 'connections' | 'system' | 'approvals' | 'email';
export type AIProvider = 'gemini' | 'openai' | 'anthropic' | 'grok' | 'mistral' | 'glm' | 'custom' | 'mock';

export interface CustomAIConfig {
    baseUrl: string;
    modelName: string;
    apiKey: string;
}

export interface AIConnectionResult {
    success: boolean;
    message: string;
    latencyMs?: number;
    modelUsed?: string;
    usage?: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
    };
}

export type ApiKeys = { 
    [key in AIProvider]?: string; 
} & { 
    customConfig?: CustomAIConfig;
    models?: { [key in AIProvider]?: string };
};

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

export interface PermissionAction {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type RolePermissions = {
  [key in UserRole]: {
    [key in View]?: Partial<PermissionAction>;
  };
};

export interface CampaignStep {
    id: string;
    type: ChannelType;
    delayDays: number;
    templateId?: string; // For single emails
    message?: string; // For LinkedIn/Tasks
    
    // For A/B testing emails
    isABTest?: boolean;
    templateIdA?: string;
    templateIdB?: string;
    analytics?: {
        sentA: number;
        opensA: number;
        clicksA: number;
        sentB: number;
        opensB: number;
        clicksB: number;
    };
}


export interface Campaign {
    id: string;
    name: string;
    status: 'Active' | 'Draft' | 'Completed';
    sent: number;
    opens: number;
    clicks: number;
    replies: number;
    conversions: number;
    createdDate: string;
    steps: CampaignStep[];
    prospectIds: string[];
    prospectListIds: string[];
    assignedAgentIds?: string[];
    // Settings
    schedule?: {
        timezone: string;
        days: string[]; // ['Mon', 'Tue', ...]
        startTime: string; // "09:00"
        endTime: string; // "17:00"
        useProspectTimezone?: boolean; // NEW: Send based on prospect's local time
    };
    config?: {
        dailyLimit: number;
        stopOnReply: boolean;
        trackOpens: boolean;
        trackClicks: boolean;
        sendPattern?: 'bulk' | 'distributed'; // NEW: How to distribute sends
    };
}

export interface Playbook {
  id: string;
  title: string;
  category: string;
  description: string;
  content: string;
}

export interface TranscriptEntry {
    speaker: 'user' | 'ai';
    text: string;
    isPartial?: boolean;
}

export type WorkflowStepAction = 
  | { type: 'sendTemplate'; templateId: string }
  | { type: 'sendAIEmail'; tone: string; purpose: string; keyPoints?: string }
  | { type: 'createTask'; taskDescription: string }
  | { type: 'wait'; days: number };

export interface ActionStep {
    id: string;
    type: 'action';
    action: WorkflowStepAction;
}

export interface ConditionStep {
    id: string;
    type: 'condition';
    condition: {
        description: string;
    };
    ifPath: WorkflowStep[];
    elsePath: WorkflowStep[];
}

export type WorkflowStep = ActionStep | ConditionStep;


export interface Workflow {
  id: string;
  name: string;
  trigger: {
    type: 'statusChange';
    status: ProspectStatus;
  };
  steps: WorkflowStep[];
}

export interface QuizQuestion {
    question: string;
    options: string[];
    type: 'single' | 'multiple';
    correctAnswers: number[];
}

export interface QuizContent {
    questions: QuizQuestion[];
}

export type TrainingResourceType = 
  | 'video' 
  | 'article' 
  | 'quiz' 
  | 'pdf' 
  | 'word' 
  | 'presentation' 
  | 'excel' 
  | 'audio' 
  | 'image' 
  | 'html' 
  | 'link' 
  | 'archive';

export interface TrainingResource {
    id: string;
    type: TrainingResourceType;
    title: string;
    duration?: string;
    content: string | QuizContent;
    relatedPlaybookIds?: string[];
    isCompleted?: boolean;
    pages?: number;
    slides?: number;
    fileSize?: string;
    fileName?: string;
    thumbnailUrl?: string;
}

export type TrainingModuleDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface Course {
  id: string;
  title: string;
  description: string;
  category?: string;
  thumbnailUrl?: string;
}

export interface TrainingModule {
    id: string;
    title: string;
    description: string;
    resources: TrainingResource[];
    parentId?: string;
    courseId?: string;
    duration?: string;
    difficulty?: TrainingModuleDifficulty;
    prerequisites?: string[];
    tags?: string[];
    isTemplate?: boolean;
    version: number;
    lastUpdatedAt: string;
    availability?: {
        from?: string;
        until?: string;
    };
    order?: number;
    moduleType?: 'section' | 'lesson';
}

export interface CertificateSettings {
    proctorName: string;
    organizationName: string;
    issueDate: string;
    certificateId: string;
    customMessage: string;
    includeSignature: boolean;
    logoUrl: string | null;
    logoPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top-center' | 'bottom-center';
    logoSize: 'small' | 'medium' | 'large';
    signatureUrl: string | null;
    primaryColor?: string;
    fontTheme?: 'serif' | 'sans' | 'mono';
}

export interface DiscussionReply {
  id: string;
  authorId: string;
  timestamp: string;
  content: string;
}

export interface DiscussionThread {
  id: string;
  moduleId: string;
  title: string;
  authorId: string;
  timestamp: string;
  content: string;
  replies: DiscussionReply[];
  isNew?: boolean;
}

export interface GroupMessage {
    id:string;
    authorId: string;
    timestamp: string;
    content: string;
}

export interface StudyGroup {
    id: string;
    name: string;
    description: string;
    memberIds: string[];
    messages: GroupMessage[];
    isNew?: boolean;
}