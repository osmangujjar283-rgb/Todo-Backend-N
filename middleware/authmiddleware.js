

//more secure//

const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const AppError = require("../utils/AppError");

async function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return next(
                new AppError("Please login first. Token is missing.", 401)
            );
        }

        const token = authHeader.split(" ")[1];

        // Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Check whether user still exists
        const result = await pool.query(
            `SELECT id, name, email
             FROM users
             WHERE id = $1`,
            [decoded.id]
        );

        if (result.rows.length === 0) {
            return next(
                new AppError("User no longer exists. Please login again.", 401)
            );
        }

        // Attach database user to request
        req.user = result.rows[0];

        next();

    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return next(
                new AppError("Invalid or expired token. Please login again.", 401)
            );
        }

        next(error);
    }
}

module.exports = authMiddleware;
