/**
 * Audit Log Model
 * Enforces NFR-8 & BR-7: Comprehensive audit trail for every status change, payment, order and admin action
 */

const { query } = require('../../config/database');

class AuditModel {
  static async log({ userId = null, action, entityType, entityId = null, ipAddress = null, userAgent = null, details = null }) {
    try {
      const detailsJson = details ? JSON.stringify(details) : null;
      await query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, action, entityType, entityId ? String(entityId) : null, ipAddress, userAgent, detailsJson]
      );
    } catch (err) {
      console.error('Audit log write error:', err.message);
    }
  }

  static async getLogs(limit = 100, actionFilter = null) {
    let sql = `
      SELECT al.*, u.name as user_name, u.role as user_role, u.email as user_email
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (actionFilter) {
      sql += ' AND al.action = ?';
      params.push(actionFilter);
    }

    sql += ' ORDER BY al.created_at DESC LIMIT ?';
    params.push(parseInt(limit, 10));

    return await query(sql, params);
  }
}

module.exports = AuditModel;
