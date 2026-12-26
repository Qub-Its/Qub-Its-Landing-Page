import { mount } from 'svelte'
import './ldg.css'
import './shell.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, {
  target: appRoot(),
})

mountPilot()

export default app
