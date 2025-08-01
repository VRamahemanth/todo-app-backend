const express = require('express')
const app = express()
app.use(express.json())
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const path = require('path')
const format = require('date-fns/format')

const dbPath = path.join(__dirname, 'todoApplication.db')
let db = null

const initDbAndServer = async () => {
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  })
  app.listen(3000)
}
initDbAndServer()

const convertTodo = todo => ({
  id: todo.id,
  todo: todo.todo,
  priority: todo.priority,
  status: todo.status,
  category: todo.category,
  dueDate: todo.due_date,
})

const isValidStatus = status =>
  ['TO DO', 'IN PROGRESS', 'DONE'].includes(status)
const isValidPriority = priority => ['HIGH', 'MEDIUM', 'LOW'].includes(priority)
const isValidCategory = category =>
  ['WORK', 'HOME', 'LEARNING'].includes(category)
const isValidDate = dateString => {
  const date = new Date(dateString)
  return date instanceof Date && !isNaN(date)
}

// API 1 - GET /todos/
app.get('/todos/', async (req, res) => {
  let {status, priority, category, search_q = ''} = req.query

  if (status && !isValidStatus(status)) {
    res.status(400).send('Invalid Todo Status')
    return
  } else if (priority && !isValidPriority(priority)) {
    res.status(400).send('Invalid Todo Priority')
    return
  } else if (category && !isValidCategory(category)) {
    res.status(400).send('Invalid Todo Category')
    return
  }

  let query = `
    SELECT * FROM todo
    WHERE todo LIKE '%${search_q}%' 
    ${status ? `AND status = '${status}'` : ''}
    ${priority ? `AND priority = '${priority}'` : ''}
    ${category ? `AND category = '${category}'` : ''}
  `
  const todos = await db.all(query)
  res.send(todos.map(convertTodo))
})

// API 2 - GET /todos/:todoId/
app.get('/todos/:todoId/', async (req, res) => {
  const {todoId} = req.params
  const todo = await db.get(`SELECT * FROM todo WHERE id = ${todoId}`)
  res.send(convertTodo(todo))
})

// API 3 - GET /agenda/
app.get('/agenda/', async (req, res) => {
  const {date} = req.query
  if (!isValidDate(date)) {
    res.status(400).send('Invalid Due Date')
    return
  }
  const formattedDate = format(new Date(date), 'yyyy-MM-dd')
  const todos = await db.all(
    `SELECT * FROM todo WHERE due_date = '${formattedDate}'`,
  )
  res.send(todos.map(convertTodo))
})

// API 4 - POST /todos/
app.post('/todos/', async (req, res) => {
  const {id, todo, priority, status, category, dueDate} = req.body

  if (!isValidStatus(status)) return res.status(400).send('Invalid Todo Status')
  if (!isValidPriority(priority))
    return res.status(400).send('Invalid Todo Priority')
  if (!isValidCategory(category))
    return res.status(400).send('Invalid Todo Category')
  if (!isValidDate(dueDate)) return res.status(400).send('Invalid Due Date')

  const formattedDate = format(new Date(dueDate), 'yyyy-MM-dd')
  await db.run(`
    INSERT INTO todo (id, todo, priority, status, category, due_date)
    VALUES (${id}, '${todo}', '${priority}', '${status}', '${category}', '${formattedDate}')
  `)
  res.send('Todo Successfully Added')
})

// API 5 - PUT /todos/:todoId/
app.put('/todos/:todoId/', async (req, res) => {
  const {todoId} = req.params
  const fields = req.body
  const existingTodo = await db.get(`SELECT * FROM todo WHERE id = ${todoId}`)

  let updateField = ''
  let updateQuery = ''
  if (fields.status !== undefined) {
    if (!isValidStatus(fields.status)) {
      return res.status(400).send('Invalid Todo Status')
    }
    updateField = 'Status'
    updateQuery = `UPDATE todo SET status = '${fields.status}' WHERE id = ${todoId}`
  } else if (fields.priority !== undefined) {
    if (!isValidPriority(fields.priority)) {
      return res.status(400).send('Invalid Todo Priority')
    }
    updateField = 'Priority'
    updateQuery = `UPDATE todo SET priority = '${fields.priority}' WHERE id = ${todoId}`
  } else if (fields.category !== undefined) {
    if (!isValidCategory(fields.category)) {
      return res.status(400).send('Invalid Todo Category')
    }
    updateField = 'Category'
    updateQuery = `UPDATE todo SET category = '${fields.category}' WHERE id = ${todoId}`
  } else if (fields.todo !== undefined) {
    updateField = 'Todo'
    updateQuery = `UPDATE todo SET todo = '${fields.todo}' WHERE id = ${todoId}`
  } else if (fields.dueDate !== undefined) {
    if (!isValidDate(fields.dueDate)) {
      return res.status(400).send('Invalid Due Date')
    }
    const formattedDate = format(new Date(fields.dueDate), 'yyyy-MM-dd')
    updateField = 'Due Date'
    updateQuery = `UPDATE todo SET due_date = '${formattedDate}' WHERE id = ${todoId}`
  }

  if (updateQuery !== '') {
    await db.run(updateQuery)
    res.send(`${updateField} Updated`)
  }
})

// API 6 - DELETE /todos/:todoId/
app.delete('/todos/:todoId/', async (req, res) => {
  const {todoId} = req.params
  await db.run(`DELETE FROM todo WHERE id = ${todoId}`)
  res.send('Todo Deleted')
})

module.exports = app
