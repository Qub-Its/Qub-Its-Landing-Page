import { mount } from 'svelte'
import '../ldg/ldg.css'
import '../ldg/shell.css'
import './tko.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'

const app = mount(App, { target: appRoot() })

mountPilot()

export default app
