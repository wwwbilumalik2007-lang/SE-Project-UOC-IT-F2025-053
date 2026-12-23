/**
 * Seller Payout Model (FR-51, FR-52, BR-17, BR-18, UC-25)
 * Manages seller payout records, statements, and eligible orders.
 */

const { query } = require('../../config/database');

class PayoutModel {
  static async create(data, conn = null) {
    const executor = conn || { query };
    const sql = `
      INSERT INTO seller_payouts (
        seller_id, shop_id, period_start, period_end, gross_sales,
        commission_deducted, refunds_deducted, held_cod_cash, net_payout_amount,
        bank_name, account_number, status, statement_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
      data.seller_id,
      data.shop_id,
      data.period_start,
      data.period_end,
      data.gross_sales,
      data.commission_deducted,
      data.refunds_deducted || 0.00,
      data.held_cod_cash || 0.00,
      data.net_payout_amount,
      data.bank_name || null,
      data.account_number || null,
      data.status || 'pending_approval',
      data.statement_notes || null
    ];
    const result = await executor.query(sql, params);
    return Array.isArray(result) && result[0] && result[0].insertId !== undefined
      ? result[0].insertId
      : result.insertId;
  }

  static async findById(id) {
    const rows = await query(
      `SELECT p.*, s.name as shop_name, u.name as seller_name, u.email as seller_email,
              admin.name as approved_by_name
       FROM seller_payouts p
       JOIN shops s ON p.shop_id = s.id
       JOIN users u ON p.seller_id = u.id
       LEFT JOIN users admin ON p.approved_by_admin_id = admin.id
       WHERE p.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  static async findByShopId(shopId, limit = 50) {
    return await query(
      `SELECT p.*, s.name as shop_name
       FROM seller_payouts p
       JOIN shops s ON p.shop_id = s.id
       WHERE p.shop_id = ?
       ORDER BY p.created_at DESC LIMIT ?`,
      [shopId, parseInt(limit, 10)]
    );
  }

  static async getAll(statusFilter = null, limit = 100) {
    let sql = `
      SELECT p.*, s.name as shop_name, u.name as seller_name, u.email as seller_email
      FROM seller_payouts p
      JOIN shops s ON p.shop_id = s.id
      JOIN users u ON p.seller_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (statusFilter) {
      sql += ' AND p.status = ?';
      params.push(statusFilter);
    }

    sql += ' ORDER BY p.created_at DESC LIMIT ?';
    params.push(parseInt(limit, 10));

    return await query(sql, params);
  }

  /**
   * Orders awaiting settlement, each with its settlement figures:
   *  - delivered orders past the return window with no open/approved return (BR-18)
   *  - returned COD orders: the seller kept the cash and the platform refunded the buyer
   * net_amount > 0: platform pays seller. net_amount < 0: seller owes platform.
   * Delivery fee belongs to the seller for orders the seller delivered.
   */
  static async getEligibleOrdersForShop(shopId, returnWindowDays = 3, conn = null) {
    const delivered = `
      SELECT o.*, 0 AS refund_amount, 0 AS is_return
      FROM orders o
      LEFT JOIN return_requests r ON o.id = r.order_id AND r.decision IN ('pending', 'approved')
      WHERE o.shop_id = ?
        AND o.status = 'delivered'
        AND o.payout_id IS NULL
        AND o.delivered_at <= DATE_SUB(NOW(), INTERVAL ? DAY)
        AND r.id IS NULL`;
    const returnedCod = `
      SELECT o.*, SUM(f.amount) AS refund_amount, 1 AS is_return
      FROM orders o
      JOIN return_requests r ON o.id = r.order_id AND r.decision = 'approved'
      JOIN refunds f ON f.order_id = o.id AND f.status = 'processed' AND f.refund_method <> 'cash'
      WHERE o.shop_id = ?
        AND o.payment_method = 'cod'
        AND o.delivered_by_seller = 1
        AND o.payout_id IS NULL
      GROUP BY o.id`;
    const sql = `${delivered} UNION ALL ${returnedCod} ORDER BY delivered_at ASC`;
    const params = [shopId, parseInt(returnWindowDays, 10), shopId];
    const rows = conn ? (await conn.query(sql, params))[0] : await query(sql, params);

    return rows.map((o) => {
      const round = (n) => parseFloat(n.toFixed(2));
      const isReturn = Number(o.is_return) === 1;
      const bySeller = Number(o.delivered_by_seller) === 1;
      const sales = isReturn ? 0 : round(parseFloat(o.item_total) + (bySeller ? parseFloat(o.delivery_fee) : 0));
      const commission = isReturn ? 0 : parseFloat(o.commission_amount);
      const cashHeld = !isReturn && bySeller && o.payment_method === 'cod' ? parseFloat(o.total_amount) : 0;
      const refunds = parseFloat(o.refund_amount);
      return {
        ...o,
        sales_amount: sales,
        commission_due: commission,
        cash_held: cashHeld,
        refund_amount: refunds,
        net_amount: round(sales - commission - cashHeld - refunds)
      };
    });
  }

  static async linkOrdersToPayout(payoutId, orderIds, conn = null) {
    if (!orderIds || orderIds.length === 0) return;
    const executor = conn || { query };
    const placeholders = orderIds.map(() => '?').join(',');
    return await executor.query(
      `UPDATE orders SET payout_id = ? WHERE id IN (${placeholders})`,
      [payoutId, ...orderIds]
    );
  }

  static async getOrdersForPayout(payoutId) {
    return await query(
      `SELECT id, order_number, item_total, delivery_fee, commission_rate,
              commission_amount, total_amount, payment_method, delivered_at
       FROM orders 
       WHERE payout_id = ?
       ORDER BY delivered_at ASC`,
      [payoutId]
    );
  }

  static async updateStatus(id, status, details = {}, conn = null) {
    const executor = conn || { query };
    return await executor.query(
      `UPDATE seller_payouts 
       SET status = ?,
           bank_transfer_ref = COALESCE(?, bank_transfer_ref),
           approved_by_admin_id = COALESCE(?, approved_by_admin_id),
           paid_at = COALESCE(?, paid_at),
           statement_notes = COALESCE(?, statement_notes)
       WHERE id = ?`,
      [
        status,
        details.bank_transfer_ref || null,
        details.approved_by_admin_id || null,
        details.paid_at || null,
        details.statement_notes || null,
        id
      ]
    );
  }
}

module.exports = PayoutModel;
