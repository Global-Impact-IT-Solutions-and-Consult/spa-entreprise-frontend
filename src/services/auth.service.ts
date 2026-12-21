import apiClient from '@/lib/api-client';
import Cookies from 'js-cookie';
import { isAxiosError } from 'axios';

// Types (You might want to move these to a separate types file)
export interface LoginDto {
    email: string;
    password?: string;
    mfaCode?: string;
    rememberMe?: boolean;
}

export interface RegisterDto {
    email: string;
    password?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    role?: 'customer' | 'business' | 'admin';
}

export interface VerifyEmailDto {
    email: string;
    otp: string;
}

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    emailVerified: boolean;
    business?: import('./business.service').Business;
    businesses?: import('./business.service').Business[];
    mfaEnabled?: boolean;
    phone?: string;
    profilePicture?: string;
    profileImage?: string;
    bio?: string;
    isSuperAdmin?: boolean;
    isSeededAdmin?: boolean;
}

export interface UserNotification {
    id: string;
    type: string;
    title: string;
    body: unknown;
    read: boolean;
    metadata: unknown;
    createdAt: string;
}

export interface NotificationListResponse {
    notifications: UserNotification[];
    total: number;
    unreadCount: number;
}

export interface AuthResponse {
    accessToken?: string;
    refreshToken?: string;
    user?: User;
    message?: string;
    mfaRequired?: boolean;
    tempToken?: string;
    // New fields potentially from verify-email or other endpoints
    access_token?: string;
    refresh_token?: string;
}

export const authService = {
    // Get user notifications
    getNotifications: async (params?: { limit?: number; offset?: number; unreadOnly?: boolean }) => {
        const response = await apiClient.get<NotificationListResponse>('/users/me/notifications/list', { params });
        return response.data;
    },
    // Login
    login: async (data: LoginDto) => {
        // If MFA code is present, use verify-mfa endpoint, else standard login
        const endpoint = data.mfaCode ? '/auth/verify-mfa' : '/auth/login';
        
        // Exclude rememberMe from the API payload
        const payload = { email: data.email, password: data.password, mfaCode: data.mfaCode };
        
        const response = await apiClient.post<AuthResponse>(endpoint, payload);

        // If login successful (and not just an MFA challenge intermediate step if API worked that way, 
        // but here standard login returns tokens directly)
        if (response.data.accessToken) {
            // Only use secure flag in production (HTTPS), not in development (HTTP localhost)
            const isProduction = process.env.NODE_ENV === 'production' && window.location.protocol === 'https:';
            
            const cookieOptions: Cookies.CookieAttributes = {
                secure: isProduction,
                sameSite: 'strict'
            };

            if (data.rememberMe) {
                cookieOptions.expires = 30; // 30 days
            }

            Cookies.set('accessToken', response.data.accessToken, cookieOptions);
            Cookies.set('refreshToken', response.data.refreshToken!, cookieOptions);
        }
        return response.data;
    },

    // Register
    register: async (data: RegisterDto) => {
        const response = await apiClient.post('/auth/register', data);
        return response.data;
    },

    // Verify Email
    verifyEmail: async (data: VerifyEmailDto) => {
        const response = await apiClient.post<AuthResponse>('/auth/verify-email', data);

        // Handle automatic login if tokens are provided
        const accessToken = response.data.accessToken || response.data.access_token;
        const refreshToken = response.data.refreshToken || response.data.refresh_token;

        if (accessToken) {
            const isProduction = typeof window !== 'undefined' && process.env.NODE_ENV === 'production' && window.location.protocol === 'https:';
            Cookies.set('accessToken', accessToken, {
                secure: isProduction,
                sameSite: 'strict'
            });
            if (refreshToken) {
                Cookies.set('refreshToken', refreshToken, {
                    secure: isProduction,
                    sameSite: 'strict'
                });
            }
        }

        return response.data;
    },

    // Resend Verification
    resendVerification: async (email: string) => {
        const response = await apiClient.post('/auth/resend-verification', { email });
        return response.data;
    },

    // Forgot Password
    forgotPassword: async (email: string) => {
        const response = await apiClient.post('/auth/forgot-password', { email });
        return response.data;
    },

    // Reset Password
    resetPassword: async (data: { email: string; otp: string; password?: string }) => {
        const response = await apiClient.post('/auth/reset-password', data);
        // console.log(response.data);
        return response.data;
    },

    // Logout
    logout: async () => {
        try {
            await apiClient.post('/auth/logout', undefined, { timeout: 5000 });
        } catch (error) {
            if (isAxiosError(error) && !error.response) {
                console.warn("Could not reach the API to revoke the session. Signing out locally.");
            } else {
                console.error("Logout API call failed", error);
            }
        } finally {
            Cookies.remove('accessToken');
            Cookies.remove('refreshToken');
        }
    },

    // Setup MFA
    setupMfa: async () => {
        const response = await apiClient.post<{ secret: string; qrCode: string; backupCodes: string[] }>('/auth/mfa/setup');
        return response.data;
    },

    // Enable MFA (Verify Setup)
    enableMfa: async (otp: string) => {
        const response = await apiClient.post('/auth/mfa/verify', { code: otp });
        return response.data;
    },

    disableMfa: async (otp: string) => {
        const response = await apiClient.post('/auth/mfa/disable', { code: otp });
        return response.data;
    },

    // Verify MFA for Login
    // Note: The API requires email, password AND mfaCode.
    // This implies we need the password again, or this endpoint is a direct login replacement.
    verifyMfaLogin: async (data: LoginDto & { mfaCode: string }) => {
        const response = await apiClient.post<AuthResponse>('/auth/verify-mfa', {
            email: data.email,
            password: data.password,
            mfaCode: data.mfaCode
        });

        if (response.data.accessToken) {
            Cookies.set('accessToken', response.data.accessToken, { secure: true, sameSite: 'strict' });
            Cookies.set('refreshToken', response.data.refreshToken!, { secure: true, sameSite: 'strict' });
        }
        return response.data;
    },

    // Setup MFA (Unverified - Post Register)
    setupMfaUnverified: async (data: LoginDto) => {
        const response = await apiClient.post<{ secret: string; qrCode: string; backupCodes: string[] }>('/auth/mfa/setup-unverified', data);
        return response.data;
    },

    // Verify MFA (Unverified - Confirm Setup)
    verifyMfaUnverified: async (data: LoginDto & { code: string }) => {
        const response = await apiClient.post('/auth/mfa/verify-unverified', data);
        return response.data;
    },

    // Google OAuth - Initiate
    googleLogin: () => {
        // Check if there's a returnUrl in the current URL parameters
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const returnUrl = params.get('returnUrl');
            
            if (returnUrl) {
                sessionStorage.setItem('google_auth_return_url', returnUrl);
            }
        }

        // Redirect to backend Google OAuth endpoint
        window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/auth/google`;
    },

    // Get Current User
    getCurrentUser: async () => {
        const response = await apiClient.get<User>('/users/me');
        return response.data;
    }
};
