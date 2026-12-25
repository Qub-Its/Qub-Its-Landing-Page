import { mount } from 'svelte'
import { inject } from '@vercel/analytics'
import './c172.css'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, {
  target: document.getElementById('app'),
})

mountPilot()
inject()

export default app
