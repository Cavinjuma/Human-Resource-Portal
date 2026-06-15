/**
 * API Error Handler Utilities — frontend error handling and user feedback
 */

export class APIError extends Error {
  constructor(message, statusCode, details = null) {
    super(message);
    this.name = 'APIError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Parse API error response and extract user-friendly message
 */
export const parseAPIError = (error) => {
  // Network error (no response from server)
  if (!error.response) {
    return {
      message: 'Network error. Please check your connection.',
      statusCode: 0,
      details: null,
    };
  }

  const { status, data } = error.response;

  // Standard error response from API
  if (data?.error) {
    return {
      message: data.error,
      statusCode: status,
      details: data.details,
    };
  }

  // Fallback messages for common HTTP errors
  const errorMessages = {
    400: 'Bad request. Please check your input.',
    401: 'Session expired. Please log in again.',
    403: 'You do not have permission to perform this action.',
    404: 'Resource not found.',
    409: 'This resource already exists.',
    422: 'Validation failed. Please check your input.',
    500: 'Server error. Please try again later.',
    503: 'Service unavailable. Please try again later.',
  };

  return {
    message: errorMessages[status] || `Error: ${status}`,
    statusCode: status,
    details: data?.details,
  };
};

/**
 * Handle form validation errors
 */
export const handleValidationErrors = (details) => {
  const errors = {};
  
  if (Array.isArray(details)) {
    details.forEach((error) => {
      const field = error.field || 'general';
      errors[field] = error.message;
    });
  }
  
  return errors;
};

/**
 * Format error message for display
 */
export const formatErrorMessage = (error) => {
  const parsed = parseAPIError(error);
  
  if (parsed.details && Array.isArray(parsed.details)) {
    const messages = parsed.details.map(d => d.message).join(', ');
    return `${parsed.message}: ${messages}`;
  }
  
  return parsed.message;
};

/**
 * Check if error is retryable
 */
export const isRetryableError = (error) => {
  const { statusCode } = parseAPIError(error);
  return [408, 429, 500, 502, 503, 504].includes(statusCode);
};

/**
 * Retry logic with exponential backoff
 */
export const retryRequest = async (requestFn, maxRetries = 3, delayMs = 1000) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await requestFn();
    } catch (error) {
      lastError = error;
      
      if (attempt < maxRetries && isRetryableError(error)) {
        const delay = delayMs * Math.pow(2, attempt - 1); // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error;
      }
    }
  }
  
  throw lastError;
};
