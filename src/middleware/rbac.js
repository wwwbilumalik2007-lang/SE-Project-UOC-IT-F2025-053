/**
 * Role-Based Access Control (RBAC) Middleware
 * Enforces BR-8: Each user can use only the functions of their own role
 */

const { ROLES } = require('../../config/constants');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.session.user) {
      if (req.xhr || req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, error: 'Authentication required' });
      }
      return res.redirect(`/auth/login?redirect=${encodeURIComponent(req.originalUrl)}`);
    }

    const userRole = req.session.user.role;
    if (!allowedRoles.includes(userRole)) {
      if (req.xhr || req.path.startsWith('/api/')) {
        return res.status(403).json({
          success: false,
          error: `Access denied. Requires role: [${allowedRoles.join(', ')}]`
        });
      }
      return res.status(403).render('auth/access-denied', {
        title: 'Access Denied',
        message: `Your account role (${userRole}) does not have permission to view this page.`,
        currentUser: req.session.user
      });
    }

    next();
  };
}

module.exports = {
  requireRole,
  isCustomer: requireRole(ROLES.CUSTOMER),
  isSeller: requireRole(ROLES.SELLER),
  isAdmin: requireRole(ROLES.ADMIN)
};
