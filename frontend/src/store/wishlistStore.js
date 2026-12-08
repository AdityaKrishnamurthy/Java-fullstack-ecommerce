import { create } from 'zustand';
import toast from 'react-hot-toast';
import { wishlistAPI } from '../services/api';
import { onSessionReset } from './session';
import { getErrorMessage } from '../utils/format';

export const useWishlistStore = create((set, get) => ({
  items: [],
  isLoading: false,
  initialized: false,

  fetchWishlist: async () => {
    set({ isLoading: true });
    try {
      const response = await wishlistAPI.get();
      const items = Array.isArray(response.data?.data) ? response.data.data : [];
      set({ items, isLoading: false, initialized: true });
    } catch {
      set({ isLoading: false, initialized: true });
    }
  },

  addToWishlist: async (product) => {
    const productId = typeof product === 'string' ? product : product.id;
    const { items } = get();
    if (items.some((item) => item.id === productId)) {
      return { success: true };
    }
    const optimistic = typeof product === 'string' ? { id: product } : product;
    set({ items: [...items, optimistic] });
    try {
      await wishlistAPI.add(productId);
      toast.success('Saved to your wishlist');
      return { success: true };
    } catch (error) {
      set({ items: items.filter((item) => item.id !== productId) });
      toast.error(getErrorMessage(error, 'Could not save to your wishlist.'));
      return { success: false };
    }
  },

  removeFromWishlist: async (productId) => {
    const previous = get().items;
    set({ items: previous.filter((item) => item.id !== productId) });
    try {
      await wishlistAPI.remove(productId);
      toast.success('Removed from your wishlist');
      return { success: true };
    } catch (error) {
      set({ items: previous });
      toast.error(getErrorMessage(error, 'Could not remove that item.'));
      return { success: false };
    }
  },

  clearWishlist: async () => {
    const previous = get().items;
    set({ items: [] });
    try {
      await wishlistAPI.clear();
      toast.success('Wishlist cleared');
      return { success: true };
    } catch (error) {
      set({ items: previous });
      toast.error(getErrorMessage(error, 'Could not clear your wishlist.'));
      return { success: false };
    }
  },

  reset: () => set({ items: [], isLoading: false, initialized: false }),

  isInWishlist: (productId) => get().items.some((item) => item.id === productId),
}));

onSessionReset(() => useWishlistStore.getState().reset());
