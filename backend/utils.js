const crypto = require("crypto");
const bcrypt = require("bcrypt");

function generateOtp(length = 6) {
  let otp = "";
  for (let i = 0; i < length; i++) otp += Math.floor(Math.random() * 10);
  return otp;
}

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

function maskEmail(email) {
  const [local, domain] = email.split("@");
  const maskedLocal = local.length <= 2 ? local[0] + "*" : local[0] + "*".repeat(Math.max(1, local.length - 2)) + local.slice(-1);
  return `${maskedLocal}@${domain}`;
}

function nowISO() {
  return new Date().toISOString();
}

module.exports = { generateOtp, hashPassword, comparePassword, hashOtp, maskEmail, nowISO };
