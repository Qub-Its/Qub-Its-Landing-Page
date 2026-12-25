import { mount } from 'svelte'
import './ovh.css'
import App from './App.svelte'
import { AIRCRAFT } from './aircraft/a320.js'

export default mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')), props: { aircraft: AIRCRAFT } })
