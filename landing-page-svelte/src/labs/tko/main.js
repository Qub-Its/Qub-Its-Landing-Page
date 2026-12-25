import { mount } from 'svelte'
import '../ldg/ldg.css'
import '../ldg/shell.css'
import './tko.css'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) })

mountPilot()

export default app
