import { mount } from 'svelte'
import './ovh.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'
import { AIRCRAFT } from './aircraft/a320.js'

export default mount(App, { target: appRoot(), props: { aircraft: AIRCRAFT } })
