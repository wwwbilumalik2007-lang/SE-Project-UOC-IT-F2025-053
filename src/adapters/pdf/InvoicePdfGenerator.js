/**
 * PDF Invoice Generator (FR-54)
 * Generates official, downloadable order invoices using pdfkit.
 */

const PDFDocument = require('pdfkit');

class InvoicePdfGenerator {
  /**
   * Stream PDF invoice directly to Express response
   * @param {Object} order - Full order object with items, shop, customer, and payment info
   * @param {Object} res - Express response stream
   */
  static generateInvoiceStream(order, res) {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    // Stream directly to response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Invoice-${order.order_number}.pdf"`
    );
    doc.pipe(res);

    // 1. Header & Branding
    doc
      .fillColor('#4e6328')
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('SHOPPING WOPPING', 40, 40)
      .fontSize(11)
      .fillColor('#555555')
      .font('Helvetica')
      .text('Your Online Marketplace', 40, 65)
      ;

    // Invoice badge on top right
    doc
      .fillColor('#2e7d32')
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('TAX INVOICE / RECEIPT', 360, 40, { align: 'right' })
      .fillColor('#333333')
      .fontSize(9)
      .font('Helvetica')
      .text(`Invoice No: INV-${order.order_number}`, 360, 62, { align: 'right' })
      .text(`Order Date: ${new Date(order.placed_at).toLocaleDateString()}`, 360, 75, { align: 'right' })
      .text(`Status: ${order.status.toUpperCase()} (${order.payment_status.toUpperCase()})`, 360, 88, { align: 'right' });

    doc.moveTo(40, 105).lineTo(555, 105).strokeColor('#e0e0e0').stroke();

    // 2. Seller and Customer Information Columns
    const yStart = 115;
    // Seller Info (Left)
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .fillColor('#4e6328')
      .text('SOLD BY (MERCHANT):', 40, yStart)
      .font('Helvetica-Bold')
      .fillColor('#222222')
      .text(order.shop_name || 'Verified Marketplace Store', 40, yStart + 15)
      .font('Helvetica')
      .fillColor('#555555')
      .text(order.shop_address || 'Chakwal, Punjab, Pakistan', 40, yStart + 28)
      .text(`Contact: ${order.shop_phone || '0543-123456'}`, 40, yStart + 41);

    // Customer Info (Right)
    doc
      .font('Helvetica-Bold')
      .fillColor('#4e6328')
      .text('BILL TO & SHIP TO:', 320, yStart)
      .font('Helvetica-Bold')
      .fillColor('#222222')
      .text(order.recipient_name || order.customer_name, 320, yStart + 15)
      .font('Helvetica')
      .fillColor('#555555')
      .text(`Phone: ${order.recipient_phone}`, 320, yStart + 28)
      .text(`Address: ${order.shipping_address}, ${order.shipping_city}`, 320, yStart + 41, { width: 235 });

    doc.moveTo(40, yStart + 80).lineTo(555, yStart + 80).strokeColor('#e0e0e0').stroke();

    // 3. Payment Method & Details Box
    const payY = yStart + 90;
    doc
      .rect(40, payY, 515, 26)
      .fillColor('#f8f9fa')
      .fill();

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#333333')
      .text('Payment Method:', 50, payY + 8)
      .font('Helvetica')
      .text((order.payment_method || 'COD').toUpperCase(), 135, payY + 8)
      .font('Helvetica-Bold')
      .text('Payment Status:', 240, payY + 8)
      .font('Helvetica')
      .fillColor(order.payment_status === 'paid' ? '#2e7d32' : '#e65100')
      .text((order.payment_status || 'unpaid').toUpperCase(), 325, payY + 8)
      .font('Helvetica-Bold')
      .fillColor('#333333')
      .text('Paid At:', 410, payY + 8)
      .font('Helvetica')
      .text(order.paid_at ? new Date(order.paid_at).toLocaleDateString() : 'Pending/COD', 455, payY + 8);

