const express = require("express");
const router = express.Router();

const {
    signup,
    login,
    refresh,
    logout
} = require("../controllers/authcontroller");


//login limiter rouate //

const {loginlimiter} = require("../middleware/ratelimiter");
const {
    signupValidator,
    validateRequest
} = require("../middleware/validationMiddleware");

// Signup API
router.post(
    "/signup",
    signupValidator,
    validateRequest,
    signup
);

// Login API
router.post("/login", loginlimiter, login);
// Refresh Token API
router.post("/refresh", refresh);
//logout  //
// router.post("/logout", logout);

module.exports = router;



