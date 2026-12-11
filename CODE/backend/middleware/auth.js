const requireRole = (role) => (req, res, next) =>
  req.session.role === role ? next() : res.status(401).json({ error: 'Login required' });

module.exports = { student: requireRole('student'), recruiter: requireRole('recruiter') };
