const { v4: uuidv4 } = require('uuid');

function generateCode(prefix = '', length = 5) {
  // Simple alphanumeric code generator
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}${out}`;
}

module.exports = { generateCode };
