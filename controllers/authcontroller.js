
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
const sendOTPEmail = require("../utils/emailService");
// const sendVerificationEmail = require("../utils/emailService");
// const generateVerificationToken = require("../utils/emailVerification");
// const { default: App } = require("../frontend/src/App");
// const strict = require("assert/strict");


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


        // 6. Generate 6-digit OTP
        const otp = crypto.randomInt(100000, 1000000).toString();

        // 7. Hash OTP
        const otpHash = await bcrypt.hash(otp, 12);


        // 8. Save OTP hash in database
        await pool.query(
            `INSERT INTO email_verification_otps
         (user_id, otp_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '5 minutes')
         ON CONFLICT (user_id)
         DO UPDATE SET
        otp_hash = EXCLUDED.otp_hash,
        expires_at = EXCLUDED.expires_at,
        attempts = 0,
        used_at = NULL,
        created_at = NOW()`,
            [user.id, otpHash]
        );

        await sendOTPEmail(email, otp);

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


async function resendOTP(req, res, next) {
    try {
        // 1. Get email from request body
        const { email } = req.body;

        // 2. Validate email
        if (!email) {
            return next(
                new AppError("Email is required", 400)
            );
        }

        // 3. Find user
        const result = await pool.query(
            `SELECT id,email, email_verified
         FROM users
         WHERE email = $1`,
            [email]
        );

        if (result.rows.length === 0) {
            return next(
                new AppError("User not found", 404)
            );
        }

        const user = result.rows[0];
        // 4. Check email verification status
        if (user.email_verified) {
            return next(
                new AppError("Email is already verified", 400)
            );
        }

        // 5. Check existing OTP record
        const otpResult = await pool.query(
            `SELECT created_at
         FROM email_verification_otps
         WHERE user_id = $1`,
            [user.id]
        );

        // 6. Check 60-second cooldown
        if (otpResult.rows.length > 0) {
            const createdAt = new Date(otpResult.rows[0].created_at);
            const currentTime = new Date();

            const elapsedSeconds =
                (currentTime - createdAt) / 1000;

            if (elapsedSeconds < 60) {
                return next(
                    new AppError(
                        "Please wait before requesting another OTP",
                        429
                    )
                );
            }
        }
        // 7. Generate new 6-digit OTP
        const otp = crypto.randomInt(100000, 1000000).toString();

        // 8. Hash new OTP
        const otpHash = await bcrypt.hash(otp, 12);


        // 9. Update or insert new OTP
        await pool.query(
            `INSERT INTO email_verification_otps
     (user_id, otp_hash, expires_at, attempts, used_at, created_at)
     VALUES (
        $1,
        $2,
        NOW() + INTERVAL '5 minutes',
        0,
        NULL,
        NOW()
     )
     ON CONFLICT (user_id)
     DO UPDATE SET
        otp_hash = EXCLUDED.otp_hash,
        expires_at = EXCLUDED.expires_at,
        attempts = 0,
        used_at = NULL,
        created_at = NOW()`,
            [user.id, otpHash]
        );
        // 10. Send new OTP to user's email
        await sendOTPEmail(user.email, otp);

        res.status(200).json({
            status: "success",
            message: "A new verification OTP has been sent to your email."
        });

        // Next step...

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

        if (!user.password) {
            return next(
                new AppError("This  account  use  google login .Please login with google", 401)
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
    const client = await pool.connect();

    try {
        // 1. Get email and OTP from request body
        const { email, otp } = req.body;

        // 2. Validate input
        if (!email || !otp) {
            return next(
                new AppError("Email and OTP are required", 400)
            );
        }

        if (!/^\d{6}$/.test(otp)) {
            return next(
                new AppError("OTP must be a 6-digit number", 400)
            );
        }

        await client.query("BEGIN");

        // 3. Find user's OTP record
        const result = await client.query(
            `SELECT
                otp.id,
                otp.user_id,
                otp.otp_hash,
                otp.expires_at,
                otp.attempts,
                otp.used_at,
                u.email_verified
             FROM email_verification_otps otp
             JOIN users u ON u.id = otp.user_id
             WHERE u.email = $1
             FOR UPDATE OF otp`,
            [email]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");

            return next(
                new AppError("OTP not found. Please request a new OTP.", 400)
            );
        }

        const verification = result.rows[0];

        // 4. Check if email is already verified
        if (verification.email_verified) {
            await client.query("ROLLBACK");

            return next(
                new AppError("Email is already verified", 400)
            );
        }

        // 5. Check if OTP was already used
        if (verification.used_at) {
            await client.query("ROLLBACK");

            return next(
                new AppError("This OTP has already been used", 400)
            );
        }

        // 6. Check OTP expiry
        if (new Date(verification.expires_at) <= new Date()) {
            await client.query("ROLLBACK");

            return next(
                new AppError("OTP has expired. Please request a new OTP.", 400)
            );
        }

        // 7. Check maximum attempts
        if (verification.attempts >= 5) {
            await client.query("ROLLBACK");

            return next(
                new AppError("Too many incorrect attempts. Please request a new OTP.", 429)
            );
        }

        // 8. Compare submitted OTP with stored hash
        const isOTPValid = await bcrypt.compare(
            otp,
            verification.otp_hash
        );

        // 9. Handle incorrect OTP
        if (!isOTPValid) {
            await client.query(
                `UPDATE email_verification_otps
                 SET attempts = attempts + 1
                 WHERE id = $1`,
                [verification.id]
            );

            await client.query("COMMIT");

            return next(
                new AppError("Invalid OTP", 400)
            );
        }

        // 10. Verify user's email
        await client.query(
            `UPDATE users
             SET email_verified = TRUE
             WHERE id = $1`,
            [verification.user_id]
        );

        // 11. Mark OTP as used
        await client.query(
            `UPDATE email_verification_otps
             SET used_at = NOW()
             WHERE id = $1`,
            [verification.id]
        );

        // 12. Commit database changes
        await client.query("COMMIT");

        // 13. Send success response
        res.status(200).json({
            status: "success",
            message: "Email verified successfully. You can now log in."
        });

    } catch (error) {
        await client.query("ROLLBACK");
        next(error);

    } finally {
        client.release();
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







module.exports = { signup, login, refresh, logout, verifyEmail, googleAuth,resendOTP }