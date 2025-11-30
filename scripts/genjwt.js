const jwt = require('jsonwebtoken');
const secret = process.env.JWT_SECRET || 'local-dev-secret-please-change';
const userId = process.argv[2] || 'dev-user';
const token = jwt.sign({ userId }, secret, { expiresIn: '7d' });
console.log(token);
