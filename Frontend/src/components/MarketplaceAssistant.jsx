import { useState } from 'react'
import axios from 'axios'
import { BACKEND_URL } from '../config/api.js'
import './MarketplaceAssistant.css'

export default function MarketplaceAssistant() {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [isLoading, setIsLoading] = useState(false)

  async function submitQuestion(event) {
    event.preventDefault()
    const submittedQuestion = question.trim()
    if (!submittedQuestion || isLoading) return

    setQuestion('')
    setMessages((currentMessages) => [...currentMessages, { role: 'user', content: submittedQuestion }])
    setIsLoading(true)

    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/assistant/chat`,
        { question: submittedQuestion },
        { headers: { Authorization: `Bearer ${localStorage.getItem('jwt_token')}` } }
      )
      setMessages((currentMessages) => [...currentMessages, {
        role: 'assistant',
        content: response.data.answer,
        sources: response.data.sources || []
      }])
    } catch (error) {
      setMessages((currentMessages) => [...currentMessages, {
        role: 'assistant',
        content: error.response?.data?.message || 'Could not reach the marketplace assistant. Please try again.',
        isError: true
      }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section id="marketplace-assistant" className="marketplace-assistant" aria-labelledby="marketplace-assistant-title">
      <div className="marketplace-assistant-heading">
        <span className="marketplace-assistant-icon" aria-hidden="true">✦</span>
        <div>
          <span className="marketplace-assistant-kicker">SOKOLINK AI</span>
          <h2 id="marketplace-assistant-title">Find what you’re looking for</h2>
          <p>Ask about products, prices, sellers, and markets in the current listings.</p>
        </div>
      </div>

      <div className="marketplace-assistant-messages" aria-live="polite">
        {!messages.length && (
          <p className="marketplace-assistant-empty">
            Try “Do you have locally made bags?” or ask about a specific item.
          </p>
        )}
        {messages.map((message, index) => (
          <article
            className={`marketplace-assistant-message marketplace-assistant-message-${message.role}`}
            key={`${message.role}-${index}`}
            role={message.isError ? 'alert' : undefined}
          >
            <span>{message.role === 'user' ? 'You' : 'SokoLink assistant'}</span>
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
          </article>
        ))}
        {isLoading && <p className="marketplace-assistant-loading" role="status">Searching listings and preparing an answer…</p>}
      </div>

      <form className="marketplace-assistant-form" onSubmit={submitQuestion}>
        <label className="visually-hidden" htmlFor="marketplace-assistant-question">Ask about marketplace products</label>
        <textarea
          id="marketplace-assistant-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask a question about the marketplace…"
          maxLength={1000}
          rows={2}
          required
        />
        <button type="submit" disabled={isLoading || !question.trim()}>
          {isLoading ? 'Searching…' : 'Ask'}
        </button>
      </form>
    </section>
  )
}
