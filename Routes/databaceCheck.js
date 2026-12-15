///unit  testing //

// test();


// const { deleteTodo } = require("../index");

// async function test() {
//     try {
//         const deletetodo= await deleteTodo(6);
//         console.log("todo delete successfully ",deletetodo);
//     } catch (error) {
//         console.log(error.message);
//     } finally {
//         process.exit();
//     }
// }

// test();


//TEST:::://

// const { getTodosWithUsers } = require("../index");

// async function test(){
//     try {
//         const gettodo =  await getTodosWithUsers(7);
//         console.log ("gett todo with left join  ",gettodo);

//     }catch(error){
//         console.log(error.message)
//     }finally{
//         process.exit();
//     }
// }
// test();



// require("dotenv").config();

// const generateToken = require("../config/jwt");

// const token = generateToken(10);

// console.log("JWT TOKEN:", token);

///TRANSECTION TESTING ROLLBACKE //

// const pool = require("../config/db");

// async function testTransaction() {
//     const client = await pool.connect();

//     try {
//         await client.query("BEGIN");

//         console.log("Transaction started");

//         // Temporary database change
//         await client.query(`
//             UPDATE refresh_tokens
//             SET revoked_at = NOW()
//             WHERE id = -999
//         `);

//         // Intentionally create an error
//         await client.query(`
//             INSERT INTO refresh_tokens
//             (user_id, token_hash, expires_at)
//             VALUES (999999999, 'rollback-test', NOW())
//         `);

//         await client.query("COMMIT");

//     } catch (error) {
//         await client.query("ROLLBACK");

//         console.log("Transaction rolled back!");
//         console.log(error.message);

//     } finally {
//         client.release();
//         await pool.end();
//     }
// }

// testTransaction();
