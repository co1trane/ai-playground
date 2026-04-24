import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface AuthState {
  apiKey: string;
  setApiKey: (key: string) => void;
  clearApiKey: () => void;
  hasKey: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      apiKey: '',
      setApiKey: (key) => set({ apiKey: key.trim() }),
      clearApiKey: () => set({ apiKey: '' }),
      hasKey: () => {
        const k = get().apiKey;
        return typeof k === 'string' && k.trim().length > 0;
      },
    }),
    {
      name: 'ai-playground:auth',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
