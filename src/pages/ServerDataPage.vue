<template>
  <f7-page name="server-data" class="tf3-page">
    <f7-navbar title="Серверні дані" back-link="Назад" />
    <f7-block class="server-data">
      <header class="sd-hero">
        <small>TASKFLOW / CLOUDFLARE D1</small>
        <h1>Серверні дані</h1>
        <p>Проєкти та завдання в D1. Локальні дані Pinia та IndexedDB залишаються окремими.</p>
        <button :disabled="busy" @click="load">Оновити дані</button>
        <p v-if="busy" role="status">Завантаження...</p>
        <p v-if="error" role="alert" class="sd-error">{{ error }}</p>
        <p v-if="message" role="status" class="sd-success">{{ message }}</p>
      </header>
      <section class="sd-panel">
        <h2>Серверна статистика</h2>
        <div class="sd-stats">
          <div><span>Усього</span><strong>{{ stats.total }}</strong></div>
          <div><span>До виконання</span><strong>{{ stats.todo }}</strong></div>
          <div><span>У роботі</span><strong>{{ stats.in_progress }}</strong></div>
          <div><span>Виконано</span><strong>{{ stats.done }}</strong></div>
        </div>
      </section>
      <section class="sd-panel">
        <h2>Проєкти · {{ projects.length }}</h2>
        <form @submit.prevent="saveProject">
          <h3>{{ projectId ? 'Редагування проєкту' : 'Новий проєкт' }}</h3>
          <label>Назва проєкту<input v-model="project.name" required maxlength="100" placeholder="Назва проєкту" :disabled="busy" /></label>
          <label>Опис<textarea v-model="project.description" maxlength="2000" placeholder="Опис проєкту" :disabled="busy" /></label>
          <div class="sd-actions"><button :disabled="busy" class="sd-primary">{{ projectId ? 'Зберегти проєкт' : 'Додати проєкт' }}</button><button type="button" :disabled="busy" @click="resetProject">Скасувати</button></div>
        </form>
        <p v-if="!projects.length">Немає серверних проєктів.</p>
        <article v-for="p in projects" :key="p.id">
          <strong>{{ p.name }}</strong><p v-if="p.description">{{ p.description }}</p>
          <div class="sd-actions"><button :disabled="busy" @click="editProject(p)">Редагувати</button><button :disabled="busy" class="sd-danger" @click="removeProject(p)">Видалити</button></div>
        </article>
      </section>
      <section class="sd-panel">
        <h2>Завдання</h2>
        <form @submit.prevent="saveTask">
          <h3>{{ taskId ? 'Редагування завдання' : 'Нове завдання' }}</h3>
          <label>Назва завдання<input v-model="task.title" required maxlength="150" placeholder="Назва завдання" :disabled="busy" /></label>
          <label>Опис<textarea v-model="task.description" maxlength="2000" placeholder="Опис завдання" :disabled="busy" /></label>
          <div class="sd-fields">
            <label>Статус<select v-model="task.status" :disabled="busy"><option v-for="(label, key) in statusLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label>Пріоритет<select v-model="task.priority" :disabled="busy"><option v-for="(label, key) in priorityLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label>Проєкт<select v-model="task.projectId" :disabled="busy"><option :value="null">Без проєкту</option><option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option></select></label>
            <label>Дедлайн<input v-model="task.dueDate" type="date" :disabled="busy" /></label>
          </div>
          <div class="sd-actions"><button :disabled="busy" class="sd-primary">{{ taskId ? 'Зберегти завдання' : 'Додати завдання' }}</button><button type="button" :disabled="busy" @click="resetTask">Скасувати</button></div>
        </form>
        <form @submit.prevent="applyFilters">
          <h3>SQL-фільтрація та пошук</h3>
          <label>Пошук за назвою<input v-model="filters.q" placeholder="Введіть частину назви" :disabled="busy" /></label>
          <div class="sd-fields">
            <label>Статус<select v-model="filters.status" :disabled="busy"><option value="">Усі статуси</option><option v-for="(label,key) in statusLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label>Пріоритет<select v-model="filters.priority" :disabled="busy"><option value="">Усі пріоритети</option><option v-for="(label,key) in priorityLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label>Записів на сторінці<select v-model.number="filters.limit" :disabled="busy"><option v-for="n in [1, 2, 5, 10, 20, 50, 100]" :key="n" :value="n">{{ n }}</option></select></label>
          </div>
          <div class="sd-actions"><button class="sd-primary" :disabled="busy">Застосувати</button><button type="button" :disabled="busy" @click="resetFilters">Скинути</button></div>
        </form>
        <p>Знайдено: {{ total }} · Показано: {{ tasks.length }}</p>
        <p v-if="!tasks.length">Немає завдань за заданими умовами.</p>
        <article v-for="t in tasks" :key="t.id">
          <strong>{{ t.title }}</strong><p v-if="t.description">{{ t.description }}</p>
          <div class="sd-tags"><span>{{ statusLabels[t.status] || t.status }}</span><span>{{ priorityLabels[t.priority] || t.priority }}</span><span>{{ projectName(t.projectId) }}</span></div>
          <p>Дедлайн: {{ t.dueDate || 'Не встановлено' }}</p>
          <div class="sd-actions"><button :disabled="busy" @click="editTask(t)">Редагувати</button><button :disabled="busy" class="sd-danger" @click="removeTask(t)">Видалити</button></div>
        </article>
        <div class="sd-actions sd-pagination"><button :disabled="busy || offset === 0" @click="changePage(-1)">← Попередня</button><span>Сторінка {{ pageNumber }} / {{ pageCount }}</span><button :disabled="busy || offset + applied.limit >= total" @click="changePage(1)">Наступна →</button></div>
      </section>
    </f7-block>
  </f7-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { projectsApi, tasksApi, getStatistics } from '../services/d1-client.js'

