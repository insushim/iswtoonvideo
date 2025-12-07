import * as SecureStore from 'expo-secure-store';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

interface ApiOptions extends RequestInit {
  auth?: boolean;
}

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async getToken(): Promise<string | null> {
    if (this.token) return this.token;
    try {
      this.token = await SecureStore.getItemAsync('auth_token');
      return this.token;
    } catch {
      return null;
    }
  }

  async setToken(token: string): Promise<void> {
    this.token = token;
    await SecureStore.setItemAsync('auth_token', token);
  }

  async clearToken(): Promise<void> {
    this.token = null;
    await SecureStore.deleteItemAsync('auth_token');
  }

  async request<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
    const { auth = true, headers: customHeaders, ...restOptions } = options;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders as Record<string, string>,
    };

    if (auth) {
      const token = await this.getToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...restOptions,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      throw new Error(error.error || error.message || 'Request failed');
    }

    return response.json();
  }

  async get<T>(endpoint: string, options?: ApiOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async post<T>(endpoint: string, data?: unknown, options?: ApiOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T>(endpoint: string, data?: unknown, options?: ApiOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string, options?: ApiOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }

  async uploadFile(endpoint: string, file: { uri: string; name: string; type: string }): Promise<unknown> {
    const token = await this.getToken();
    const formData = new FormData();
    formData.append('files', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(error.error || error.message || 'Upload failed');
    }

    return response.json();
  }
}

export const api = new ApiClient(API_BASE_URL);

// API functions
export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ token: string; user: User }>('/api/auth/login', { email, password }, { auth: false }),

  register: (data: { email: string; password: string; name?: string }) =>
    api.post<{ user: User }>('/api/auth/register', data, { auth: false }),

  logout: () => api.clearToken(),

  getMe: () => api.get<User>('/api/auth/me'),
};

export const projectsApi = {
  list: (params?: { page?: number; limit?: number; status?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', params.page.toString());
    if (params?.limit) searchParams.set('limit', params.limit.toString());
    if (params?.status) searchParams.set('status', params.status);
    return api.get<{ projects: Project[]; pagination: Pagination }>(`/api/projects?${searchParams}`);
  },

  get: (id: string) => api.get<Project>(`/api/projects/${id}`),

  create: (data: { title: string; description?: string; genre?: string }) =>
    api.post<Project>('/api/projects', data),

  update: (id: string, data: Partial<Project>) =>
    api.patch<Project>(`/api/projects/${id}`, data),

  delete: (id: string) => api.delete(`/api/projects/${id}`),

  generate: (id: string, options?: GenerateOptions) =>
    api.post<{ jobId: string }>(`/api/projects/${id}/generate`, options),

  getGenerateStatus: (id: string) =>
    api.get<GenerateStatus>(`/api/projects/${id}/generate`),
};

export const panelsApi = {
  list: (projectId: string) => api.get<Panel[]>(`/api/projects/${projectId}/panels`),

  upload: (projectId: string, file: { uri: string; name: string; type: string }) =>
    api.uploadFile(`/api/upload?projectId=${projectId}`, file),

  analyze: (projectId: string, panelId: string) =>
    api.post<{ panel: Panel; analysis: unknown }>(`/api/projects/${projectId}/panels/${panelId}/analyze`),

  update: (projectId: string, panelId: string, data: Partial<Panel>) =>
    api.patch<Panel>(`/api/projects/${projectId}/panels/${panelId}`, data),

  delete: (projectId: string, panelId: string) =>
    api.delete(`/api/projects/${projectId}/panels/${panelId}`),
};

// Types
export interface User {
  id: string;
  email: string;
  name?: string;
  image?: string;
  plan: string;
  credits: number;
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  genre: string;
  status: string;
  language: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: number;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  panels: Panel[];
  characters: Character[];
  _count: {
    panels: number;
    characters: number;
  };
}

export interface Panel {
  id: string;
  order: number;
  imageUrl: string;
  expandedUrl?: string;
  duration: number;
  analysisData?: Record<string, unknown>;
  dialogues: Dialogue[];
}

export interface Dialogue {
  id: string;
  order: number;
  text: string;
  emotion: string;
  audioUrl?: string;
  audioDuration?: number;
  character?: Character;
}

export interface Character {
  id: string;
  name: string;
  description?: string;
  color: string;
  gender: string;
  voiceId?: string;
  voiceProvider: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GenerateOptions {
  quality?: 'draft' | 'standard' | 'high';
  resolution?: '720p' | '1080p' | '4k';
  includeSubtitles?: boolean;
  includeBGM?: boolean;
  enableLipSync?: boolean;
  enableOutpainting?: boolean;
}

export interface GenerateStatus {
  jobId?: string;
  status: 'none' | 'pending' | 'processing' | 'completed' | 'failed';
  progress?: number;
  error?: string;
  videoUrl?: string;
}
