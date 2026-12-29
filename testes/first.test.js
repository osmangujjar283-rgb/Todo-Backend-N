
const bcrypt = require("bcryptjs");

jest.mock("../middleware/ratelimiter", () => ({
    loginlimiter: (req, res, next) => next()
}));

jest.mock("../utils/emailService", () => {
    return jest.fn().mockResolvedValue({
        id: "test-email-id"
    });
});
const request = require("supertest");
const app = require("../app");
const pool = require("../config/db");
const jwt = require("jsonwebtoken");

// Test data
let userId;
let token;
let anotherUserId;
let anotherToken;

let todoId;
let todoToDeleteId;
let anotherUserTodoId;
let userEmail;

let todoForDeleteVerificationId;

// Setup: Create test users and todos
// Setup: Create test users and todos
beforeAll(async () => {

    userEmail = `testuser_${Date.now()}@example.com`;

    const anotherEmail = `anotheruser_${Date.now()}@example.com`;

    // Create first user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Test User",
            email: userEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // Verify first test user in test database
    const firstUser = await pool.query(
        `UPDATE users
         SET email_verified = true
         WHERE email = $1
         RETURNING id`,
        [userEmail]
    );

    userId = firstUser.rows[0].id;

    // Login first user
    const loginResponse = await request(app)
        .post("/api/auth/login")
        .send({
            email: userEmail,
            password: "TestPassword123"
        });

    expect(loginResponse.statusCode).toBe(200);

    token = loginResponse.body.token;

    // Create second user
    const anotherUserResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Another Test User",
            email: anotherEmail,
            password: "TestPassword123"
        });

    expect(anotherUserResponse.statusCode).toBe(201);

    // Verify second test user
    const secondUser = await pool.query(
        `UPDATE users
         SET email_verified = true
         WHERE email = $1
         RETURNING id`,
        [anotherEmail]
    );

    anotherUserId = secondUser.rows[0].id;

    // Login second user
    const anotherLoginResponse = await request(app)
        .post("/api/auth/login")
        .send({
            email: anotherEmail,
            password: "TestPassword123"
        });

    expect(anotherLoginResponse.statusCode).toBe(200);

    anotherToken = anotherLoginResponse.body.token;

    // Create first user's Todo
    const todoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "First test todo",
            priority: "medium"
        });

    expect(todoResponse.statusCode).toBe(201);
    todoId = todoResponse.body.todo.id;

    // Create another Todo for deletion test
    const deleteTodoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "Todo to delete",
            priority: "medium"
        });

    expect(deleteTodoResponse.statusCode).toBe(201);
    todoToDeleteId = deleteTodoResponse.body.todo.id;

    // Create second user's Todo
    const anotherTodoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${anotherToken}`)
        .send({
            title: "Another user's todo",
            priority: "medium"
        });

    expect(anotherTodoResponse.statusCode).toBe(201);
    anotherUserTodoId = anotherTodoResponse.body.todo.id;

    // Create Todo for delete verification
    const verificationTodoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "Todo for delete verification",
            priority: "medium"
        });

    expect(verificationTodoResponse.statusCode).toBe(201);
    todoForDeleteVerificationId = verificationTodoResponse.body.todo.id;

});

// 1. Root route
test("GET / should return Todo Backend", async () => {
    const response = await request(app).get("/");

    expect(response.statusCode).toBe(200);
    expect(response.text).toBe("Todo Backend");
});

// 2. Unknown route
test("Unknown route should return 404", async () => {
    const response = await request(app).get("/unknown");

    expect(response.statusCode).toBe(404);
});

// 3. Request without token
test("POST /api/todos should reject request without token", async () => {
    const response = await request(app)
        .post("/api/todos")
        .send({
            title: "Learn Supertest",
            priority: "medium"
        });

    expect(response.statusCode).toBe(401);
});

// 4. Invalid token
test("POST /api/todos should reject invalid token", async () => {
    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", "Bearer invalid_token")
        .send({
            title: "Learn Jest",
            priority: "medium"
        });

    expect(response.statusCode).toBe(401);
});

// 5. Valid token
test("POST /api/todos should accept valid token", async () => {
    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "Learn Jest and Supertest",
            priority: "medium"
        });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.todo.user_id).toBe(userId);
});

// 6. Empty title
test("POST /api/todos should reject empty title", async () => {
    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "",
            priority: "medium"
        });

    expect(response.statusCode).toBe(400);
});

// 7. Number as title
test("POST /api/todos should reject number as title", async () => {
    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: 12345,
            priority: "medium"
        });

    expect(response.statusCode).toBe(400);
});

// 8. Whitespace-only title
test("POST /api/todos should reject whitespace-only title", async () => {
    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "     ",
            priority: "medium"
        });

    expect(response.statusCode).toBe(400);
});

// 9. Missing title
test("POST /api/todos should reject missing title", async () => {
    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            priority: "medium"
        });

    expect(response.statusCode).toBe(400);
});

// 10. Get all user's todos
test("GET /api/todos should return user's todos", async () => {
    const response = await request(app)
        .get("/api/todos")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body.todos)).toBe(true);
});

// 11. Get single todo
test("GET /api/todos/:id should return a single todo", async () => {
    const response = await request(app)
        .get(`/api/todos/${todoId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.todo).toBeDefined();
    expect(response.body.todo.user_id).toBe(userId);
});

