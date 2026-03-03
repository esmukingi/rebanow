const { pool } = require('../config/database');

/**
 * POST /api/subscribe/whatsapp
 * Subscribe a phone number to WhatsApp updates
 */
async function subscribeWhatsApp(req, res, next) {
  try {
    const { phone, country_code } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        error: { message: 'Phone number is required' }
      });
    }

    // Validate phone format (basic validation)
    const phoneRegex = /^[0-9]{8,12}$/;
    if (!phoneRegex.test(phone.replace(/\D/g, ''))) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid phone number format' }
      });
    }

    const countryCode = country_code || '+250';
    const fullPhone = `${countryCode}${phone}`;

    // Check if already subscribed
    const [existing] = await pool.query(
      `SELECT id, status FROM whatsapp_subscribers WHERE phone = ? AND country_code = ?`,
      [phone, countryCode]
    );

    if (existing.length > 0) {
      if (existing[0].status === 'active') {
        return res.json({
          success: true,
          message: 'You are already subscribed to WhatsApp updates'
        });
      } else {
        // Reactivate subscription
        await pool.query(
          `UPDATE whatsapp_subscribers SET status = 'active', unsubscribed_at = NULL WHERE id = ?`,
          [existing[0].id]
        );
        return res.json({
          success: true,
          message: 'Your WhatsApp subscription has been reactivated!'
        });
      }
    }

    // Insert new subscription
    await pool.query(
      `INSERT INTO whatsapp_subscribers (phone, country_code, status) VALUES (?, ?, 'active')`,
      [phone, countryCode]
    );

    res.status(201).json({
      success: true,
      message: 'Successfully subscribed to WhatsApp updates!'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/subscribe/whatsapp/unsubscribe
 * Unsubscribe from WhatsApp updates
 */
async function unsubscribeWhatsApp(req, res, next) {
  try {
    const { phone, country_code } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        error: { message: 'Phone number is required' }
      });
    }

    const countryCode = country_code || '+250';

    await pool.query(
      `UPDATE whatsapp_subscribers SET status = 'unsubscribed', unsubscribed_at = NOW() 
       WHERE phone = ? AND country_code = ? AND status = 'active'`,
      [phone, countryCode]
    );

    res.json({
      success: true,
      message: 'You have been unsubscribed from WhatsApp updates'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  subscribeWhatsApp,
  unsubscribeWhatsApp
};
