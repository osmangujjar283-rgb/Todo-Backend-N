
const { json } = require("express");
const {
    getTodos,
    getTodoById,
    addTodo,
    updateTodo,
    deleteTodo,
    editTodo,

    getTodosWithUsers: fetchTodoWithUser,
    LGgetTodosWithUsers: LGfetchTodoWithUser,
    RGgetTodosWithUsers: RGfetchTodoWithUser,
    getTodoStats,
    getUserTodoStats,
    completeTodoWithTransaction


} = require("../index");
const AppError = require("../utils/AppError");

// GET ALL TODOS
async function getAllTodos(req, res) {
    try {
        const Alltodos = await getTodos();



        const todos = Alltodos.filter(todo => todo.user_id === req.user.id);

        res.status(200).json({
            message: "todo fetch succfully",
            todos: todos
        });
    } catch (error) {
        next(error)

    }
}

// CREATE TODO
async function createTodo(req, res, next) {
    try {
        const { title, priority } = req.body;


        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            throw new AppError("Title must bi a non empy string", 400)
        }
            //priority validation//
           const allPriority = ["low", "medium", "high"];

            if(!allPriority.includes(priority)){
                throw new AppError("invalid priority",400)
            }

            const todo = await addTodo(
                title.trim(),
                req.user.id,priority
            );
        // // Priority validation
        // const allowedPriorities = ["low", "medium", "high"];

        // const cleanPriority = priority?.trim().toLowerCase();

        // if (!allowedPriorities.includes(cleanPriority)) {
        //     throw new AppError("Invalid priority", 400);
        // }
        // const todo = await addTodo(
        //     title.trim(),
        //     req.user.id,
        //     cleanPriority
        // );

        return res.status(201).json({
            success: true,
            message: "Todo created successfully",
            todo
        });


    } catch (error) {
        next(error);
    }
}

//  NEW WAY  error handling  with costomerror middleare and use errormiddle middle ware 
//matlab ka error ko ab    do alg file ma sapreate handle kr rha han is sa hmara code 
//clean rha ga and duplicatetion khatm ho gi 
//..1  costomMiddleware apperror.js and errorMIDDLEWARE GLOBAL ERROR HANDLER 
//centr;ized midleware 
async function getSingleTodo(req, res, next) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("Invalid Todo ID", 400);
        }

        const todo = await getTodoById(id);

        if (!todo) {
            throw new AppError("Todo not found", 404);
        }

        if (todo.user_id !== req.user.id) {
            throw new AppError("You cannot access this todo", 403);
        }

        res.status(200).json({ todo });

    } catch (error) {
        next(error);
    }
}

// UPDATE TODO
async function completeTodo(req, res, next) {
    try {
        const id = Number(req.params.id);

        // ID Validation
        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("Invalid todo id", 400);
        }

        const todo = await getTodoById(id);

        if (!todo) {
            throw new AppError("todo not found::", 404);
        }

        if (todo.user_id !== req.user.id) {
            throw new AppError("cannot update this todo", 403);
        }

        const updatedTodo = await updateTodo(id);

        return res.status(200).json({
            success: true,
            message: "Todo  completed successfully",
            todo: updatedTodo
        });

    } catch (error) {
        next(error);
    }
}

//edit  todo//

async function editTodoController(req, res, next) {

    try {
        //recive  user request//

        const id = Number(req.params.id);
        const { title, priority } = req.body;

        //ID VALIDATION CHECK//
        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("invalid todo id ", 400)
        }

        //TITLE VALIDATION//
        if (typeof title !== "string" || !title.trim()) {

            throw new AppError("title  must  bi an non empty string  ", 400)
        }

        //Get  todo  //
        const todo = await getTodoById(id);

        //todo validation check//
        if (!todo) {
            throw new AppError("todo not found", 404)
        }

        //user validation check //
        if (todo.user_id !== req.user.id) {

            throw new AppError("cannot  update  this todo", 403)
        }

        //edit  todo //
        const updateToodo = await editTodo(id, title.trim(), priority);

        return res.status(200).json({
            "success": true,
            message: "  successfuly ubdate todo",
            todo: updateToodo

        })
    } catch (error) {
        next(error)
    }

}
// DELETE TODO
async function removeTodo(req, res, next) {
    try {
        const id = Number(req.params.id);




        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("invalid todo id", 400);
        }
        const todo = await getTodoById(id);
        //mtlab ager    jis todo ko user na manga ha wo   todo  create nhi ya us todo ki id 
        //match nhi krti to    not found //

        if (!todo) {
            throw new AppError("todo not found ", 404);
        }

        if (todo.user_id !== req.user.id) {
            throw new AppError("cannot delete this todo", 403)
        }

        await deleteTodo(id);
        return res.status(200).json({
            success: true,
            message: "Todo deleted successfully"
        });



    } catch (error) {
        next(error);
    }
}

function getcurrentusr(req, res) {
    res.status(200).json({
        message: "authorize user",
        user: req.user
    });

}



///GET SINGLE  TODO WITH USER  USING INNER JOIN //

// async function  getTodosWithUsers(req ,res,next) {
//     try{
//         console.log("todo started ")
//         const todos = await fetchTodoWithUsers();
//         console.log("databace result  ",todo)
//         return res.status(200).json({
//             success :true,
//             message : "GET TODO WITH USERS ",
//             todos
//         });
//     }catch(error){
//         console.log("ERROROROROR")
//         next(error)
//     };

// }

async function getTodosWithUsers(req, res, next) {
    try {


        const todos = await fetchTodoWithUser();

        return res.status(200).json({
            success: true,
            message: "Todos fetched with users successfully",
            todos: todos
        });

    } catch (error) {
        console.log("JOIN controller error:", error);
        next(error);
    };
}

//left join  controller function //
async function LGgetTodoWithUser(req, res, next) {
    try {
        const todos = await LGfetchTodoWithUser();

        return res.status(200).json({
            success: true,
            message: "  LEFT JOIN IS WORKING ",
            todos: todos
        })

    } catch (error) {
        console.log("JOIN LEFT CONTROLLER  ERROR ", error);
        next(error)
    };

}
async function RGgetTodosWithUsers(req, res, next) {
    try {

        const todos = RGfetchTodoWithUser();
        return res.status(200).json({
            success: true,
            message: "  RIGHT join is working bro ",
            todos: todos
        });

    } catch (error) {
        console.log("JOIN RIGHT CONTROLLER ERROR ", error);
        next(error)
    };

}
//  HAVING  USE  IN THIS FUNCTION//
async function getTodoStatistics(req, res, next) {
    try {
        const stats = await getTodoStats(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Todo statistics fetched successfully",
            stats
        });

    } catch (error) {
        next(error);
    }
}
async function getSINGLEuserStats(req, res, next) {
    try {
        const todos = await getUserTodoStats();
        return res.status(200).json({
            success: true,
            message: "  statistic  single user fetch ",
            todos: todos
        });
    } catch (error) {
        next(error)
    };

}


async function completeTodoTransactionController(req, res, next) {
    try {
        const userId = req.user.id;
        const todoId = req.params.id;

        const todo = await completeTodoWithTransaction(
            userId,
            todoId
        );

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: "Todo not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Todo completed using transaction",
            todo
        });

    } catch (error) {
        next(error);
    }
}

module.exports = {
    getAllTodos,
    createTodo,
    getSingleTodo,
    completeTodo,
    editTodoController,
    removeTodo,
    getcurrentusr,
    getTodosWithUsers,
    LGgetTodoWithUser,
    RGgetTodosWithUsers,
    getTodoStatistics,
    getSINGLEuserStats,
    completeTodoTransactionController
};
