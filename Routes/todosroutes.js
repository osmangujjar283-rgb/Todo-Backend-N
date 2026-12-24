
const express = require("express");
const router = express.Router();

const {
    getAllTodos,
    createTodo,
    getcurrentusr,
    getSingleTodo,
    completeTodo,
    removeTodo,
    editTodoController,
    getTodosWithUsers,
    LGgetTodoWithUser,
    RGgetTodosWithUsers,
    getTodoStatistics,
    getSINGLEuserStats,
    completeTodoTransactionController
} = require("../controllers/todocontroller");
const adminMiddleware = require("../middleware/adminMiddleware");
router.get("/with_users",getTodosWithUsers);
router.get("/with_left_join_users",LGgetTodoWithUser);
router.get("/with_Right_join_users",RGgetTodosWithUsers);
router.get("/statistics", getTodoStatistics);
router.get("/userStatistic",getSINGLEuserStats);
router.get("/", getAllTodos);
router.patch("/:id/complete-transaction",completeTodoTransactionController);
router.patch("/:id",editTodoController);

router.post("/", createTodo);

router.get("/admin", adminMiddleware, (req, res) => {
    res.status(200).json({
        message: "Welcome Admin! You have access."
    });
});
router.get("/me" ,getcurrentusr);



router.get("/:id", getSingleTodo);

router.patch("/:id/complete", completeTodo);

router.delete("/:id", removeTodo);




module.exports = router;
