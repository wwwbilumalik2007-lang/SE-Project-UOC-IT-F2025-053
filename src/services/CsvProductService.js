/**
 * CSV Product Import & Export Service (FR-60, FR-67)
 * Implements row-level validation and detailed error reporting.
 */

const { query } = require('../../config/database');
const ProductModel = require('../models/ProductModel');

class CsvProductService {
  /**
   * Parse a CSV string into an array of objects
   */
  static parseCsv(csvText) {
    const lines = csvText.trim().split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
    const rows = [];

    for (let i = 1; i < lines.length; i++) {
      // Basic comma split respecting quoted strings
      const rawCols = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || lines[i].split(',');
      const row = {};
      headers.forEach((h, idx) => {
        let val = rawCols[idx] !== undefined ? rawCols[idx].trim() : '';
        val = val.replace(/^["']|["']$/g, '');
        row[h] = val;
      });
      rows.push(row);
    }
    return rows;
  }

  /**
   * Bulk import products from CSV with row-level error validation (FR-60)
   */
  static async importProducts(shopId, csvText) {
    const rows = this.parseCsv(csvText);
    if (!rows.length) {
      throw new Error('CSV file is empty or missing data rows.');
    }

    const categories = await query('SELECT id, name FROM categories WHERE is_active = 1');
    const validCategoryIds = new Set(categories.map(c => c.id));

    const results = {
      totalRows: rows.length,
      importedCount: 0,
      failedCount: 0,
      errors: []
    };

    for (let index = 0; index < rows.length; index++) {
      const rowNumber = index + 2; // Line 1 is headers
      const row = rows[index];
      const rowErrors = [];

      // Validate Name
      if (!row.name || row.name.trim().length < 2) {
        rowErrors.push('Product name is required (min 2 characters).');
      }

      // Validate Category ID
      const catId = parseInt(row.category_id, 10);
      if (isNaN(catId) || !validCategoryIds.has(catId)) {
        rowErrors.push(`Category ID '${row.category_id}' is invalid or inactive.`);
      }

      // Validate Price
      const price = parseFloat(row.price);
      if (isNaN(price) || price <= 0) {
        rowErrors.push('Price must be a positive number greater than 0.');
      }

      // Validate Stock
      const stock = parseInt(row.stock_qty || 0, 10);
      if (isNaN(stock) || stock < 0) {
        rowErrors.push('Stock quantity must be 0 or higher.');
      }

      if (rowErrors.length > 0) {
        results.failedCount++;
        results.errors.push({
          rowNumber,
          productName: row.name || 'Unnamed',
          errors: rowErrors
        });
        continue;
      }

      try {
        const slug = (row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.floor(1000 + Math.random() * 9000)).slice(0, 100);
        const sku = row.sku ? row.sku.trim() : `SKU-CSV-${Date.now().toString().slice(-5)}-${Math.floor(100 + Math.random() * 900)}`;
        await ProductModel.create({
          shopId,
          categoryId: catId,
          name: row.name.trim(),
          slug,
          sku,
          description: row.description || '',
          price,
          salePrice: null, // sale prices are admin-managed
          stockQty: stock,
          unit: row.unit || 'piece',
          imageUrl: row.image_url || '/images/default-product.png',
          isActive: 1
        });
        results.importedCount++;
      } catch (err) {
        results.failedCount++;
        results.errors.push({
          rowNumber,
          productName: row.name,
          errors: [err.message]
        });
      }
    }

    return results;
  }

  /**
   * Export products for a shop as a CSV string (FR-67)
   */
  static async exportProducts(shopId) {
    const products = await query(
      `SELECT p.name, p.category_id, c.name as category_name, p.price, p.sale_price, p.stock_qty, p.unit, p.description, p.image_url
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.shop_id = ?
       ORDER BY p.id ASC`,
      [shopId]
    );

    const headers = ['name', 'category_id', 'category_name', 'price', 'sale_price', 'stock_qty', 'unit', 'description', 'image_url'];
    let csv = headers.join(',') + '\n';

    for (const p of products) {
      const row = [
        `"${(p.name || '').replace(/"/g, '""')}"`,
        p.category_id,
        `"${(p.category_name || '').replace(/"/g, '""')}"`,
        p.price,
        p.sale_price || '',
        p.stock_qty,
        `"${(p.unit || '').replace(/"/g, '""')}"`,
        `"${(p.description || '').replace(/"/g, '""')}"`,
        `"${(p.image_url || '').replace(/"/g, '""')}"`
      ];
      csv += row.join(',') + '\n';
    }

    return csv;
  }

  /**
   * Return empty template CSV with headers and a sample row
   */
  static getSampleTemplate() {
    return 'name,category_id,price,sale_price,stock_qty,unit,description,image_url\n' +
           '"Sample Rice Basmati 1kg",1,350.00,320.00,50,"kg","Premium Super Basmati Rice from Chakwal","/images/sample.jpg"\n' +
           '"Mustard Oil Pure 1L",1,550.00,,30,"liter","Fresh cold-pressed mustard oil","/images/oil.jpg"\n';
  }
}

module.exports = CsvProductService;