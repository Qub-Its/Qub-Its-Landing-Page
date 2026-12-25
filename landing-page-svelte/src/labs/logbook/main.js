import { mount } from 'svelte'
import { inject } from '@vercel/analytics'
import './logbook.css'
import App from './App.svelte'

const app = mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) })

inject()

export default app
