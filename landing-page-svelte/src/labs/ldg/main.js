import { mount } from 'svelte'
import './ldg.css'
import App from './App.svelte'

export default mount(App, {
  target: document.getElementById('app'),
})