// 12. Complete todo
test("PATCH /api/todos/:id/complete should complete a todo", async () => {
    const response = await request(app)
        .patch(`/api/todos/${todoId}/complete`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
});

// 13. Delete todo
test("DELETE /api/todos/:id should delete user's todo", async () => {
    const response = await request(app)
        .delete(`/api/todos/${todoToDeleteId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
});

// 14. User cannot access another user's todo
test("User should not access another user's todo", async () => {
    const response = await request(app)
        .get(`/api/todos/${anotherUserTodoId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);
});

// 15. Test database connection
test("Should connect to test database", async () => {
    const result = await pool.query(
        "SELECT current_database()"
    );

    expect(result.rows[0].current_database)
        .toBe("todo_backend_test");
});

// 16. GET todos without authentication
test("GET /api/todos should reject unauthenticated user", async () => {
    const response = await request(app)
        .get("/api/todos");

    expect(response.statusCode).toBe(401);
});

// 17. GET todos with invalid token
test("GET /api/todos should reject invalid token", async () => {
    const response = await request(app)
        .get("/api/todos")
        .set("Authorization", "Bearer invalid_token");

    expect(response.statusCode).toBe(401);
});

// 18. Expired token
test("GET /api/todos should reject expired token", async () => {
    const expiredToken = jwt.sign(
        { id: 1 },
        process.env.JWT_SECRET,
        { expiresIn: "0s" }
    );

    const response = await request(app)
        .get("/api/todos")
        .set("Authorization", `Bearer ${expiredToken}`);

    expect(response.statusCode).toBe(401);
});

// 19. GET another user's todo
test("GET /api/todos/:id should reject another user's todo", async () => {
    const response = await request(app)
        .get(`/api/todos/${anotherUserTodoId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);
});

// 20. PATCH another user's todo
test("PATCH /api/todos/:id should reject updating another user's todo", async () => {
    const response = await request(app)
        .patch(`/api/todos/${anotherUserTodoId}/complete`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);
});

// 21. DELETE another user's todo
test("DELETE /api/todos/:id should reject deleting another user's todo", async () => {
    const response = await request(app)
        .delete(`/api/todos/${anotherUserTodoId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);
});

// 22. Duplicate email
test("POST /api/auth/signup should reject duplicate email", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Duplicate User",
            email: userEmail,
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(409);
});

// 23. Login with correct credentials
test("POST /api/auth/login should login user with correct credentials", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: userEmail,
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(200);
    expect(response.body.token).toBeDefined();
});

// 24. Login with incorrect password
test("POST /api/auth/login should reject incorrect password", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: userEmail,
            password: "WrongPassword123"
        });

    expect(response.statusCode).toBe(401);
});

// 25. Login with non-existing email
test("POST /api/auth/login should reject non-existing email", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: "nonexistent_user@example.com",
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(401);
});

// 26. Signup missing name
test("POST /api/auth/signup should reject missing name", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            email: `missingname_${Date.now()}@example.com`,
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);
});

