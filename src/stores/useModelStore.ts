import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type ModelCapability = 'chat' | 'vision' | 'text-to-image' | 'image-to-image';

interface ModelState {
  /** 各能力对应的当前选中模型 id */
  selected: Partial<Record<ModelCapability, string>>;
  /** 收藏的模型 id 列表 */
  favorites: string[];
  setSelected: (capability: ModelCapability, modelId: string) => void;
  toggleFavorite: (modelId: string) => void;
  isFavorite: (modelId: string) => boolean;
}

export const useModelStore = create<ModelState>()(
  persist(
    (set, get) => ({
      selected: {
        'text-to-image': 'openai/gpt-5.4-image-2',
        'image-to-image': 'openai/gpt-5.4-image-2',
      },
      favorites: ['openai/gpt-5.4-image-2'],
      setSelected: (capability, modelId) =>
        set((state) => ({ selected: { ...state.selected, [capability]: modelId } })),
      toggleFavorite: (modelId) =>
        set((state) => {
          const exists = state.favorites.includes(modelId);
          return {
            favorites: exists
              ? state.favorites.filter((id) => id !== modelId)
              : [...state.favorites, modelId],
          };
        }),
      isFavorite: (modelId) => get().favorites.includes(modelId),
    }),
    {
      name: 'ai-playground:models',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
