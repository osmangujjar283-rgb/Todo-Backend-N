
require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
//HELMENT  SECURITY//
const helmet = require("helmet");

//CORS CONFIGURATIONS//
const cors = require("cors");

const app = express();




app.use(helmet());
// ================================
// 1. Built-in Middleware
// ================================


app.use(cors({
    origin: [
        "http://localhost:5173",
        "https://todo-frontend-scjz.vercel.app"
    ],
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Environment Configuration
process.env.NODE_ENV = process.env.NODE_ENV || "development";
app.use((req, res, next) => {
    console.log("REQUEST RECEIVED:", req.method, req.url);
    next();
});

// ================================
// 2. Import Routes
// ================================

const authRoutes = require("./Routes/auth_Routes");
const todoRoutes = require("./Routes/todosroutes");

// ================================
// 3. Import Custom Middleware
// ================================

const logger = require("./middleware/logger");
const authMiddleware = require("./middleware/authmiddleware");
const errorMiddleware = require("./middleware/errorMiddleware");

// ================================
// 4. Global Middleware
// ================================

app.use(logger);

// ================================
// 5. HOME Root Route
// ================================

app.get("/", (req, res) => {
    res.send("Todo Backend");
});

// ================================
// 6. Public Authentication Routes
// ================================

app.use("/api/auth", authRoutes);

// ================================
// 7. Protected Todo Routes
// ================================

app.use("/api/todos", authMiddleware, todoRoutes);

// ================================
// 8. Global Error Middleware
// Always keep this last
// ================================

app.use(errorMiddleware);

// ================================



module.exports = app;