import { mount } from 'svelte'
import './chart.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'

export default mount(App, { target: appRoot() })
