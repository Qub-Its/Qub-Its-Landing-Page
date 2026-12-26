import { mount } from 'svelte'
import './wx.css'
import App from './App.svelte'

export default mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) })
