import { mount } from 'svelte'
import { inject } from '@vercel/analytics'
import './e6b.css'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, {
  target: document.getElementById('app'),
})

mountPilot()
inject()

export default app
