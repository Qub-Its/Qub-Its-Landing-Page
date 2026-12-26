import { mount } from 'svelte'
import { inject } from '@vercel/analytics'
import './hub.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'

const app = mount(App, { target: appRoot() })

inject()

export default app
