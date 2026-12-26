import { mount } from 'svelte'
import './wx.css'
import { appRoot } from '../shared/boot.js'
import App from './App.svelte'

export default mount(App, { target: appRoot() })
