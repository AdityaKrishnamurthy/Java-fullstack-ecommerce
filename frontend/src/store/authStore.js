import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authAPI, usersAPI } from '../services/api';
import { resetSessionState } from './session';
import { getErrorMessage } from '../utils/format';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (credentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authAPI.login(credentials);
          const { token, user } = response.data.data;
          set({ user, token, isAuthenticated: true, isLoading: false, error: null });
          return { success: true, user };
        } catch (error) {
          const message = getErrorMessage(error, 'Sign in failed. Check your details and try again.');
          set({ error: message, isLoading: false });
          return { success: false, error: message };
        }
      },

      register: async (userData) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authAPI.register(userData);
          const { token, user } = response.data.data;
          set({ user, token, isAuthenticated: true, isLoading: false, error: null });
          return { success: true, user };
        } catch (error) {
          const message = getErrorMessage(error, 'Registration failed. Please try again.');
          set({ error: message, isLoading: false });
          return { success: false, error: message };
        }
      },

      logout: () => {
        set({ user: null, token: null, isAuthenticated: false, error: null });
        resetSessionState();
      },

      updateProfile: async (data) => {
        set({ isLoading: true, error: null });
        try {
          const response = await usersAPI.updateProfile(data);
          set({ user: response.data.data, isLoading: false });
          return { success: true, user: response.data.data };
        } catch (error) {
          const message = getErrorMessage(error, 'Could not update your details.');
          set({ error: message, isLoading: false });
          return { success: false, error: message };
        }
      },

      fetchProfile: async () => {
        if (!get().token) return;
        try {
          const response = await usersAPI.getProfile();
          set({ user: response.data.data });
        } catch {
          // 401 responses are handled globally by the API interceptor.
        }
      },

      clearError: () => set({ error: null }),

      isAdmin: () => Boolean(get().user?.roles?.includes('ADMIN')),
    }),
    {
      name: 'stillroom-auth',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
