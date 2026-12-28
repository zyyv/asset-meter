import { createApp } from 'vue'
import mark from '../../images/mark.svg'
import App from './App.vue'
import '@fontsource-variable/instrument-sans'
import './style.css'

const icon = document.createElement('link')
icon.rel = 'icon'
icon.href = mark
document.head.append(icon)

createApp(App).mount('#app')
