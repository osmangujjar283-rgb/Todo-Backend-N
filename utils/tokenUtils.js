const crypto = require("crypto");

function generateRefreshToken() {

    // 1. Generate random token
    const refreshToken = crypto
        .randomBytes(64)
        .toString("hex");

    // 2. Hash the refresh token
    const tokenHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");

    // 3. Return both values
    return {
        refreshToken,
        tokenHash
    };
}

module.exports = {
    generateRefreshToken
};