// 27. Signup invalid email
test("POST /api/auth/signup should reject invalid email", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Invalid Email User",
            email: "invalid-email",
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);
});

// 28. Signup missing email
test("POST /api/auth/signup should reject missing email", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Missing Email User",
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);
});

// 29. Signup missing password
test("POST /api/auth/signup should reject missing password", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Missing Password User",
            email: `missingpass_${Date.now()}@example.com`
        });

    expect(response.statusCode).toBe(400);
});

// 30. Signup short password
test("POST /api/auth/signup should reject short password", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Short Password User",
            email: `shortpass_${Date.now()}@example.com`,
            password: "123"
        });

    expect(response.statusCode).toBe(400);
});

// 31. Login missing email
test("POST /api/auth/login should reject missing email", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);
});

// 32. Login missing password
test("POST /api/auth/login should reject missing password", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: userEmail
        });

    expect(response.statusCode).toBe(400);
});

// 33. GET todo with invalid ID
test("GET /api/todos/:id should reject invalid ID", async () => {
    const response = await request(app)
        .get("/api/todos/abc")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(400);
});

// 34. GET non-existing todo
test("GET /api/todos/:id should return 404 for non-existing Todo", async () => {
    const response = await request(app)
        .get("/api/todos/999999999")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(404);
});

// 35. PATCH invalid ID
test("PATCH /api/todos/:id/complete should reject invalid ID", async () => {
    const response = await request(app)
        .patch("/api/todos/abc/complete")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(400);
});

// 36. DELETE invalid ID
test("DELETE /api/todos/:id should reject invalid ID", async () => {
    const response = await request(app)
        .delete("/api/todos/abc")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(400);
});

// 37. GET todo after deletion
test("GET /api/todos/:id should return 404 after Todo is deleted", async () => {

    // First delete the Todo
    const deleteResponse = await request(app)
        .delete(`/api/todos/${todoForDeleteVerificationId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(deleteResponse.statusCode).toBe(200);

    // Then try to get the same Todo
    const getResponse = await request(app)
        .get(`/api/todos/${todoForDeleteVerificationId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(getResponse.statusCode).toBe(404);
});

test("POST /api/auth/verify-email should verify email with correct OTP", async () => {

    const testEmail = `otp_test_${Date.now()}@example.com`;
    const testOTP = "123456";

    // Create test user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "OTP Test User",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // Get user ID
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    // Hash OTP
    const otpHash = await bcrypt.hash(testOTP, 12);

    // Save OTP in database
    await pool.query(
        `INSERT INTO email_verification_otps
     (user_id, otp_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '5 minutes')
     ON CONFLICT (user_id)
     DO UPDATE SET
        otp_hash = EXCLUDED.otp_hash,
        expires_at = EXCLUDED.expires_at,
        attempts = 0,
        used_at = NULL`,
        [testUserId, otpHash]
    );

    // Verify OTP
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: testOTP
        });

    expect(response.statusCode).toBe(200);

    expect(response.body.message).toBe(
        "Email verified successfully. You can now log in."
    );

    // Check database
    const result = await pool.query(
        "SELECT email_verified FROM users WHERE id = $1",
        [testUserId]
    );

    expect(result.rows[0].email_verified).toBe(true);
});
//////..........////

