import { mount } from 'svelte'
import { inject } from '@vercel/analytics'
import './g1000.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, {
  target: appRoot(),
})

mountPilot()
inject()

export default app
