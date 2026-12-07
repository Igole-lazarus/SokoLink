import { useEffect, useRef, useState } from 'react'
import axios from 'axios'

const welcomeMessage = {
  role: 'assistant',
  content: 'Hi! I’m the SokoLink assistant. Ask me about finding products, buying, or selling.',
  welcome: true,
}

export default function ChatWidget({ isOpen, onOpenChange }) {
  const [messages, setMessages] = useState([welcomeMessage])
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, error])

  async function sendMessage(event) {
    event.preventDefault()
    const content = input.trim()
    if (!content || isSending) return

    const conversation = [
      ...messages
        .filter((message) => !message.welcome)
        .map(({ role, content: messageContent }) => ({ role, content: messageContent })),
      { role: 'user', content },
    ].slice(-12)

    setMessages((current) => [...current, { role: 'user', content }])
    setInput('')
    setError('')
    setIsSending(true)

    try {
      const { data } = await axios.post('/api/chat', { messages: conversation })
      setMessages((current) => [...current, { role: 'assistant', content: data.reply }])
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        'Could not reach the assistant. Please try again.',
      )
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="chat-widget">
      {isOpen && (
        <section className="chat-panel" aria-label="SokoLink assistant chat">
          <header className="chat-header">
            <div className="chat-avatar" aria-hidden="true">S</div>
            <div className="chat-heading">
              <strong>SokoLink Assistant</strong>
              <span>Here to help</span>
            </div>
            <button
              className="chat-close"
              type="button"
              aria-label="Close chat"
              onClick={() => onOpenChange(false)}
            >
              ×
            </button>
          </header>

          <div className="chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div
                className={`chat-message chat-message-${message.role}`}
                key={`${message.role}-${index}`}
              >
                {message.content}
              </div>
            ))}
            {isSending && (
              <div className="chat-message chat-message-assistant chat-typing" role="status">
                Thinking…
              </div>
            )}
            {error && <p className="chat-error" role="alert">{error}</p>}
            <div ref={messagesEndRef} />
          </div>

          <form className="chat-form" onSubmit={sendMessage}>
            <input
              aria-label="Message the SokoLink assistant"
              autoComplete="off"
              maxLength={1200}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask us anything…"
              value={input}
            />
            <button type="submit" disabled={isSending || !input.trim()} aria-label="Send message">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
              </svg>
            </button>
          </form>
          <p className="chat-disclaimer">AI responses may not always be accurate.</p>
        </section>
      )}

      <button
        className={`chat-toggle${isOpen ? ' chat-toggle-open' : ''}`}
        type="button"
        aria-label={isOpen ? 'Close SokoLink assistant' : 'Chat with SokoLink'}
        aria-expanded={isOpen}
        onClick={() => onOpenChange(!isOpen)}
      >
        {isOpen ? (
          <span aria-hidden="true">×</span>
        ) : (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
            </svg>
            <span>Chat with us</span>
          </>
        )}
      </button>
    </div>
  )
}
