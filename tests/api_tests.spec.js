import { test, expect } from '@playwright/test';
import { ApiClient } from '../src/api_client';
import { TodoBuilder } from '../src/todos_builder';

let apiClient;
let token;

test.beforeAll(async ({ request }) => {
  const response = await request.post('https://apichallenges.herokuapp.com/challenger');
  const headers = response.headers();
  token = headers['x-challenger'];
  console.log('Токен: ' + token);
});

test.beforeEach(async ({ request }) => {
  apiClient = new ApiClient(request, token);
});

  test('Получение всех todos @GET', async () => {
    const response = await apiClient.getTodosAll();
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data.todos)).toBe(true);
    expect(data.todos.length).toBeGreaterThan(0);
    const firstTodo = data.todos[0];
    expect(firstTodo).toHaveProperty('id');
    expect(firstTodo).toHaveProperty('title');
    expect(firstTodo).toHaveProperty('doneStatus');
    expect(typeof firstTodo.doneStatus).toBe('boolean');
  });

  test('Получение todo по id @GET', async () => {
    const testTodo = new TodoBuilder().withTitle('Поиск по id').build();
    const createResponse = await apiClient.createTodo(testTodo);
    const createdTodo = await createResponse.json();
    const response = await apiClient.getTodoById(createdTodo.id);
    expect(response.status()).toBe(200);
    const foundData = await response.json();
    expect(foundData.todos).toBeDefined();
    expect(foundData.todos.length).toBe(1);
    const foundTodo = foundData.todos[0];
    expect(foundTodo.id).toBe(createdTodo.id);
    expect(foundTodo.title).toBe('Поиск по id');
  });

  test('Получение несуществующего todo по id @GET', async () => {
    const response = await apiClient.getTodoById(555555);
    expect(response.status()).toBe(404);
  });

  test('Получение todo с минимальным id @GET', async () => {
    const response = await apiClient.getTodosAll();
    const data = await response.json();
    if (data.todos.length > 0) {
      const minIdTodo = data.todos.reduce((min, todo) => todo.id < min.id ? todo : min);
      const responseById = await apiClient.getTodoById(minIdTodo.id);
      expect(responseById.status()).toBe(200);
      const todoData = await responseById.json();
      expect(todoData.todos[0].id).toBe(minIdTodo.id);
    }
  });

  test('Фильтрация по статусу true @GET', async () => {
    const response = await apiClient.getTodosWithFilter('true');
    expect(response.status()).toBe(200);
    const data = await response.json();
    if (data.todos.length > 0) {
      data.todos.forEach(todo => {
        expect(todo.doneStatus).toBe(true);
      });
    }
  });

  test('Фильтрация по статусу false @GET', async () => {
    const response = await apiClient.getTodosWithFilter('false');
    expect(response.status()).toBe(200);
    const data = await response.json();
    if (data.todos.length > 0) {
      data.todos.forEach(todo => {
        expect(todo.doneStatus).toBe(false);
      });
    }
  });

  test('Проверка пагинации @GET', async () => {
    const response = await apiClient.request.get(`${apiClient.baseURL}/todos?page=1&limit=5`, {
      headers: {
        'X-Challenger': token,
      }
    });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.todos.length).toBeGreaterThan(0);
  });

  test('Обработка пустого списка @GET', async () => {
    const response = await apiClient.getTodosAll();
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data.todos)).toBe(true);
  });

  test('Проверка структуры todo @GET', async () => {
    const response = await apiClient.getTodosAll();
    const data = await response.json();
    if (data.todos.length > 0) {
      const todo = data.todos[0];
      expect(todo).toHaveProperty('id');
      expect(todo).toHaveProperty('title');
      expect(todo).toHaveProperty('doneStatus');
      expect(todo).toHaveProperty('description');
      expect(typeof todo.id).toBe('number');
      expect(typeof todo.title).toBe('string');
      expect(typeof todo.doneStatus).toBe('boolean');
      expect(typeof todo.description).toBe('string');
    }
  });

  test('Проверка заголовков ответа @GET', async () => {
    const response = await apiClient.getTodosAll();
    const headers = response.headers();   
    expect(headers['content-type']).toContain('application/json');
    expect(headers['x-challenger']).toBe(token);
    expect(response.status()).toBe(200);
  });

  test('Проверка метаданных ответа @GET', async () => {
    const response = await apiClient.getTodosAll();
    expect(response.status()).toBe(200);
    const contentType = response.headers()['content-type'];
    expect(contentType).toContain('application/json');
  });

  test('Создание со всеми параметрами @POST', async () => {
    const testTodo = new TodoBuilder()
      .withTitle('Тестовый заголовок')
      .withDescription('Тестовое описание')
      .withDoneStatus(true)
      .build();
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.title).toBe('Тестовый заголовок');
    expect(createdTodo.description).toBe('Тестовое описание');
    expect(createdTodo.doneStatus).toBe(true);
    expect(createdTodo.id).toBeDefined();
  });

  test('Создание с обязательными параметрами @POST', async () => {
    const minimalTodo = { title: 'Обязательный заголовок' };
    const response = await apiClient.createTodo(minimalTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.title).toBe('Обязательный заголовок');
    expect(createdTodo.doneStatus).toBe(false);
  });

  test('Создание без заголовка @POST', async () => {
    const invalidTodo = { description: 'Без заголовка' };
    const response = await apiClient.createTodo(invalidTodo);
    expect(response.status()).toBe(400);
  });

  test('Создание со слишком длинным заголовком @POST', async () => {
    const tooLongTitle = 'A'.repeat(51); 
    const testTodo = { title: tooLongTitle };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(400);
  });

  test('Создание с неверным типом статуса @POST', async () => {
    const testTodo = {
      title: 'Тест неверного типа статуса',
      doneStatus: 'boolean123' 
    };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(400);
  });

  test('Создание  с пустым описанием @POST', async () => {
    const testTodo = {
      title: 'Тест с пустым описанием',
      description: ''
    };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.description).toBe('');
  });

  test('Создание со спецсимволами @POST', async () => {
    const specialTodo = {
      title: '!"№;%:?*()_+',
      description: '+_)(*&^%$#@!~><'
    };
    const response = await apiClient.createTodo(specialTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.title).toBe('!"№;%:?*()_+');
    expect(createdTodo.description).toBe('+_)(*&^%$#@!~><');
  });

  test('Создание со статусом false @POST', async () => {
    const testTodo = {
      title: 'Тест doneStatus false',
      doneStatus: false
    };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.doneStatus).toBe(false);
  });

  test('Создание со статусом true @POST', async () => {
    const testTodo = {
      title: 'Тест doneStatus true',
      doneStatus: true
    };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.doneStatus).toBe(true);
  });

  test('Создание с максимальной длиной заголовка @POST', async () => {
    const maxTitle = '1'.repeat(50);
    const testTodo = { title: maxTitle };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.title).toBe(maxTitle);
    expect(createdTodo.title.length).toBe(50);
  });

  test('Создание с минимальной длиной заголовка @POST', async () => {
    const shortTitle = 'q';
    const testTodo = { title: shortTitle };
    const response = await apiClient.createTodo(testTodo);
    expect(response.status()).toBe(201);
    const createdTodo = await response.json();
    expect(createdTodo.title).toBe(shortTitle);
  });

  test('Множественное создание @POST', async () => {
    const todo1 = new TodoBuilder().withTitle('Первая запись').build();
    const todo2 = new TodoBuilder().withTitle('Вторая запись').build();
    const response1 = await apiClient.createTodo(todo1);
    const response2 = await apiClient.createTodo(todo2); 
    expect(response1.status()).toBe(201);
    expect(response2.status()).toBe(201);  
    const created1 = await response1.json();
    const created2 = await response2.json();
    expect(created1.id).not.toBe(created2.id);
  });

  test.describe('PUT запросы', () => {
  let existingTodoId;

  test.beforeEach(async () => {
    const testTodo = new TodoBuilder().withTitle('Оригинальный заголовок').build();
    const createResponse = await apiClient.createTodo(testTodo);
    const createdTodo = await createResponse.json();
    existingTodoId = createdTodo.id;
  });

  test('Обновление всех параметров @PUT', async () => {
    const updatedData = new TodoBuilder()
      .withTitle('Новый заголовок')
      .withDescription('Новое описание')
      .withDoneStatus(true)
      .build();
    const response = await apiClient.updateTodo(existingTodoId, updatedData);
    expect(response.status()).toBe(200);
    const updatedTodo = await response.json();
    expect(updatedTodo.title).toBe('Новый заголовок');
    expect(updatedTodo.description).toBe('Новое описание');
    expect(updatedTodo.doneStatus).toBe(true);
  });

  test('Обновление заголовка @PUT', async () => {
    const updateData = { title: 'Новый заголовок' };
    const response = await apiClient.updateTodo(existingTodoId, updateData);
    expect(response.status()).toBe(200);
    const updatedTodo = await response.json();
    expect(updatedTodo.title).toBe('Новый заголовок');
  });

  test('Обновление описания @PUT', async () => {
    const updateData = {
      title: 'Заголовок', 
      description: 'Новое описание'
    };
    const response = await apiClient.updateTodo(existingTodoId, updateData);
    expect(response.status()).toBe(200);
    const updatedTodo = await response.json();
    expect(updatedTodo.description).toBe('Новое описание');
    expect(updatedTodo.title).toBe('Заголовок');
  });

  test('Обновление статуса @PUT', async () => {
    const updateData = {
      title: 'Заголовок', 
      doneStatus: true
    };
    const response = await apiClient.updateTodo(existingTodoId, updateData);
    expect(response.status()).toBe(200); 
    const updatedTodo = await response.json();
    expect(updatedTodo.doneStatus).toBe(true);
    expect(updatedTodo.title).toBe('Заголовок');
  });

  test('Обновление несуществующей записи @PUT', async () => {
    const updateData = new TodoBuilder().build();
    const response = await apiClient.updateTodo(555555, updateData);
    expect(response.status()).toBe(400);
  });
});

  test('Удаление todo @DELETE', async () => {
    const testTodo = new TodoBuilder().build();
    const createResponse = await apiClient.createTodo(testTodo);
    const createdTodo = await createResponse.json();
    const deleteResponse = await apiClient.deleteTodo(createdTodo.id); 
    expect(deleteResponse.status()).toBe(404);
    const getResponse = await apiClient.getTodoById(createdTodo.id);
    expect(getResponse.status()).toBe(404);
  });

  test('Удаление несуществующего todo @DELETE', async () => {
    const response = await apiClient.deleteTodo(555555);
    expect(response.status()).toBe(404);
  });