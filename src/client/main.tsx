import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router'
import { io } from 'socket.io-client'
import { App } from './App.tsx'
import { bindPage } from './bindPage.ts'
import { bindSocket } from './bindSocket.ts'
import './index.css'
import { createStore } from './store.ts'

const socket = io({ autoConnect: false })
const store = createStore(socket)
bindSocket(socket, store)
bindPage(window, socket, store)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