    // 4. Order Items Table Header
    const tableTop = payY + 40;
    doc
      .rect(40, tableTop, 515, 22)
      .fillColor('#4e6328')
      .fill();

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#ffffff')
      .text('#', 50, tableTop + 6)
      .text('Item Description', 80, tableTop + 6)
      .text('Unit Price', 340, tableTop + 6, { align: 'right', width: 60 })
      .text('Qty', 415, tableTop + 6, { align: 'center', width: 40 })
      .text('Total (PKR)', 470, tableTop + 6, { align: 'right', width: 75 });

    // 5. Order Items Table Rows
    let currentY = tableTop + 24;
    const items = order.items || [];

    doc.font('Helvetica').fontSize(9).fillColor('#333333');

    items.forEach((item, index) => {
      const lineTotal = (parseFloat(item.unit_price) * parseInt(item.quantity, 10)).toFixed(2);
      const isEven = index % 2 === 0;

      if (isEven) {
        doc.rect(40, currentY, 515, 20).fillColor('#fdfdfd').fill();
      }

      doc
        .fillColor('#333333')
        .text(String(index + 1), 50, currentY + 5)
        .text(item.product_title || item.title || 'Product Item', 80, currentY + 5, { width: 250, ellipsis: true })
        .text(`Rs. ${parseFloat(item.unit_price).toFixed(2)}`, 340, currentY + 5, { align: 'right', width: 60 })
        .text(String(item.quantity), 415, currentY + 5, { align: 'center', width: 40 })
        .text(`Rs. ${lineTotal}`, 470, currentY + 5, { align: 'right', width: 75 });

      currentY += 20;
    });

    doc.moveTo(40, currentY + 5).lineTo(555, currentY + 5).strokeColor('#cccccc').stroke();

    // 6. Summary Totals Box
    const sumY = currentY + 15;
    const rightColX = 380;
    const valColX = 475;

    doc.font('Helvetica').fontSize(9).fillColor('#555555');
    doc.text('Items Subtotal:', rightColX, sumY, { align: 'right', width: 85 });
    doc.text(`Rs. ${parseFloat(order.item_total).toFixed(2)}`, valColX, sumY, { align: 'right', width: 80 });

    doc.text('Delivery Fee:', rightColX, sumY + 15, { align: 'right', width: 85 });
    doc.text(`Rs. ${parseFloat(order.delivery_fee).toFixed(2)}`, valColX, sumY + 15, { align: 'right', width: 80 });

    if (parseFloat(order.discount_amount || 0) > 0) {
      doc.text('Discount:', rightColX, sumY + 30, { align: 'right', width: 85 });
      doc.text(`-Rs. ${parseFloat(order.discount_amount).toFixed(2)}`, valColX, sumY + 30, { align: 'right', width: 80 });
    }

    doc.moveTo(380, sumY + 48).lineTo(555, sumY + 48).strokeColor('#4e6328').stroke();

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#4e6328')
      .text('Grand Total:', rightColX, sumY + 55, { align: 'right', width: 85 })
      .text(`Rs. ${parseFloat(order.total_amount).toFixed(2)}`, valColX, sumY + 55, { align: 'right', width: 80 });

    // 7. Footer & Return Policy Disclaimer
    const footerY = 720;
    doc.moveTo(40, footerY).lineTo(555, footerY).strokeColor('#e0e0e0').stroke();

    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#666666')
      .text('RETURN & REPLACEMENT POLICY:', 40, footerY + 8)
      .font('Helvetica')
      .text(
        'Customers can request a return or dispute within 3 calendar days of delivery via their online account portal. ' +
        'Items must remain in original delivered condition with packaging intact. ' +
        'This is a system-generated electronic tax invoice and requires no physical signature.',
        40,
        footerY + 18,
        { width: 515, lineGap: 2 }
      );

    doc.end();
  }
}

module.exports = InvoicePdfGenerator;
