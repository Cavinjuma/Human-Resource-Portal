/**
 * Database Query Builder — facilitates smooth data communication
 * Provides utilities for consistent query execution, error handling, and data transformation
 */

const { query, withTransaction } = require('./pool');

class QueryBuilder {
  /**
   * Execute a SELECT query with automatic row mapping
   */
  static async select(sql, params = []) {
    try {
      const result = await query(sql, params);
      return {
        success: true,
        data: result.rows,
        count: result.rows.length,
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  /**
   * Execute an INSERT query and return inserted record(s)
   */
  static async insert(table, data, returnFields = '*') {
    const fields = Object.keys(data);
    const values = Object.values(data);
    const placeholders = fields.map((_, i) => `$${i + 1}`).join(',');
    const sql = `INSERT INTO ${table} (${fields.join(',')}) VALUES (${placeholders}) RETURNING ${returnFields}`;

    try {
      const result = await query(sql, values);
      return {
        success: true,
        data: result.rows[0],
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  /**
   * Execute an UPDATE query with WHERE clause
   */
  static async update(table, data, whereClause, whereValues = [], returnFields = '*') {
    const fields = Object.keys(data);
    const updates = fields.map((field, i) => `${field}=$${i + 1}`).join(',');
    const sql = `UPDATE ${table} SET ${updates} WHERE ${whereClause} RETURNING ${returnFields}`;
    const params = [...Object.values(data), ...whereValues];

    try {
      const result = await query(sql, params);
      return {
        success: true,
        data: result.rows,
        modified: result.rowCount,
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  /**
   * Execute a DELETE query
   */
  static async delete(table, whereClause, whereValues = []) {
    const sql = `DELETE FROM ${table} WHERE ${whereClause}`;

    try {
      const result = await query(sql, whereValues);
      return {
        success: true,
        deleted: result.rowCount,
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  /**
   * Execute a transaction with multiple operations
   */
  static async transaction(callback) {
    try {
      const result = await withTransaction(callback);
      return {
        success: true,
        data: result,
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  /**
   * Execute a paginated query
   */
  static async paginate(sql, params = [], page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    
    // Get total count
    const countMatch = sql.match(/FROM\s+(\w+)/i);
    const table = countMatch ? countMatch[1] : '';
    const countSql = `SELECT COUNT(*) as total FROM ${table}`;
    
    // Get paginated data
    const dataSql = `${sql} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    
    try {
      const countResult = await query(countSql, []);
      const dataResult = await query(dataSql, [...params, limit, offset]);
      
      const total = parseInt(countResult.rows[0].total);
      const pages = Math.ceil(total / limit);
      
      return {
        success: true,
        data: dataResult.rows,
        pagination: {
          page,
          limit,
          total,
          pages,
          hasNext: page < pages,
          hasPrev: page > 1,
        },
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }

  /**
   * Execute raw SQL with parameters
   */
  static async raw(sql, params = []) {
    try {
      const result = await query(sql, params);
      return {
        success: true,
        data: result.rows,
        rows: result.rowCount,
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        code: err.code,
      };
    }
  }
}

module.exports = QueryBuilder;
