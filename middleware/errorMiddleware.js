



const logError = require("../utils/errorLogger");

function sendErrorDev(err, res) {
    return res.status(err.statusCode || 500).json({
        success: false,
        status: err.status || "error",
        message: err.message,
        stack: err.stack
    });
}


function sendErrorProd(err, res) {
    if (err.isOperational) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
            status: err.status || "fail"
        });
    }

    return res.status(500).json({
        success: false,
        status: "error",
        message: "Something went wrong"
    });
}

async function errorMiddleware(err, req, res, next) {
    console.log("Error:", err.message);

    try {
        await logError(err);
    } catch (loggingError) {
        console.error("Failed to write error log:", loggingError);
    }
    console.log("STATUS CODE:", err.statusCode);
    console.log("NODE ENV:", process.env.NODE_ENV);

    if (process.env.NODE_ENV === "development") {
        return sendErrorDev(err, res);
    }

    return sendErrorProd(err, res);
}

module.exports = errorMiddleware;




// res.status(err.statusCode || 500).json({
    //     success: false,
    //     message: err.message || "Internal Server Error"
    // });