const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'auto_part_default_jwt_secret_key_2026';

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'دەسەڵاتی چوونەژوورەوەت نییە، تکایە سەرەتا بچۆ ژوورەوە'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'تۆکنی بەسەرچوو یان نادروستە، تکایە دووبارە بچۆ ژوورەوە'
    });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'دەسەڵاتی چوونەژوورەوەت نییە، تکایە سەرەتا بچۆ ژوورەوە'
      });
    }
    const role = String(req.user.role || '').toLowerCase();
    const normalized = allowedRoles.map(r => String(r).toLowerCase());
    if (normalized.length && !normalized.includes(role)) {
      return res.status(403).json({
        success: false,
        message: 'ڕێگەت پێنەدراوە بۆ ئەنجامدانی ئەم کردارە'
      });
    }
    next();
  };
}

authMiddleware.requireRole = requireRole;
module.exports = authMiddleware;
