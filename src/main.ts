import './style.css'
import { createGame } from './game'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('Unable to find #app container for Phaser game.')
}

app.innerHTML = ''
createGame()
