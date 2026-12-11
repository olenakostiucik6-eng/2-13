import HomePage from './pages/HomePage.vue'
import TasksPage from './pages/TasksPage.vue'
import AboutPage from './pages/AboutPage.vue'
import SettingsPage from './pages/SettingsPage.vue'
import KanbanPage from './pages/KanbanPage.vue'
import ServerDataPage from './pages/ServerDataPage.vue'

const routes = [
  { path: '/', component: HomePage },
  { path: '/tasks/', component: TasksPage },
  { path: '/kanban/', component: KanbanPage },
  { path: '/about/', component: AboutPage },
  { path: '/settings/', component: SettingsPage },
  { path: '/server-data/', component: ServerDataPage },
]

export default routes