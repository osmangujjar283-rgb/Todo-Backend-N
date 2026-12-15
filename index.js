




const pool = require("./config/db.js");

// // 1. ADD TODO

async function addTodo(title, userId) {
    try {
        const result = await pool.query(
            `INSERT INTO todos (title, user_id)
             VALUES ($1, $2)
             RETURNING *`,
            [title, userId]
        );

        return result.rows[0];

    } catch (error) {
        throw error;
    }
}




//GET todo  
async function getTodos() {
    try {
        const result = await pool.query(
            "SELECT * FROM todos ORDER by id ASC"


        )
        return result.rows;
    } catch (error) {
        throw error
    }
}


//getsingle todo with id //
async function getTodoById(id) {
    try {
        const result = await pool.query(
            `SELECT * FROM todos
            WHERE id = $1`,
            [id]

        )
        return result.rows[0] || null
    } catch (error) {
        throw error
    }
}

async function updateTodo(id) {
    const result = await pool.query(
        `UPDATE todos
         SET completed = true
         WHERE id = $1
         RETURNING *`,
        [id]
    );

    return result.rows[0] || null;
}




// 5. DELETE TODO
async function deleteTodo(id) {
    try {
        const result = await pool.query(
            `DELETE FROM todos
             WHERE id = $1
             RETURNING *`,
            [id]
        );

        return result.rows[0] || null;

    } catch (error) {
        throw error;
    };
}



//INNER JOIN //

// Get all todos with their users
async function getTodosWithUsers() {
    const result = await pool.query(`
        SELECT
            users.id AS user_id,
            users.name,
            users.email,
            todos.id AS todo_id,
            todos.title,
            todos.completed
        FROM users
        INNER JOIN todos
        ON users.id = todos.user_id
        ORDER BY todos.id ASC
    `);

    return result.rows;
}

//LEFT JOIN //

// //matching krta ha hor  jis users ka todo nhi wo bi show krta ha //
async function LGgetTodosWithUsers() {
    try {
        const result = await pool.query(
            `
         SELECT 
            users.id ,
            users.name,
            users.email,
            todos.id AS todo_id,
            todos.title
        FROM users
        LEFT JOIN todos
        ON users.id = todos.user_id


            `
        )

        return result.rows;

    } catch (error) {
        throw error;
    }
}//


//Right joins//
async function RGgetTodosWithUsers() {
    try {
        const result = await pool.query(
            `
         SELECT 
            users.id  AS users_id,
            users.name,
            users.email,
            todos.id AS todo_id,
            todos.title
        FROM users
        RIGHT JOIN todos
        ON users.id = todos.user_id


            `
        )

        return result.rows;

    } catch (error) {
        throw error;
    }
}//


// Get Todo Statistics  USE  HAVING //
async function getTodoStats() {
    const result = await pool.query(`
        SELECT
            user_id,
            COUNT(*) AS total_todos,
            COUNT(*) FILTER (WHERE completed = true) AS completed_todos,
            COUNT(*) FILTER (WHERE completed = false) AS pending_todos
        FROM todos
        GROUP BY user_id
        ORDER BY user_id;
    `);

    return result.rows;
}
//  get  single user statistic  
async function getUserTodoStats(userId) {

    try {
        const result = await pool.query(
            `SELECT 
            COUNT(*) total_todos,
            COUNT(*) FILTER(WHERE completed = true) AS complete_todo,
            COUNT(*) FILTER(WHERE completed = false ) AS pending_todo
         FROM todos
         WHERE user_id = $1`,
            [userId]
        )
        return result.rows[0];
    } catch (error) {
        throw error;
    };

}

//complete todo  wit transectioin //


async function completeTodoWithTransaction(userId, todoId) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const result = await client.query(
            `
            UPDATE todos
            SET completed = true
            WHERE user_id =$1
            AND id = $2
            RETURNING *`,
            [userId, todoId]

        )
        await client.query("COMMIT")
        return result.rows[0] || null;
    } catch (error) {
        await client.query("ROLLBACK ")
        throw error

    } finally {
        client.release();

    };

}



// //REFRESH TOKEN HASH SAVE IN DATA BASEE//
// async function saveRefreshToken(userId, tokenHash) {

//     const result = await pool.query(
//         `INSERT INTO refresh_tokens
//         (user_id, token_hash, expires_at)
//         VALUES ($1, $2, $3)
//         RETURNING *`,

//         [
//             userId,
//             tokenHash,
//             new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
//         ]
//     );

//     return result.rows[0];
// }
// async function getRefreshToken(tokenHash) {
//     const result = await pool.query(
//         `SELECT *
//          FROM refresh_tokens
//          WHERE token_hash = $1
//          AND revoked_at IS NULL
//          AND expires_at > NOW()`,
//         [tokenHash]
//     );

//     return result.rows[0];
// }
// async function revokeRefreshToken(tokenHash) {
//     await pool.query(
//         `UPDATE refresh_tokens
//          SET revoked_at = NOW()
//          WHERE token_hash = $1`,
//         [tokenHash]
//     );
// }



//DATABASE TRANSECTION PROPERTY USE  TO MANAGE JWT AUTH//

async function getClient() {
    const client = await pool.connect();
    return client;
}

async function saveRefreshToken(userId, tokenHash, db = pool) {
    const result = await db.query(
        `INSERT INTO refresh_tokens
        (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)
        RETURNING *`,
        [
            userId,
            tokenHash,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        ]
    );

    return result.rows[0];
}



async function getRefreshToken(tokenHash, db = pool) {
    const result = await db.query(
        `SELECT *
         FROM refresh_tokens
         WHERE token_hash = $1
         FOR UPDATE`,
        [tokenHash]
    );

    return result.rows[0];
}


async function revokeRefreshToken(tokenHash, db = pool) {
    await db.query(
        `UPDATE refresh_tokens
         SET revoked_at = NOW()
         WHERE token_hash = $1
         AND revoked_at IS NULL`,
        [tokenHash]
    );
}
async function logoutRefreshToken(tokenHash) {
    await pool.query(
        `UPDATE refresh_tokens
         SET revoked_at = NOW()
         WHERE token_hash = $1
         AND revoked_at IS NULL`,
        [tokenHash]
    );
}



// Revoke all active refresh tokens belonging to a specific user
// Used when refresh token reuse is detected for security purposes
// async function revokeAllUserTokens(userId, db = pool) {
//     await db.query(
//         `UPDATE refresh_tokens
//          SET revoked_at = NOW()
//          WHERE user_id = $1
//          AND revoked_at IS NULL`,
//         [userId]
//     );
// }
async function revokeAllUserTokens(userId, db = pool) {
    const result = await db.query(
        `UPDATE refresh_tokens
         SET revoked_at = NOW()
         WHERE user_id = $1
         AND revoked_at IS NULL
         RETURNING id`,
        [userId]
    );

    console.log("USER ID:", userId);
    console.log("REVOKED ROW COUNT:", result.rowCount);
    console.log("REVOKED TOKEN IDS:", result.rows.map(row => row.id));
}
module.exports = {
    addTodo,
    getTodos,
    updateTodo,
    deleteTodo,
    getTodoById,
    getTodosWithUsers,
    LGgetTodosWithUsers,
    RGgetTodosWithUsers,
    getTodoStats,
    getUserTodoStats,
    completeTodoWithTransaction,
    saveRefreshToken,
    getRefreshToken,
    logoutRefreshToken,

    revokeRefreshToken,
    logoutRefreshToken,
    getClient,
    revokeAllUserTokens

};



//

// CTE