test("POST /api/auth/verify-email should reject incorrect OTP", async () => {

    const testEmail = `wrong_otp_${Date.now()}@example.com`;
    const correctOTP = "123456";
    const wrongOTP = "654321";

    // 1. Create test user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Wrong OTP Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Get user ID
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    // 3. Hash correct OTP
    const otpHash = await bcrypt.hash(correctOTP, 12);

    // 4. Save OTP
    await pool.query(
        `UPDATE email_verification_otps
         SET otp_hash = $1,
             expires_at = NOW() + INTERVAL '5 minutes',
             attempts = 0,
             used_at = NULL
         WHERE user_id = $2`,
        [otpHash, testUserId]
    );

    // 5. Submit incorrect OTP
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: wrongOTP
        });

    // 6. Check API response
    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid OTP");

    // 7. Check attempts in database
    const result = await pool.query(
        `SELECT otp.attempts, u.email_verified
         FROM email_verification_otps otp
         JOIN users u ON u.id = otp.user_id
         WHERE u.id = $1`,
        [testUserId]
    );

    expect(result.rows[0].attempts).toBe(1);
    expect(result.rows[0].email_verified).toBe(false);
});
//...........///
test("POST /api/auth/verify-email should reject expired OTP", async () => {

    const testEmail = `expired_otp_${Date.now()}@example.com`;

    // 1. Create test user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Expired OTP Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Get user ID
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    // 3. Expire existing OTP manually
    await pool.query(
        `UPDATE email_verification_otps
         SET expires_at = NOW() - INTERVAL '1 minute'
         WHERE user_id = $1`,
        [testUserId]
    );

    // 4. Submit OTP
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: "123456"
        });

    // 5. Check response
    expect(response.statusCode).toBe(400);

    expect(response.body.message).toBe(
        "OTP has expired. Please request a new OTP."
    );

    // 6. Check email remains unverified
    const result = await pool.query(
        "SELECT email_verified FROM users WHERE id = $1",
        [testUserId]
    );

    expect(result.rows[0].email_verified).toBe(false);
});



///.....///

test("POST /api/auth/verify-email should block after 5 incorrect attempts", async () => {

    const testEmail = `max_attempts_${Date.now()}@example.com`;

    // 1. Create test user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Maximum Attempts Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Get user ID
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    // 3. Set attempts to 5
    await pool.query(
        `UPDATE email_verification_otps
         SET attempts = 5,
             expires_at = NOW() + INTERVAL '5 minutes'
         WHERE user_id = $1`,
        [testUserId]
    );

    // 4. Submit OTP
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: "123456"
        });

    // 5. Check response
    expect(response.statusCode).toBe(429);

    expect(response.body.message).toBe(
        "Too many incorrect attempts. Please request a new OTP."
    );

    // 6. Verify attempts remain 5
    const result = await pool.query(
        `SELECT attempts
         FROM email_verification_otps
         WHERE user_id = $1`,
        [testUserId]
    );

    expect(result.rows[0].attempts).toBe(5);
});

///.....////
test("POST /api/auth/resend-otp should resend OTP successfully", async () => {

    const testEmail = `resend_otp_${Date.now()}@example.com`;

    // 1. Create test user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Resend OTP Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Make sure cooldown has passed
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    await pool.query(
        `UPDATE email_verification_otps
         SET created_at = NOW() - INTERVAL '2 minutes'
         WHERE user_id = $1`,
        [testUserId]
    );

    // 3. Request new OTP
    const response = await request(app)
        .post("/api/auth/resend-otp")
        .send({
            email: testEmail
        });

    // 4. Check response
    expect(response.statusCode).toBe(200);

    // 5. Check OTP record updated
    const otpResult = await pool.query(
        `SELECT attempts, used_at, expires_at
         FROM email_verification_otps
         WHERE user_id = $1`,
        [testUserId]
    );

    expect(otpResult.rows[0].attempts).toBe(0);
    expect(otpResult.rows[0].used_at).toBeNull();
    expect(new Date(otpResult.rows[0].expires_at).getTime())
        .toBeGreaterThan(Date.now());
});

//.....



test("POST /api/auth/resend-otp should reject request during cooldown", async () => {

    const testEmail = `cooldown_${Date.now()}@example.com`;

    // 1. Create test user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Cooldown Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Get user's ID
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    // 3. Get current OTP creation time
    const beforeResult = await pool.query(
        `SELECT created_at
         FROM email_verification_otps
         WHERE user_id = $1`,
        [testUserId]
    );

    const oldCreatedAt = beforeResult.rows[0].created_at;

    // 4. Request another OTP immediately
    const response = await request(app)
        .post("/api/auth/resend-otp")
        .send({
            email: testEmail
        });

    // 5. Check cooldown response
    expect(response.statusCode).toBe(429);

    // 6. Confirm OTP was not regenerated
    const afterResult = await pool.query(
        `SELECT created_at
         FROM email_verification_otps
         WHERE user_id = $1`,
        [testUserId]
    );

    expect(afterResult.rows[0].created_at.getTime())
        .toBe(oldCreatedAt.getTime());
});
test("POST /api/auth/resend-otp should reject missing email", async () => {

    const response = await request(app)
        .post("/api/auth/resend-otp")
        .send({});

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Email is required");
});

