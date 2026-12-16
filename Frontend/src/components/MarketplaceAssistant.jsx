import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { BACKEND_URL } from '../config/api.js'
import './MarketplaceAssistant.css'

export default function MarketplaceAssistant({ audience = 'buyer' }) {
  const isAdmin = audience === 'admin'
  const [isOpen, setIsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([{
    role: 'assistant',
    content: isAdmin
      ? 'Hi! I’m SokoLink Admin AI. Ask about users, sellers, listed products, or completed sales.'
      : 'Hi there! I’m Dorka AI, your friendly SokoLink shopping assistant. How are you doing today? I can help you find products, compare prices, and explore local sellers and markets.'
  }])
  const [isLoading, setIsLoading] = useState(false)
  const questionInput = useRef(null)
  const messagesEnd = useRef(null)

  useEffect(() => {
    if (isOpen) questionInput.current?.focus()
  }, [isOpen])

  useEffect(() => {
    if (isOpen) messagesEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [isOpen, isLoading, messages])

  async function submitQuestion(event) {
    event.preventDefault()
    const submittedQuestion = question.trim()
    if (!submittedQuestion || isLoading) return

    setQuestion('')
    setMessages((currentMessages) => [...currentMessages, { role: 'user', content: submittedQuestion }])
    setIsLoading(true)

    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/assistant/${isAdmin ? 'admin-chat' : 'chat'}`,
        { question: submittedQuestion },
        { headers: { Authorization: `Bearer ${localStorage.getItem('jwt_token')}` } }
      )
      setMessages((currentMessages) => [...currentMessages, {
        role: 'assistant',
        content: response.data.answer,
        sources: response.data.sources || []
      }])
    } catch (error) {
      const errorMessage = error.response?.data?.message || (
        isAdmin && error.response?.status === 404
          ? 'Admin AI is not available on the server yet. Deploy the latest backend update and try again.'
          : isAdmin
            ? 'Could not reach SokoLink Admin AI. Please try again.'
            : 'Could not reach the marketplace assistant. Please try again.'
      )
      setMessages((currentMessages) => [...currentMessages, {
        role: 'assistant',
        content: errorMessage,
        isError: true
      }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="marketplace-assistant">
      {isOpen && (
        <section
          id="marketplace-assistant-panel"
          className="marketplace-assistant-panel"
          role="dialog"
          aria-labelledby="marketplace-assistant-title"
        >
          <header className="marketplace-assistant-header">
            <span className="marketplace-assistant-avatar" aria-hidden="true">✦</span>
            <div className="marketplace-assistant-header-copy">
              <h2 id="marketplace-assistant-title">{isAdmin ? 'SokoLink Admin AI' : 'Dorka AI'}</h2>
              <span><i /> {isAdmin ? 'Marketplace insights' : 'Here to help you shop'}</span>
            </div>
            <button
              className="marketplace-assistant-close"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div className="marketplace-assistant-messages" aria-live="polite">
            {messages.map((message, index) => (
              <article
                className={`marketplace-assistant-message marketplace-assistant-message-${message.role}`}
                key={`${message.role}-${index}`}
                role={message.isError ? 'alert' : undefined}
              >
                {message.role === 'assistant' && <span className="marketplace-assistant-message-avatar" aria-hidden="true">✦</span>}
                <div className="marketplace-assistant-bubble">
                  <p>{message.content}</p>
                  {message.sources?.length > 0 && (
                    <ul className="marketplace-assistant-sources" aria-label="Relevant product listings">
                      {message.sources.map((source) => (
                        <li key={source.id}>
                          <strong>{source.name}</strong>
                          <span>KES {Number(source.price).toLocaleString()}</span>
                          {(source.seller || source.market) && (
                            <small>{[source.seller, source.market].filter(Boolean).join(' · ')}</small>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
            {isLoading && (
              <p className="marketplace-assistant-loading" role="status">
                <span /><span /><span /> {isAdmin ? 'Reviewing marketplace records' : 'Searching listings'}
              </p>
            )}
            <div ref={messagesEnd} />
          </div>

          <form className="marketplace-assistant-form" onSubmit={submitQuestion}>
            <label className="visually-hidden" htmlFor="marketplace-assistant-question">
              {isAdmin ? 'Ask about marketplace records' : 'Ask about marketplace products'}
            </label>
            <textarea
              ref={questionInput}
              id="marketplace-assistant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={isAdmin ? 'Ask about users, sellers, products, or sales…' : 'Ask me anything about the marketplace…'}
              maxLength={1000}
              rows={1}
              required
            />
            <button type="submit" disabled={isLoading || !question.trim()} aria-label="Send message">
              <span aria-hidden="true">↑</span>
            </button>
          </form>
          <p className="marketplace-assistant-disclaimer">
            {isAdmin
              ? 'Insights use account totals, current products, and completed sales.'
              : 'Answers are based on current marketplace listings.'}
          </p>
        </section>
      )}

      <button
        className={`marketplace-assistant-launcher${isOpen ? ' marketplace-assistant-launcher-open' : ''}`}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="marketplace-assistant-panel"
        aria-label={isOpen ? 'Close assistant chat' : `Open ${isAdmin ? 'admin' : 'Dorka AI'} chat`}
      >
        {isOpen
          ? <span className="marketplace-assistant-launcher-close" aria-hidden="true">×</span>
          : <><span className="marketplace-assistant-launcher-icon" aria-hidden="true">✦</span><span>{isAdmin ? 'Ask Admin AI' : 'Chat with Dorka AI'}</span></>}
      </button>
    </div>
  )
}
