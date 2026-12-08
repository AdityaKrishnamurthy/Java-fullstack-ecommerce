import { create } from 'zustand';
import toast from 'react-hot-toast';
import { cartAPI } from '../services/api';
import { onSessionReset } from './session';
import { getErrorMessage } from '../utils/format';

const EMPTY_CART = {
  items: [],
  totalItems: 0,
  totalPrice: 0,
  shippingEstimate: 0,
  taxEstimate: 0,
  totalEstimate: 0,
};

function normaliseCart(data) {
  if (!data) return EMPTY_CART;
  return {
    ...EMPTY_CART,
    ...data,
    items: Array.isArray(data.items) ? data.items : [],
  };
}

export const useCartStore = create((set, get) => ({
  cart: null,
  isLoading: false,
  initialized: false,
  error: null,

  fetchCart: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await cartAPI.get();
      set({ cart: normaliseCart(response.data.data), isLoading: false, initialized: true });
    } catch (error) {
      set({
        isLoading: false,
        initialized: true,
        error: getErrorMessage(error, 'Could not load your bag.'),
      });
    }
  },

  addToCart: async (productId, quantity = 1) => {
    set({ isLoading: true });
    try {
      const response = await cartAPI.add(productId, quantity);
      set({ cart: normaliseCart(response.data.data), isLoading: false, initialized: true });
      toast.success('Added to your bag');
      return { success: true };
    } catch (error) {
      const message = getErrorMessage(error, 'Could not add that item to your bag.');
      set({ isLoading: false });
      toast.error(message);
      return { success: false, error: message };
    }
  },

  updateItemQuantity: async (productId, quantity) => {
    if (quantity < 1) return { success: false };
    const previous = get().cart;
    set({ isLoading: true });
    try {
      const response = await cartAPI.update(productId, quantity);
      set({ cart: normaliseCart(response.data.data), isLoading: false });
      return { success: true };
    } catch (error) {
      const message = getErrorMessage(error, 'Could not update the quantity.');
      set({ isLoading: false });
      toast.error(message);
      // Reload the authoritative cart so the UI never shows stale quantities.
      get().fetchCart();
      return { success: false, error: message, previous };
    }
  },

  removeFromCart: async (productId) => {
    set({ isLoading: true });
    try {
      const response = await cartAPI.remove(productId);
      set({ cart: normaliseCart(response.data.data), isLoading: false });
      toast.success('Removed from your bag');
      return { success: true };
    } catch (error) {
      const message = getErrorMessage(error, 'Could not remove that item.');
      set({ isLoading: false });
      toast.error(message);
      return { success: false, error: message };
    }
  },

  clearCart: async () => {
    set({ isLoading: true });
    try {
      await cartAPI.clear();
      set({ cart: normaliseCart({}), isLoading: false });
      toast.success('Bag cleared');
      return { success: true };
    } catch (error) {
      const message = getErrorMessage(error, 'Could not clear your bag.');
      set({ isLoading: false });
      toast.error(message);
      return { success: false, error: message };
    }
  },

  // Used after checkout succeeds (the server has already emptied the cart) and
  // when the session ends.
  replaceCart: (data) => set({ cart: normaliseCart(data) }),

  reset: () => set({ cart: null, isLoading: false, initialized: false, error: null }),

  getItemCount: () => get().cart?.totalItems || 0,
}));

onSessionReset(() => useCartStore.getState().reset());
