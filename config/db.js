
// ///pool connection :::  mean ka ak bar connection bna lana hor ya connection har bar 
// //automaticaly call ho ga //


// const { Pool } = require("pg");

// const pool = new Pool({
//     user: "postgres",
//     host: "localhost",
    
//     database: "todo_backend",
//     password: process.env.DB_PASSWORD,
//     port: 5432
// });

// module.exports = pool;


// require("dotenv").config();

// const { Pool } = require("pg");

// const database =
//     process.env.NODE_ENV === "test"
//         ? process.env.TEST_DB_NAME
//         : process.env.DB_NAME;

// const pool = new Pool({
//     user: "postgres",
//     host: "localhost",
//     database: database,
//     password: process.env.DB_PASSWORD,
//     port: 5432
// });

// module.exports = pool;




// require("dotenv").config();

// const { Pool } = require("pg");

// const database =
//     process.env.NODE_ENV === "test"
//         ? process.env.TEST_DB_NAME
//         : process.env.DB_NAME;

// const pool = new Pool({
//     user: "postgres",
//     host: process.env.DB_HOST || "localhost",
//     database: database,
//     password: process.env.DB_PASSWORD,
//     port: 5432
// });

// module.exports = pool;

// const { Pool } = require("pg");
// const pool = new Pool({
//     user: process.env.DB_USER || "postgres",
//     host: process.env.DB_HOST || "localhost",
//     database: database,
//     password: process.env.DB_PASSWORD,
//     port: Number(process.env.DB_PORT) || 5432,
//     ssl: process.env.NODE_ENV === "production"
//         ? { rejectUnauthorized: false }
//         : false
// });





// require("dotenv").config();

// const { Pool } = require("pg");

// const pool = new Pool({
//     user: process.env.DB_USER || "postgres",
//     host: process.env.DB_HOST || "localhost",
//     database: process.env.DB_NAME,
//     password: process.env.DB_PASSWORD,
//     port: Number(process.env.DB_PORT) || 5432,
//     ssl: process.env.NODE_ENV === "production"
//         ? { rejectUnauthorized: false }
//         : false
// });

// module.exports = pool;




// require("dotenv").config();

// const { Pool } = require("pg");

// const pool = new Pool({
//     connectionString: process.env.DATABASE_URL,
//     ssl: process.env.NODE_ENV === "production"
//         ? { rejectUnauthorized: false }
//         : false
// });

// module.exports = pool;



require("dotenv").config();

const { Pool } = require("pg");

const isTest = process.env.NODE_ENV === "test";
const isProduction = process.env.NODE_ENV === "production";

let pool;

if (process.env.DATABASE_URL) {
    // Railway / Supabase connection
    pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: isProduction
            ? { rejectUnauthorized: false }
            : false
    });
} else {
    // Local development, testing, or Docker
    pool = new Pool({
        user: process.env.DB_USER || "postgres",
        host: process.env.DB_HOST || "localhost",
        database: isTest
            ? process.env.TEST_DB_NAME || "todo_backend_test"
            : process.env.DB_NAME || "todo_backend",
        password: process.env.DB_PASSWORD,
        port: Number(process.env.DB_PORT) || 5432
    });
}

module.exports = pool;
