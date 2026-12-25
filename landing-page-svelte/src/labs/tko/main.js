import { mount } from 'svelte'
import '../ldg/ldg.css'
import '../ldg/shell.css'
import './tko.css'
import App from './App.svelte'

export default mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) })
