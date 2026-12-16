
const request = require("supertest");
const app = require("../app");
const pool = require("../config/db");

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
beforeAll(async () => {
    userEmail = `testuser_${Date.now()}@example.com`;

    // Create first user through Signup API
    const userResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Test User",
            // email: `testuser_${Date.now()}@example.com`,
            email: userEmail,
            password: "TestPassword123"
        });

    expect(userResponse.statusCode).toBe(201);

    userId = userResponse.body.user.id;
    token = userResponse.body.token;


    // Create second user through Signup API
    const anotherUserResponse = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Another Test User",
            email: `anotheruser_${Date.now()}@example.com`,
            password: "TestPassword123"
        });

    expect(anotherUserResponse.statusCode).toBe(201);

    anotherUserId = anotherUserResponse.body.user.id;
    anotherToken = anotherUserResponse.body.token;


    // Create first user's Todo
    const todoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "First test todo"
        });

    expect(todoResponse.statusCode).toBe(201);
    todoId = todoResponse.body.todo.id;


    // Create another Todo for deletion test
    const deleteTodoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "Todo to delete"
        });

    expect(deleteTodoResponse.statusCode).toBe(201);
    todoToDeleteId = deleteTodoResponse.body.todo.id;


    // Create second user's Todo
    const anotherTodoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${anotherToken}`)
        .send({
            title: "Another user's todo"
        });

    expect(anotherTodoResponse.statusCode).toBe(201);
    anotherUserTodoId = anotherTodoResponse.body.todo.id;


    // Create Todo for delete verification
    const verificationTodoResponse = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "Todo for delete verification"
        });

    expect(verificationTodoResponse.statusCode).toBe(201);
    todoForDeleteVerificationId = verificationTodoResponse.body.todo.id;

}); // beforeAll yahan close hoga




// //practice bro  //

//   const request = require("supertest");
//   const app = require("app");
//   const pool  = require("../config/db")


//   //initialze global variable //

//   let userId
//   let token
//   let anotherUserId
//   let anotherUsertoken
//   let todoId 
//   let todoTodeletedId
//   let anotheruserTodoId
//   let userEmail

//   let todofordeletevarification



//   //start before all//
// beforeAll(async() =>{
//     //create first user  with signup api //
//     const userresponce = await request(app)
//     .post("./api/auth/signup")
//     .send({
//         name : " test users",
//         email : userEmail,
//         password : "test1235 "
//     })
//     expect(userresponce.statusCode).toBe(201);

//     userId  = userresponce.body.user.id;
//     token = userresponce.body.token

// })

// //creaate another user//
// const  anotheruserresponce = await request(app)

// .post("/api/auth/signup")
// .send({
//     name : "anotheruser",
//     email : `anotheruser_${Date.now()}@example.com`
// })
// expect(anotheruserresponce.statusCode).toBe(201);

// anotherUserId = anotheruserresponce.body.user.id
// anotherUsertoken = anotheruserresponce.body.token


// //create  todo  with  api//

// const  responcetodo = await  request (app)

// .post("/api/todo")
// .set("Authorization ", `Baerer${token}`)

// .send({
//     title : " learn node js "

// })

// expect(responcetodo.statusCode).toBe(201)

// todoId = responcetodo.body.id

// //create another user  todo //

// const  anotheruserstodo = await request(app)

// .post("/api/todos")
// .set("Authorization",`Baerer ${token}`)

// .send({
//     title :" learn javasecrept "
// })

// expect(anotheruserstodo.statusCode).toBe(201)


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
            title: "Learn Supertest"
        });

    expect(response.statusCode).toBe(401);

});


// 4. Invalid token
test("POST /api/todos should reject invalid token", async () => {

    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", "Bearer invalid_token")
        .send({
            title: "Learn Jest"
        });

    expect(response.statusCode).toBe(401);

});


// 5. Valid token
test("POST /api/todos should accept valid token", async () => {

    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "Learn Jest and Supertest"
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
            title: ""
        });

    expect(response.statusCode).toBe(400);

});


// 7. Number as title
test("POST /api/todos should reject number as title", async () => {

    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: 12345
        });

    expect(response.statusCode).toBe(400);

});


// 8. Whitespace-only title
test("POST /api/todos should reject whitespace-only title", async () => {

    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title: "     "
        });

    expect(response.statusCode).toBe(400);

});


// 9. Missing title
test("POST /api/todos should reject missing title", async () => {

    const response = await request(app)
        .post("/api/todos")
        .set("Authorization", `Bearer ${token}`)
        .send({});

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



test("GET /api/todos should reject unauthenticated user", async () => {

    const response = await request(app)
        .get("/api/todos");

    expect(response.statusCode).toBe(401);

});


test("GET /api/todos should reject invalid token", async () => {

    const response = await request(app)
        .get("/api/todos")
        .set("Authorization", "Bearer invalid_token");

    expect(response.statusCode).toBe(401);

});



const jwt = require("jsonwebtoken");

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

test("GET /api/todos/:id should reject another user's todo", async () => {

    const response = await request(app)
        .get(`/api/todos/${anotherUserTodoId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);

});


test("PATCH /api/todos/:id should reject updating another user's todo", async () => {

    const response = await request(app)
        .patch(`/api/todos/${anotherUserTodoId}/complete`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);

});



test("DELETE /api/todos/:id should reject deleting another user's todo", async () => {

    const response = await request(app)
        .delete(`/api/todos/${anotherUserTodoId}`)
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(403);

});


test("POST /api/auth/signup should reject duplicate email", async () => {

    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Duplicate User",
            // email: "testuser@exemple.com",
            email: userEmail,
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(409);

});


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


test("POST /api/auth/login should reject incorrect password", async () => {

    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: userEmail,
            password: "WrongPassword123"
        });

    expect(response.statusCode).toBe(401);

});
test("POST /api/auth/login should reject non-existing email", async () => {

    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: "nonexistent_user@example.com",
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(401);

});

test("POST /api/auth/signup should reject missing name", async () => {

    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            email: `missingname_${Date.now()}@example.com`,
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);

});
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
test("POST /api/auth/signup should reject missing email", async () => {

    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Missing Email User",
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);

});
test("POST /api/auth/signup should reject missing password", async () => {
    const response = await request(app)
        .post("/api/auth/signup")
        .send({
            name: "Missing Password User",
            email: `missingpass_${Date.now()}@example.com`
        });

    expect(response.statusCode).toBe(400);
});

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

test("POST /api/auth/login should reject missing email", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            password: "TestPassword123"
        });

    expect(response.statusCode).toBe(400);
});

test("POST /api/auth/login should reject missing password", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: userEmail
        });

    expect(response.statusCode).toBe(400);
});

test("GET /api/todos/:id should reject invalid ID", async () => {
    const response = await request(app)
        .get("/api/todos/abc")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(400);
});
test("GET /api/todos/:id should return 404 for non-existing Todo", async () => {
    const response = await request(app)
        .get("/api/todos/999999999")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(404);
});


test("PATCH /api/todos/:id/complete should reject invalid ID", async () => {
    const response = await request(app)
        .patch("/api/todos/abc/complete")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(400);
});


test("DELETE /api/todos/:id should reject invalid ID", async () => {
    const response = await request(app)
        .delete("/api/todos/abc")
        .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(400);
});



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