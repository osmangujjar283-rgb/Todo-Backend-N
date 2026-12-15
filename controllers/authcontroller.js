
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const generateToken = require("../config/jwt");
const AppError = require("../utils/AppError");
const crypto = require("crypto");

const { saveRefreshToken, getRefreshToken, revokeRefreshToken, logoutRefreshToken, getClient, revokeAllUserTokens } = require("../index");
const {
    generateRefreshToken
} = require("../utils/tokenUtils");
const { trace } = require("console");


async function signup(req, res, next) {
    try {
        // 1. Get user data
        const { name, email, password } = req.body;

        // 2. Validate input
        if (!name || !email || !password) {
            return next(
                new AppError("Name, email and password are required", 400)
            );
        }

        // 3. Check existing user
        const existingUser = await pool.query(
            "SELECT id FROM users WHERE email = $1",
            [email]
        );

        if (existingUser.rows.length > 0) {
            return next(
                new AppError("Email already registered", 409)
            );
        }

        // 4. Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // 5. Save user in PostgreSQL
        const result = await pool.query(
            `INSERT INTO users (name, email, password)
             VALUES ($1, $2, $3)
             RETURNING id, name, email, created_at`,
            [name, email, hashedPassword]
        );

        const user = result.rows[0];

        // 6. Generate JWT using actual database ID
        const token = generateToken(user.id);
        // 7. Generate Refresh Token
        const { refreshToken, tokenHash } = generateRefreshToken();

        // 8. Save hashed Refresh Token in PostgreSQL
        await saveRefreshToken(user.id, tokenHash);

        //
        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        // 7. Send response
        res.status(201).json({
            status: "success",
            token,
            user
        });

    } catch (error) {
        next(error);
    }
}




//LOGIN  FORM //
async function login(req, res, next) {
    try {
        const { email, password } = req.body;

        // 1. Validate input
        if (!email || !password) {
            return next(
                new AppError("Email and password are required", 400)
            );
        }

        // 2. Find existing user
        const result = await pool.query(
            `SELECT id, name, email, password
             FROM users
             WHERE email = $1`,
            [email]
        );

        if (result.rows.length === 0) {
            return next(
                new AppError("Invalid email or password", 401)
            );
        }

        const user = result.rows[0];

        // 3. Compare password with stored hash
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return next(
                new AppError("Invalid email or password", 401)
            );
        }

        // 4. Generate JWT
        const token = generateToken(user.id);
        // Generate Refresh Token
        const { refreshToken, tokenHash } = generateRefreshToken();
        console.log("LOGIN HASH:", tokenHash);

        // Save hashed Refresh Token in PostgreSQL
        await saveRefreshToken(user.id, tokenHash);

        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        // 5. Send response
        res.status(200).json({
            status: "success",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        next(error);
    }
}


async function logout(req, res, next) {
    try {
        // 1. Read Refresh Token from cookie
        const refreshToken = req.cookies?.refreshToken;

        if (refreshToken) {
            // 2. Hash Refresh Token
            const tokenHash = crypto
                .createHash("sha256")
                .update(refreshToken)
                .digest("hex");
                console.log("REFRESH HASH:", tokenHash);

            // 3. Revoke Refresh Token
            await logoutRefreshToken(tokenHash);
        }

        // 4. Clear Refresh Token cookie
        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict"
        });

        // 5. Send response
        res.status(200).json({
            status: "success",
            message: "Logged out successfully"
        });

    } catch (error) {
        next(error);
    }
}

// //MORE SECURE  USING  DATABASE TRANSECTION//
async function refresh(req, res, next) {
    let client;
    let transactionStarted = false;

    try {
        // 1. Get database client
        client = await getClient();

        // 2. Start transaction
        await client.query("BEGIN");
        transactionStarted = true;

        // 3. Get refresh token from cookie
        const refreshToken = req.cookies?.refreshToken;

        if (!refreshToken) {
            throw new AppError("Refresh token is missing.", 401);
        }

        // 4. Hash incoming refresh token
        const tokenHash = crypto
            .createHash("sha256")
            .update(refreshToken)
            .digest("hex");

        // 5. Verify old token using same client
        const storedToken = await getRefreshToken(tokenHash, client);
        console.log("Incoming token hash:", tokenHash);
        console.log("Database token record:", storedToken);

        if (!storedToken) {
            throw new AppError("Invalid refresh token.", 401);
        }

        
        if (storedToken.revoked_at) {

            // Revoke all active refresh tokens belonging to this user
            await revokeAllUserTokens(storedToken.user_id, client);

            // Permanently save the security changes
            await client.query("COMMIT");
            transactionStarted = false;

            throw new AppError(
                "Refresh token reuse detected. Please login again.",
                401
            );
        }

        // Check if token has expired
        if (new Date(storedToken.expires_at) <= new Date()) {
            throw new AppError("Refresh token has expired.", 401);
        }

        // 6. Revoke old token
        await revokeRefreshToken(tokenHash, client);

        // 7. Generate new refresh token
        const {
            refreshToken: newRefreshToken,
            tokenHash: newTokenHash
        } = generateRefreshToken();

        // 8. Save new refresh token
        await saveRefreshToken(
            storedToken.user_id,
            newTokenHash,
            client
        );

        // 9. Generate new access token
        const accessToken = generateToken(storedToken.user_id);

        // 10. Commit transaction
        await client.query("COMMIT");
        transactionStarted = false;

        // 11. Set new refresh cookie
        res.cookie("refreshToken", newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        res.status(200).json({
            status: "success",
            token: accessToken
        });
        //ROALL BACKE FAIL CHANCE HANDLE //
    } catch (error) {

        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Rollback failed:", rollbackError);
            }
        }

        next(error);
    } finally {

        // Release database connection
        if (client) {
            client.release();
        }
    }


}







module.exports = { signup, login, refresh, logout }