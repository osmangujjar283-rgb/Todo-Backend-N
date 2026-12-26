
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const generateToken = require("../config/jwt");
const AppError = require("../utils/AppError");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");

const { saveRefreshToken, getRefreshToken, revokeRefreshToken, logoutRefreshToken, getClient, revokeAllUserTokens } = require("../index");
const {
    generateRefreshToken
} = require("../utils/tokenUtils");
const sendVerificationEmail = require("../utils/emailService");
const generateVerificationToken = require("../utils/emailVerification");


const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

async function googleAuth(req, res, next) {
    try {
        const { credential } = req.body;

        if (!credential) {
            return next(
                new AppError("Google credential is required", 400)
            );
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();
        if (!payload || !payload.email_verified) {
            return next(
                new AppError("Google email is not verified", 403)
            );
        }

        const { sub, email, name } = payload;
        const result = await pool.query(
            "SELECT id, name, email FROM users WHERE google_id = $1",
            [sub]
        );

        let user = result.rows[0];
        if (!user) {
            const existingUser = await pool.query(
                "SELECT id FROM users WHERE email = $1",
                [email]
            );
            const newUser = await pool.query(
                `INSERT INTO users
                (name, email, password, google_id, provider, email_verified)
                VALUES ($1, $2, NULL, $3, 'google', TRUE)
                RETURNING id, name, email`,
                [name || email, email, sub]
            );

            user = newUser.rows[0];

            if (existingUser.rows.length > 0) {
                return next(
                    new AppError(
                        "Email already registered. Please use your original login method.",
                        409
                    )
                );
            }
        }
        const token = generateToken(user.id);
        const { refreshToken, tokenHash } = generateRefreshToken();

        await saveRefreshToken(user.id, tokenHash);
        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });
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
        console.log("Existing user:", existingUser.rows);

        if (existingUser.rows.length > 0) {
            return next(
                new AppError("Email already registered", 409)
            );
        }

        // 4. Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // 5. Save new user as unverified
        const result = await pool.query(
            `INSERT INTO users (name, email, password, email_verified)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, email, created_at`,
            [name, email, hashedPassword, false]
        );

        const user = result.rows[0];

        // 6. Generate verification token
        const { token, tokenHash } = generateVerificationToken();

        // 7. Set token expiry (15 minutes)
        await pool.query(
            `INSERT INTO email_verification_tokens
             (user_id, token_hash, expires_at)
             VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
            [user.id, tokenHash]
        );

        // 8. Create verification URL
        const backendUrl = process.env.BACKEND_URL || "http://localhost:3000";

        const verificationUrl =
            `${backendUrl}/api/auth/verify-email?token=${token}`;

        // 9. Send verification email
        await sendVerificationEmail(email, verificationUrl);

        // 10. Send response
        res.status(201).json({
            status: "success",
            message: "Account created. Please check your email to verify your account."
        });

    } catch (error) {
        console.error("SIGNUP ACTUAL ERROR:", error);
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
            `SELECT id, name, email, password,email_verified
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
        //check   if user have  a password //

        if(!user.password){
            return next(
                new AppError("This  account  use  google login .Please login with google",401)
            );
        }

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
        // Check email verification
        if (!user.email_verified) {
            return next(
                new AppError("Please verify your email before logging in", 403)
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
async function verifyEmail(req, res, next) {
    try {
        // 1. Get token from URL
        const { token } = req.query;

        if (!token) {
            return next(
                new AppError("Verification token is required", 400)
            );
        }

        // 2. Hash received token
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // 3. Find token in database
        const result = await pool.query(
            `SELECT id, user_id
             FROM email_verification_tokens
             WHERE token_hash = $1
             AND expires_at > NOW()`,
            [tokenHash]
        );

        if (result.rows.length === 0) {
            return next(
                new AppError("Invalid or expired verification link", 400)
            );
        }

        const verification = result.rows[0];

        // 4. Verify user email
        await pool.query(
            `UPDATE users
             SET email_verified = TRUE
             WHERE id = $1`,
            [verification.user_id]
        );

        // 5. Delete used verification token
        await pool.query(
            `DELETE FROM email_verification_tokens
             WHERE user_id = $1`,
            [verification.user_id]
        );

        // 6. Send success response
        res.status(200).json({
            status: "success",
            message: "Email verified successfully. You can now log in."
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







module.exports = { signup, login, refresh, logout, verifyEmail,googleAuth }