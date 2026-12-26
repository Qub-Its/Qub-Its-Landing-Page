import { mount } from 'svelte'
import './chart.css'
import App from './App.svelte'

export default mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) })