const projects = ref([])
const tasks = ref([])
const total = ref(0)
const offset = ref(0)
const stats = ref({ total: 0, todo: 0, in_progress: 0, done: 0 })
const busy = ref(false)
const error = ref('')
const message = ref('')
const projectId = ref(null)
const taskId = ref(null)
const statusLabels = { todo: 'До виконання', in_progress: 'У роботі', done: 'Виконано' }
const priorityLabels = { low: 'Низький', medium: 'Середній', high: 'Високий' }
const newProject = () => ({ name: '', description: '' })
const newTask = () => ({ title: '', description: '', status: 'todo', priority: 'medium', projectId: null, dueDate: '' })
const newFilters = () => ({ q: '', status: '', priority: '', limit: 5 })
const project = ref(newProject())
const task = ref(newTask())
const filters = ref(newFilters())
const applied = ref(newFilters())
const pageNumber = computed(() => Math.floor(offset.value / applied.value.limit) + 1)
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / applied.value.limit)))

async function execute(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  message.value = ''
  try { await action() }
  catch (e) { error.value = e.message }
  finally { busy.value = false }
}

async function refresh() {
  const [p, initialPage, s] = await Promise.all([
    projectsApi.list(), tasksApi.page({ ...applied.value, offset: offset.value }), getStatistics(),
  ])
  let page = initialPage
  if (offset.value > 0 && offset.value >= page.total) {
    offset.value = Math.max(0, Math.floor((page.total - 1) / applied.value.limit) * applied.value.limit)
    page = await tasksApi.page({ ...applied.value, offset: offset.value })
  }
  projects.value = p
  tasks.value = page.data
  total.value = page.total
  stats.value = s
  if (task.value.projectId && !p.some(x => x.id === task.value.projectId)) task.value.projectId = null
}
const load = () => execute(async () => { await refresh(); message.value = 'Дані D1 оновлено.' })
onMounted(load)
function resetProject() { projectId.value = null; project.value = newProject() }
function resetTask() { taskId.value = null; task.value = newTask() }
function editProject(p) { projectId.value = p.id; project.value = { name: p.name, description: p.description } }
function editTask(t) { taskId.value = t.id; task.value = { title: t.title, description: t.description, status: t.status, priority: t.priority, projectId: t.projectId, dueDate: t.dueDate || '' } }
function projectName(id) { return projects.value.find(p => p.id === id)?.name || 'Без проєкту' }
const saveProject = () => execute(async () => {
  const editing = !!projectId.value
  if (editing) await projectsApi.update(projectId.value, project.value)
  else await projectsApi.create(project.value)
  resetProject(); await refresh(); message.value = editing ? 'Проєкт оновлено в D1.' : 'Проєкт створено в D1.'
})
const saveTask = () => execute(async () => {
  const editing = !!taskId.value
  if (editing) await tasksApi.update(taskId.value, task.value)
  else await tasksApi.create(task.value)
  resetTask(); offset.value = 0; await refresh(); message.value = editing ? 'Завдання оновлено в D1.' : 'Завдання створено в D1.'
})
function removeProject(p) {
  if (!window.confirm(`Видалити проєкт «${p.name}»? Завдання залишаться без проєкту.`)) return
  return execute(async () => { await projectsApi.remove(p.id); if (projectId.value === p.id) resetProject(); await refresh(); message.value = 'Проєкт видалено з D1.' })
}
function removeTask(t) {
  if (!window.confirm(`Видалити завдання «${t.title}»?`)) return
  return execute(async () => { await tasksApi.remove(t.id); if (taskId.value === t.id) resetTask(); await refresh(); message.value = 'Завдання видалено з D1.' })
}
const applyFilters = () => execute(async () => { applied.value = { ...filters.value }; offset.value = 0; await refresh() })
function resetFilters() { filters.value = newFilters(); return applyFilters() }
const changePage = direction => execute(async () => { offset.value = Math.max(0, offset.value + direction * applied.value.limit); await refresh() })
</script>

