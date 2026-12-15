const { Pool } = require("pg");

const testPool = new Pool({
    user: "postgres",
    host: "localhost",
    database: "todo_backend_test",
    password: process.env.DB_PASSWORD,
    port: 5432
});

module.exports = testPool;