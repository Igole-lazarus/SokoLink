import { useEffect, useState } from 'react'
import axios from 'axios'

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const STATUS_POLL_INTERVAL = 5000

export default function PaymentForm({ product, products, onPaymentComplete }) {
  const purchaseProducts = Array.isArray(products) ? products : product ? [product] : []
  const productName = product?.name || purchaseProducts.map((item) => item.name).join(', ')
  const [phone, setPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [checkoutRequestId, setCheckoutRequestId] = useState('')
  const [status, setStatus] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!checkoutRequestId || status !== 'pending') return undefined

    const intervalId = window.setInterval(async () => {
      try {
        const response = await axios.get(
          `${BACKEND_URL}/api/mpesa/status/${encodeURIComponent(checkoutRequestId)}`,
          {
            headers: { Authorization: `Bearer ${localStorage.getItem('jwt_token')}` },
            withCredentials: true,
          },
        )
        const paymentStatus = response.data?.status
        if (paymentStatus === 'completed' || paymentStatus === 'failed') {
          setStatus(paymentStatus)
          setMessage(paymentStatus === 'completed' && productName
            ? `Payment confirmed for ${productName}.`
            : response.data.message || (paymentStatus === 'completed'
              ? 'Payment confirmed.'
              : 'Payment was not completed.'))
        }
      } catch (error) {
        setMessage(error.response?.data?.message || error.response?.data?.error
          || 'Payment status could not be refreshed. The request is still being checked.')
      }
    }, STATUS_POLL_INTERVAL)

    return () => window.clearInterval(intervalId)
  }, [checkoutRequestId, status, productName])

  useEffect(() => {
    if (status === 'completed') onPaymentComplete?.()
  }, [status, onPaymentComplete])

  async function handleSubmit(event) {
    event.preventDefault()
    setIsSubmitting(true)
    setMessage('')
    setStatus('')
    setCheckoutRequestId('')

    try {
      const token = localStorage.getItem('jwt_token')
      const endpoint = Array.isArray(products)
        ? `${BACKEND_URL}/api/mpesa/stkpush`
        : product
          ? `${BACKEND_URL}/api/mpesa/products/${encodeURIComponent(product._id)}/stkpush`
          : `${BACKEND_URL}/api/mpesa/stkpush`
      const payload = Array.isArray(products)
        ? {
          phone: phone.trim(),
          productIds: products.map((item) => item._id),
          quantities: products.map((item) => Number(item.quantity) || 1),
        }
        : product
          ? { phone: phone.trim() }
          : { phone: phone.trim(), amount: Number(amount) }
      const response = await axios.post(
        endpoint,
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
          withCredentials: true,
        },
      )
      const requestId = response.data?.data?.CheckoutRequestID
      if (!requestId) {
        throw new Error('The payment service did not return a checkout request ID.')
      }

      setCheckoutRequestId(requestId)
      setStatus('pending')
      setMessage(response.data.message || 'Check your phone and enter your M-Pesa PIN to complete payment.')
    } catch (error) {
      setStatus('failed')
      setMessage(error.response?.data?.message || error.response?.data?.error
        || error.message || 'Could not start the payment. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className={`payment-form${purchaseProducts.length ? ' payment-form-purchase' : ''}`} onSubmit={handleSubmit}>
      {product && !Array.isArray(products) && (
        <div className="payment-product-summary">
          <span>Amount due</span>
          <strong>KES {Number(product.price).toLocaleString()}</strong>
        </div>
      )}
      <label className="payment-field">
        <span>Safaricom phone number</span>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="07XX XXX XXX"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          required
        />
      </label>
      {!purchaseProducts.length && (
        <label className="payment-field">
          <span>Amount (KES)</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            placeholder="e.g. 500"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </label>
      )}
      <button className="payment-submit" type="submit" disabled={isSubmitting || status === 'pending'}>
        {isSubmitting
          ? 'Sending request…'
          : status === 'pending'
            ? 'Waiting for confirmation…'
            : purchaseProducts.length
              ? 'Pay with M-Pesa'
              : 'Request M-Pesa payment'}
      </button>
      {message && (
        <p className={`payment-message${status ? ` payment-message-${status}` : ''}`} role="status" aria-live="polite">
          {message}
        </p>
      )}
    </form>
  )
}
