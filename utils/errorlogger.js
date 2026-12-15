


//ERROR LOGGING IN JAVASCRIPTS //
// MEAN KA ERROR KA RECORD RAKHNA  JIS SA HAMY PTA CHAL JY KA  LAST TIME KAB ERROR AYA THA 

const fs = require("fs/promises");

async function logError(error) {
    const logMessage = `
Date: ${new Date().toISOString()}
Message: ${error.message}
Stack: ${error.stack}
------------------------------
`;

    await fs.appendFile("./logs/error.log", logMessage);
}

module.exports = logError;

