/**
 * Enhanced API Client with robust error handling and retry logic
 */

import axios from 'axios';
import { parseAPIError, isRetryableError } from './errorHandler';

class EnhancedAPIClient {
  constructor(baseURL = '/api', timeout = 15000) {
    this.client = axios.create({
      baseURL,
      timeout,
      headers: { 'Content-Type': 'application/json' },
    });

    // Request interceptor
    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Response interceptor with retry logic
    this.setupResponseInterceptor();
  }

  setupResponseInterceptor() {
    let isRefreshing = false;
    let failedQueue = [];

    const processQueue = (error, token = null) => {
      failedQueue.forEach(p => error ? p.reject(error) : p.resolve(token));
      failedQueue = [];
    };

    this.client.interceptors.response.use(
      (res) => res,
      async (error) => {
        const original = error.config;

        // Handle token expiry
        if (
          error.response?.status === 401 &&
          error.response?.data?.code === 'TOKEN_EXPIRED' &&
          !original._retry
        ) {
          original._retry = true;

          if (isRefreshing) {
            return new Promise((resolve, reject) => {
              failedQueue.push({
                resolve: (token) => {
                  original.headers.Authorization = `Bearer ${token}`;
                  resolve(this.client(original));
                },
                reject,
              });
            });
          }

          isRefreshing = true;
          const refreshToken = localStorage.getItem('refreshToken');

          try {
            const { data } = await axios.post('/api/auth/refresh', { refreshToken });
            localStorage.setItem('accessToken', data.accessToken);
            this.client.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
            processQueue(null, data.accessToken);
            original.headers.Authorization = `Bearer ${data.accessToken}`;
            return this.client(original);
          } catch (err) {
            processQueue(err, null);
            localStorage.clear();
            window.location.href = '/login';
            return Promise.reject(err);
          } finally {
            isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  /**
   * GET request with error handling
   */
  async get(url, config = {}) {
    try {
      const response = await this.client.get(url, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * POST request with error handling
   */
  async post(url, data = {}, config = {}) {
    try {
      const response = await this.client.post(url, data, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * PUT request
   */
  async put(url, data = {}, config = {}) {
    try {
      const response = await this.client.put(url, data, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * PATCH request
   */
  async patch(url, data = {}, config = {}) {
    try {
      const response = await this.client.patch(url, data, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * DELETE request
   */
  async delete(url, config = {}) {
    try {
      const response = await this.client.delete(url, config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * Request with automatic retry on transient failures
   */
  async retry(method, url, data = {}, maxRetries = 3, delayMs = 1000) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await this[method.toLowerCase()](url, data);
        if (result.success) {
          return result;
        }

        if (isRetryableError({ response: { status: result.error.statusCode } })) {
          lastError = result;
          if (attempt < maxRetries) {
            const delay = delayMs * Math.pow(2, attempt - 1);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        } else {
          return result;
        }
      } catch (err) {
        lastError = { success: false, error: parseAPIError(err) };
        if (attempt < maxRetries && isRetryableError(err)) {
          const delay = delayMs * Math.pow(2, attempt - 1);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    return lastError;
  }

  /**
   * Batch request handler
   */
  async batch(requests) {
    const results = await Promise.all(
      requests.map(({ method, url, data }) =>
        this[method.toLowerCase()](url, data)
      )
    );

    return {
      success: results.every(r => r.success),
      data: results.map(r => r.data),
      errors: results.filter(r => !r.success).map(r => r.error),
    };
  }

  /**
   * Upload file
   */
  async uploadFile(url, formData) {
    try {
      const response = await this.client.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * Download file (returns blob)
   */
  async downloadFile(url) {
    try {
      const response = await this.client.get(url, {
        responseType: 'blob',
      });
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: parseAPIError(error),
      };
    }
  }

  /**
   * Get raw axios client for custom configurations
   */
  getClient() {
    return this.client;
  }
}

// Create singleton instance
const api = new EnhancedAPIClient();

export default api;
export { EnhancedAPIClient };
