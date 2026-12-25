import { mount } from 'svelte'
import './ldg.css'
import './shell.css'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, {
  target: document.getElementById('app'),
})

mountPilot()

export default app
