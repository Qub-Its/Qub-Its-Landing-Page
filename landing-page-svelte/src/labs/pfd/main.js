import { mount } from 'svelte'
import { inject } from '@vercel/analytics'
import './pfd.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'
import { mountPilot } from '../shared/pilot/chip.js'
import { detectLang } from './i18n.js'
import { maybeIntro } from '../shared/intro/intro.js'

const app = mount(App, {
  target: appRoot(),
})

maybeIntro({ target: 'pfd', lang: detectLang() })
mountPilot()
inject()

export default app
