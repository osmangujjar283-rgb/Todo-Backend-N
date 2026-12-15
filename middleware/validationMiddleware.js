

//builtin  packege  express-validator//

const { body, validationResult } = require("express-validator");

// Signup validation rules
const signupValidator = [
    body("name")
        .trim()
        .notEmpty()
        .withMessage("Name is required"),

    body("email")
        .trim()
        .isEmail()
        .withMessage("Please provide a valid email"),

    body("password")
        .isLength({ min: 8 })
        .withMessage("Password must be at least 8 characters long")
];

// Check validation errors
function validateRequest(req, res, next) {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            status: "fail",
            errors: errors.array()
        });
    }

    next();
}

module.exports = {
    signupValidator,
    validateRequest
};
