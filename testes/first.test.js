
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
// ADD THIS AT THE END
afterAll(async () => {
    await pool.end();
});