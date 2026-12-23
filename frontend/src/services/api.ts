import axios from "axios";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://leadflow-cmvc.onrender.com/api";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

// Attach admin JWT token to protected outgoing requests (same pattern as FloodGuardAi)
apiClient.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("prowider_token");
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Clear expired sessions globally on 401 responses
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      const requestUrl = String(error.config?.url || "");
      // Avoid clearing session during login credential errors
      if (!requestUrl.includes("/auth/login")) {
        clearStoredToken();
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
    }
    return Promise.reject(error);
  },
);

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("prowider_token");
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("prowider_token", token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("prowider_token");
}

export function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.message ||
      error.message ||
      "Something went wrong. Please try again."
    );
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export const authApi = {
  login: async (credentials: { email: string; password: string }) => {
    const res = await apiClient.post("/auth/login", credentials);
    return res.data;
  },
  me: async () => {
    const res = await apiClient.get("/auth/me");
    return res.data;
  },
  logout: async () => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      clearStoredToken();
    }
  },
};

export const serviceApi = {
  list: async () => {
    const res = await apiClient.get("/services");
    return res.data;
  },
};

export const providerApi = {
  getAll: async () => {
    const res = await apiClient.get("/providers");
    return res.data;
  },
  getLeads: async (
    providerId: number,
    params: { page?: number; limit?: number; search?: string; serviceId?: string },
  ) => {
    const res = await apiClient.get(`/providers/${providerId}/leads`, { params });
    return res.data;
  },
  updateStatus: async (providerId: number, isActive: boolean) => {
    const res = await apiClient.patch(`/providers/${providerId}/status`, {
      isActive,
    });
    return res.data;
  },
};

export const leadApi = {
  create: async (payload: {
    customerName: string;
    mobileNumber: string;
    city: string;
    serviceId: number;
    description: string;
    simulateEmailFailure?: boolean;
  }) => {
    const res = await apiClient.post("/leads", payload);
    return res.data;
  },
  list: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    serviceId?: string;
    status?: string;
  }) => {
    const res = await apiClient.get("/leads", { params });
    return res.data;
  },
  getPending: async () => {
    const res = await apiClient.get("/leads/pending");
    return res.data;
  },
  retryAllocation: async (leadId: number) => {
    const res = await apiClient.post(`/leads/${leadId}/retry-allocation`);
    return res.data;
  },
};

export const notificationApi = {
  list: async (params?: { status?: string; page?: number; limit?: number }) => {
    const res = await apiClient.get("/notifications", { params });
    return res.data;
  },
  retry: async (notificationId: number) => {
    const res = await apiClient.post(`/notifications/${notificationId}/retry`);
    return res.data;
  },
};

export const paymentApi = {
  subscribe: async (providerId: number, amount = 999) => {
    const res = await apiClient.post("/subscribe", { providerId, amount });
    return res.data;
  },
  getHistory: async () => {
    const res = await apiClient.get("/payments/history");
    return res.data;
  },
};

export const testApi = {
  generateLeads: async (payload: {
    count: number;
    serviceId?: number;
    simulateEmailFailure?: boolean;
  }) => {
    const res = await apiClient.post("/test/generate-leads", payload);
    return res.data;
  },
  simulateWebhook: async (payload: {
    scenario: "success" | "failed" | "duplicate" | "invalid_signature";
    providerId?: number;
    paymentId?: number;
    eventId?: string;
  }) => {
    const res = await apiClient.post("/test/simulate-webhook", payload);
    return res.data;
  },
};
