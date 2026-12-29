import { createApp } from 'vue'
import './styles/tokens.css'
import './styles/crayon-skin.css'
import './styles/motion.css'
import App from './App.vue'
import { initThemeStore } from './stores/useThemeStore'

initThemeStore()
createApp(App).mount('#app')
