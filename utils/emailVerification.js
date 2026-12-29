const crypto = require("crypto");

// Generate secure verification token
function generateVerificationToken() {
    const token = crypto.randomBytes(32).toString("hex");

    // Hash token before saving in database
    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    return { token, tokenHash };
}

module.exports = generateVerificationToken;
