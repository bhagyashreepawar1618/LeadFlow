export interface ServiceItem {
  id: number;
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface ProviderSummary {
  id: number;
  code: string;
  name: string;
  email: string;
  monthlyQuota: number;
  leadsReceivedThisMonth: number;
  remainingQuota: number;
  totalLeadsReceived: number;
  quotaMonth: string;
  isActive: boolean;
  subscriptionStatus: string;
  services: ServiceItem[];
}

export interface DashboardOverview {
  totalLeads: number;
  assignedLeads: number;
  pendingLeads: number;
  failedNotifications: number;
  activeProviders: number;
  totalProviders: number;
  totalRemainingQuota: number;
}

export interface ProvidersResponse {
  providers: ProviderSummary[];
  overview: DashboardOverview;
}

export interface NotificationInfo {
  id: number;
  status: string;
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
}

export interface ProviderLeadItem {
  assignmentId: number;
  assignedAt: string;
  id: number;
  customerName: string;
  mobileNumber: string;
  city: string;
  description: string;
  status: string;
  service: ServiceItem;
  notification: NotificationInfo | null;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PendingLeadItem {
  id: number;
  customerName: string;
  mobileNumber: string;
  city: string;
  description: string;
  status: string;
  pendingReason: string | null;
  createdAt: string;
  service: ServiceItem;
}

export interface NotificationLogItem {
  id: number;
  leadId: number;
  providerId: number;
  channel: string;
  status: string;
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  updatedAt: string;
  provider: {
    id: number;
    code: string;
    name: string;
    email: string;
  };
  lead: {
    id: number;
    customerName: string;
    mobileNumber: string;
    city: string;
    service: { id: number; name: string };
  };
}

export interface PaymentItem {
  id: number;
  providerId: number;
  amount: number;
  orderId: string;
  status: string;
  createdAt: string;
  provider: { id: number; code: string; name: string };
}

export interface WebhookEventItem {
  id: number;
  eventId: string;
  eventType: string;
  signatureValid: boolean;
  status: string;
  receivedAt: string;
  payment: {
    id: number;
    orderId: string;
    status: string;
    provider: { name: string; code: string };
  } | null;
}

export interface AdminUser {
  id: number;
  fullname: string;
  username: string;
  email: string;
}
