import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router'
import { io } from 'socket.io-client'
import { App } from './App.tsx'
import { bindPage } from './bindPage.ts'
import { bindSocket } from './bindSocket.ts'
import './index.css'
import './modes.css'
import { createStore } from './store.ts'

// By default socket.io starts over HTTP and then switches. A player who left during the switch
// stayed in the room for 45 seconds, because the server missed it.
const socket = io({ autoConnect: false, transports: ['websocket'] })
const store = createStore(socket)
bindSocket(socket, store)
bindPage(window, socket)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