//......//
test("POST /api/auth/resend-otp should reject unknown email", async () => {

    const response = await request(app)
        .post("/api/auth/resend-otp")
        .send({
            email: `unknown_${Date.now()}@example.com`
        });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("User not found");
});
test("POST /api/auth/resend-otp should reject already verified user", async () => {

    const testEmail = `verified_${Date.now()}@example.com`;

    // 1. Create user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Verified Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Mark user as verified
    await pool.query(
        `UPDATE users
         SET email_verified = TRUE
         WHERE email = $1`,
        [testEmail]
    );

    // 3. Request OTP again
    const response = await request(app)
        .post("/api/auth/resend-otp")
        .send({
            email: testEmail
        });

    // 4. Check response
    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Email is already verified");
});

//.......//
test("POST /api/auth/verify-email should reject missing email", async () => {

    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            otp: "123456"
        });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Email and OTP are required");
});

test("POST /api/auth/verify-email should reject missing OTP", async () => {

    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: `missing_otp_${Date.now()}@example.com`
        });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Email and OTP are required");
});


///....////

test("POST /api/auth/verify-email should reject invalid OTP format", async () => {

    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: "test@example.com",
            otp: "12345"
        });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("OTP must be a 6-digit number");
});


///....////...////


test("POST /api/auth/verify-email should reject already used OTP", async () => {

    const testEmail = `used_otp_${Date.now()}@example.com`;

    // 1. Create user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Used OTP Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Get user ID
    const userResult = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [testEmail]
    );

    const testUserId = userResult.rows[0].id;

    // 3. Create OTP
    const testOTP = "123456";
    const otpHash = await bcrypt.hash(testOTP, 12);

    await pool.query(
        `UPDATE email_verification_otps
         SET otp_hash = $1,
             expires_at = NOW() + INTERVAL '5 minutes',
             attempts = 0,
             used_at = NOW() - INTERVAL '1 minute'
         WHERE user_id = $2`,
        [otpHash, testUserId]
    );

    // 4. Submit already-used OTP
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: testOTP
        });

    // 5. Check response
    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("This OTP has already been used");
});


///.....///
test("POST /api/auth/verify-email should reject when OTP is not found", async () => {

    const testEmail = `no_otp_${Date.now()}@example.com`;

    // Create user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "No OTP Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // Remove OTP record
    await pool.query(
        `DELETE FROM email_verification_otps
         WHERE user_id = (
             SELECT id FROM users WHERE email = $1
         )`,
        [testEmail]
    );

    // Try to verify
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: "123456"
        });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
        "OTP not found. Please request a new OTP."
    );
});


test("POST /api/auth/verify-email should reject when OTP is not found", async () => {

    const testEmail = `no_otp_${Date.now()}@example.com`;

    // Create user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "No OTP Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // Remove OTP record
    await pool.query(
        `DELETE FROM email_verification_otps
         WHERE user_id = (
             SELECT id FROM users WHERE email = $1
         )`,
        [testEmail]
    );

    // Try to verify
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: "123456"
        });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
        "OTP not found. Please request a new OTP."
    );
});

test("POST /api/auth/verify-email should reject already verified email", async () => {

    const testEmail = `already_verified_${Date.now()}@example.com`;

    // 1. Create user
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Already Verified Test",
            email: testEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    // 2. Mark email as verified
    await pool.query(
        `UPDATE users
         SET email_verified = TRUE
         WHERE email = $1`,
        [testEmail]
    );

    // 3. Try verification again
    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: testEmail,
            otp: "123456"
        });

    // 4. Check response
    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Email is already verified");
});


test("POST /api/auth/verify-email should reject non-numeric OTP", async () => {

    const response = await request(app)
        .post("/api/auth/verify-email")
        .send({
            email: "test@example.com",
            otp: "abcdef"
        });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
        "OTP must be a 6-digit number"
    );
});
// ADD THIS AT THE END
afterAll(async () => {
    await pool.end();
});