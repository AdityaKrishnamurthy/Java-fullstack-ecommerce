import axios from 'axios';
import { useAuthStore } from '../store/authStore';

// In development Vite proxies /api to the Spring Boot server on :8080.
// Production builds point VITE_API_URL at the deployed backend (e.g. https://api.example.com/api).
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthAttempt = url.startsWith('/auth/');
    if (status === 401 && !isAuthAttempt) {
      useAuthStore.getState().logout();
      const { pathname, search } = window.location;
      if (pathname !== '/login' && pathname !== '/register') {
        const returnTo = encodeURIComponent(pathname + search);
        window.location.assign(`/login?returnTo=${returnTo}`);
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
};

// Catalog
export const productsAPI = {
  list: (params) => api.get('/products', { params }),
  getById: (id) => api.get(`/products/${id}`),
  featured: (params = {}) => api.get('/products/featured', { params }),
  search: (q, params = {}) => api.get('/products/search', { params: { q, ...params } }),
};

export const categoriesAPI = {
  list: () => api.get('/categories'),
};

// Cart
export const cartAPI = {
  get: () => api.get('/cart'),
  add: (productId, quantity = 1) => api.post('/cart/add', { productId, quantity }),
  update: (productId, quantity) =>
    api.put(`/cart/update/${productId}`, null, { params: { quantity } }),
  remove: (productId) => api.delete(`/cart/remove/${productId}`),
  clear: () => api.delete('/cart/clear'),
};

// Orders
export const ordersAPI = {
  create: (data) => api.post('/orders', data),
  list: (params) => api.get('/orders', { params }),
  getById: (id) => api.get(`/orders/${id}`),
  cancel: (id) => api.post(`/orders/${id}/cancel`),
};

// Account
export const usersAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
};

// Wishlist
export const wishlistAPI = {
  get: () => api.get('/wishlist'),
  add: (productId) => api.post('/wishlist/add', { productId }),
  remove: (productId) => api.delete(`/wishlist/remove/${productId}`),
  clear: () => api.delete('/wishlist/clear'),
  moveToCart: (productId) => api.post(`/wishlist/${productId}/move-to-cart`),
};

// Reviews
export const reviewsAPI = {
  getByProduct: (productId, params) => api.get(`/reviews/product/${productId}`, { params }),
  create: (data) => api.post('/reviews', data),
  remove: (id) => api.delete(`/reviews/${id}`),
};

// Admin
export const adminAPI = {
  getDashboardStats: () => api.get('/admin/dashboard/stats'),

  getProducts: (params) => api.get('/admin/products', { params }),
  getProduct: (id) => api.get(`/admin/products/${id}`),
  createProduct: (data) => api.post('/admin/products', data),
  updateProduct: (id, data) => api.put(`/admin/products/${id}`, data),
  archiveProduct: (id) => api.delete(`/admin/products/${id}`),

  getCategories: () => api.get('/admin/categories'),
  createCategory: (data) => api.post('/admin/categories', data),
  updateCategory: (id, data) => api.put(`/admin/categories/${id}`, data),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`),

  getOrders: (params) => api.get('/admin/orders', { params }),
  getOrder: (id) => api.get(`/admin/orders/${id}`),
  updateOrderStatus: (id, status) =>
    api.put(`/admin/orders/${id}/status`, null, { params: { status } }),
  updateTracking: (id, trackingNumber) =>
    api.put(`/admin/orders/${id}/tracking`, null, { params: { trackingNumber } }),

  getUsers: (params) => api.get('/admin/users', { params }),
  toggleUserStatus: (id) => api.put(`/admin/users/${id}/toggle-status`),
  updateUserRole: (id, role) =>
    api.put(`/admin/users/${id}/role`, null, { params: { role } }),
};
