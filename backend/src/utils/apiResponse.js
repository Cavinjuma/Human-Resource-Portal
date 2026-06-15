/**
 * API Response Formatter — standardizes all API responses for seamless frontend communication
 */

class APIResponse {
  /**
   * Success response
   */
  static success(res, data, message = 'Success', statusCode = 200) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Error response with consistent format
   */
  static error(res, error, statusCode = 500, details = null) {
    console.error(`[${statusCode}] ${error}`);
    return res.status(statusCode).json({
      success: false,
      error,
      details,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Paginated response
   */
  static paginated(res, data, pagination, message = 'Success', statusCode = 200) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        pages: pagination.pages,
        hasNext: pagination.hasNext,
        hasPrev: pagination.hasPrev,
      },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Created response (201)
   */
  static created(res, data, message = 'Resource created successfully') {
    return APIResponse.success(res, data, message, 201);
  }

  /**
   * No content response (204)
   */
  static noContent(res) {
    return res.status(204).send();
  }

  /**
   * Validation error response (422)
   */
  static validation(res, errors) {
    return res.status(422).json({
      success: false,
      error: 'Validation failed',
      details: errors,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle database-specific errors
   */
  static databaseError(res, dbError) {
    // Unique constraint violation
    if (dbError.code === '23505') {
      const field = dbError.detail?.match(/Key \((.+?)\)/)?.[1] || 'field';
      return APIResponse.error(res, `${field} already exists`, 409);
    }

    // Foreign key violation
    if (dbError.code === '23503') {
      return APIResponse.error(res, 'Referenced record does not exist', 400);
    }

    // Numeric value out of range
    if (dbError.code === '22003') {
      return APIResponse.error(res, 'Value out of acceptable range', 400);
    }

    // Check violation
    if (dbError.code === '23514') {
      return APIResponse.error(res, 'Invalid value provided', 400);
    }

    // Generic database error
    return APIResponse.error(res, 'Database operation failed', 500);
  }
}

module.exports = APIResponse;