<style scoped>
.server-data { max-width: 1100px; margin: 20px auto 40px; padding: 0 16px; color: #edf4ff; }
.sd-hero, .sd-panel { background: #142237; border: 1px solid #2c4560; border-radius: 16px; padding: 20px; margin-bottom: 16px; }
.sd-hero { background: linear-gradient(125deg,#183650,#101a2a); }
.sd-hero small { color: #54c7ef; font-weight: 700; letter-spacing: 1.5px; }
.server-data h1, .server-data h2, .server-data h3 { margin: 8px 0 12px; color: #f5f8ff; }
.server-data p { overflow-wrap: anywhere; margin: 8px 0; }
.sd-stats { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 10px; }
.sd-stats div { padding: 12px; border: 1px solid #34516d; border-radius: 10px; background: #101b2c; min-width: 0; }
.sd-stats span { display: block; font-size: 12px; overflow-wrap: anywhere; color: #a8bdd2; }
.sd-stats strong { display: block; font-size: 27px; margin-top: 6px; }
.server-data form, .server-data article { display: grid; gap: 10px; padding: 14px; margin: 12px 0; border: 1px solid #34516d; background: #101b2c; border-radius: 12px; }
.server-data label { display: grid; gap: 6px; font-size: 13px; color: #bdd0e4; min-width: 0; }
.server-data input, .server-data textarea, .server-data select, .server-data button { box-sizing: border-box; width: 100%; padding: 10px; min-height: 42px; border: 1px solid #46627e; border-radius: 8px; background: #182a40; color: #f0f6ff; font: inherit; }
.server-data input::placeholder, .server-data textarea::placeholder { color: #a4b3c8; }
.server-data textarea { min-height: 80px; resize: vertical; }
.server-data input[type=date] { color-scheme: dark; }
.server-data button { cursor: pointer; font-weight: 600; white-space: normal; }
.server-data button:disabled { opacity: .45; cursor: default; }
.server-data .sd-primary { background: #175b90; border-color: #338cd0; }
.server-data .sd-danger { background: #522b38; border-color: #a25165; }
.sd-fields { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; }
.sd-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.sd-actions button { flex: 1 1 125px; }
.sd-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.sd-tags span { background: #23415c; padding: 5px 8px; border-radius: 6px; font-size: 12px; overflow-wrap: anywhere; }
.sd-error, .sd-success { padding: 10px; border-radius: 8px; }
.sd-error { background: #592d38; color: #ffd1d5; }
.sd-success { background: #194739; color: #b7f6d4; }
.sd-pagination span { font-size: 13px; text-align: center; }
@media(max-width: 560px) { .sd-stats { grid-template-columns: repeat(2,minmax(0,1fr)); } .sd-fields { grid-template-columns: 1fr; } .sd-panel, .sd-hero { padding: 12px; } }
</style>
