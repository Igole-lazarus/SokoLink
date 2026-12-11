import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { MARKETS } from '../constants/markets.js'

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const API_URL = `${BACKEND_URL.replace(/\/$/, '')}/api/products`
const BACKEND_ASSET_URL = import.meta.env.PROD ? '/backend' : BACKEND_URL

function productPhotoUrl(photoUrl) {
  return `${BACKEND_ASSET_URL}${photoUrl}`
}

function getProductSearchText(product) {
  const seller = product.seller || {}
  const location = seller.sellerApplication || {}
  return [
    product.name,
    product.description,
    seller.name,
    location.shopName,
    location.market,
    location.kakumaPart,
    location.block && `Block ${location.block}`,
    location.zone && `Zone ${location.zone}`
  ].filter(Boolean).join(' ').toLowerCase()
}

function getPurchaseItems(purchase) {
  const transactionProducts = Array.isArray(purchase.products) ? purchase.products : []
  const items = transactionProducts.length
    ? transactionProducts
    : [{
      product: purchase.product,
      productName: purchase.product?.name || purchase.productName,
      seller: purchase.seller || purchase.product?.seller,
      amount: purchase.amount,
    }]

  return items.map((item, index) => {
    const product = item.product && typeof item.product === 'object' ? item.product : null
    const seller = item.seller && typeof item.seller === 'object'
      ? item.seller
      : product?.seller
    return {
      key: product?._id || `${item.productName || 'product'}-${index}`,
      name: item.productName || product?.name || 'SokoLink product',
      sellerName: seller?.name,
      shopName: seller?.sellerApplication?.shopName,
    }
  })
}

function ProductCards({
  products,
  emptyMessage,
  onBuy,
  onAddToCart,
  cartProductIds = [],
  onReplacePhoto,
  replacingPhotoId,
}) {
  if (!products.length) {
    return <p className="product-empty-state">{emptyMessage}</p>
  }

  return (
    <div className="product-card-grid">
      {products.map((product) => (
        <article className="product-card" key={product._id}>
          <img
            className="product-card-photo"
            src={productPhotoUrl(product.photoUrl)}
            alt={product.name}
            onError={(event) => {
              const isColgateProduct = /^(?:calgate|colgate)$/i.test(product.name.trim())
              if (isColgateProduct && !event.currentTarget.src.endsWith('/products/colgate.png')) {
                event.currentTarget.src = '/products/colgate.png'
              }
            }}
          />
          <div className="product-card-content">
            {onReplacePhoto && (
              <label className={`product-photo-replace${replacingPhotoId === product._id ? ' product-photo-replace-disabled' : ''}`}>
                <span>{replacingPhotoId === product._id ? 'Uploading photo…' : 'Replace photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={replacingPhotoId === product._id}
                  aria-label={`Replace photo for ${product.name}`}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) onReplacePhoto(product, file)
                    event.target.value = ''
                  }}
                />
              </label>
            )}
            <div className="product-card-heading">
              <h3>{product.name}</h3>
              <strong>KES {Number(product.price).toLocaleString()}</strong>
            </div>
            <p>{product.description}</p>
            {(product.seller?.sellerApplication?.shopName || product.seller?.name) && (
              <span className="product-seller-name">
                Sold by {product.seller.sellerApplication?.shopName || product.seller.name}
              </span>
            )}
            {product.seller?.sellerApplication && (
              <span className="product-seller-location">
                {[
                  product.seller.sellerApplication.market,
                  product.seller.sellerApplication.kakumaPart,
                  product.seller.sellerApplication.block && `Block ${product.seller.sellerApplication.block}`,
                  product.seller.sellerApplication.zone && `Zone ${product.seller.sellerApplication.zone}`
                ].filter(Boolean).join(' · ')}
              </span>
            )}
            {(onBuy || onAddToCart) && (
              <div className="product-card-actions">
                {onAddToCart && (
                  <button
                    className="product-buy-button product-add-to-cart"
                    type="button"
                    onClick={() => onAddToCart(product)}
                    disabled={cartProductIds.includes(product._id)}
                  >
                    {cartProductIds.includes(product._id) ? 'Added to cart' : 'Add to cart'}
                  </button>
                )}
                {onBuy && (
                  <button className="product-buy-button product-buy-now" type="button" onClick={() => onBuy(product)}>
                    Buy now
                  </button>
                )}
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}

export function SellerProductManager({ view = 'all' }) {
  const [products, setProducts] = useState([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [photoUpdateError, setPhotoUpdateError] = useState('')
  const [photoUpdateMessage, setPhotoUpdateMessage] = useState('')
  const [replacingPhotoId, setReplacingPhotoId] = useState('')
  const photoInput = useRef(null)
  const photoPreviewUrl = useRef('')

  useEffect(() => {
    if (view === 'add-product') return undefined

    let isMounted = true
    const token = localStorage.getItem('jwt_token')

    axios.get(`${API_URL}/mine`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setProducts(response.data.products || [])
    }).catch((error) => {
      if (isMounted) {
        setErrorMessage(error.response?.data?.message || 'Could not load your product listings.')
      }
    }).finally(() => {
      if (isMounted) setIsLoading(false)
    })

    return () => { isMounted = false }
  }, [view])

  useEffect(() => {
    return () => {
      if (photoPreviewUrl.current) {
        URL.revokeObjectURL(photoPreviewUrl.current)
      }
    }
  }, [])

  function handlePhotoChange(event) {
    if (photoPreviewUrl.current) {
      URL.revokeObjectURL(photoPreviewUrl.current)
    }

    const selectedPhoto = event.target.files?.[0] || null
    const previewUrl = selectedPhoto ? URL.createObjectURL(selectedPhoto) : ''
    photoPreviewUrl.current = previewUrl
    setPhoto(selectedPhoto)
    setPhotoPreview(previewUrl)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setIsSubmitting(true)

    try {
      const token = localStorage.getItem('jwt_token')
      const formData = new FormData()
      formData.append('name', name)
      formData.append('description', description)
      formData.append('price', price)
      if (photo) formData.append('photo', photo)

      const response = await axios.post(API_URL, formData, {
        headers: { Authorization: `Bearer ${token}` }
      })

      setSuccessMessage(response.data.message || 'Product listed successfully.')
      setName('')
      setDescription('')
      setPrice('')
      setPhoto(null)
      if (photoPreviewUrl.current) {
        URL.revokeObjectURL(photoPreviewUrl.current)
        photoPreviewUrl.current = ''
      }
      setPhotoPreview('')
      if (photoInput.current) photoInput.current.value = ''
      setProducts((currentProducts) => [response.data.product, ...currentProducts])
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not create the product listing.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleReplacePhoto(product, file) {
    setPhotoUpdateError('')
    setPhotoUpdateMessage('')
    setReplacingPhotoId(product._id)

    try {
      const formData = new FormData()
      formData.append('photo', file)
      const token = localStorage.getItem('jwt_token')
      const response = await axios.patch(`${API_URL}/${product._id}/photo`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      })

      setProducts((currentProducts) => currentProducts.map((currentProduct) => (
        currentProduct._id === product._id
          ? { ...currentProduct, photoUrl: response.data.photoUrl }
          : currentProduct
      )))
      setPhotoUpdateMessage(response.data.message || 'Product photo updated successfully.')
    } catch (error) {
      setPhotoUpdateError(error.response?.data?.message || 'Could not update the product photo.')
    } finally {
      setReplacingPhotoId('')
    }
  }

  const showCreatePanel = view === 'all' || view === 'add-product'
  const showProductsPanel = view === 'all' || view === 'products'

  return (
    <div className={`product-manager${view === 'all' ? '' : ' product-manager-single'}${view === 'products' ? ' product-manager-products' : ''}`}>
      {showCreatePanel && (
        <section className="product-panel product-create-panel">
          <div className="product-panel-heading">
            <div>
              <span className="role-kicker">New listing</span>
              <h2>Add a product</h2>
            </div>
          </div>

          <form className="product-form" onSubmit={handleSubmit}>
            <label className="product-field">
              <span>Product name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required />
            </label>
            <label className="product-field">
              <span>Description</span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={4} required />
            </label>
            <label className="product-field">
              <span>Price (KES)</span>
              <input type="number" value={price} onChange={(event) => setPrice(event.target.value)} min="1" step="1" required />
            </label>
            <label className="product-field">
              <span>Product photo <small>JPEG, PNG, or WebP; up to 5 MB</small></span>
              <input
                ref={photoInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                required
              />
            </label>
            {photoPreview && <img className="product-photo-preview" src={photoPreview} alt="Product preview" />}
            {errorMessage && <p className="product-feedback product-feedback-error" role="alert">{errorMessage}</p>}
            {successMessage && <p className="product-feedback product-feedback-success" role="status">{successMessage}</p>}
            <button className="product-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Publishing…' : 'Publish product'}
            </button>
          </form>
        </section>
      )}

      {showProductsPanel && (
        <section className="product-panel">
          <div className="product-panel-heading">
            <div>
              <span className="role-kicker">Your shop</span>
              <h2>Your listings</h2>
            </div>
            {products.length > 0 && <span className="product-count">{products.length}</span>}
          </div>
          {isLoading
            ? <p className="product-empty-state">Loading your listings…</p>
            : (
              <>
                {photoUpdateError && <p className="product-feedback product-feedback-error" role="alert">{photoUpdateError}</p>}
                {photoUpdateMessage && <p className="product-feedback product-feedback-success" role="status">{photoUpdateMessage}</p>}
                <ProductCards
                  products={products}
                  emptyMessage="Your published products will appear here."
                  onReplacePhoto={handleReplacePhoto}
                  replacingPhotoId={replacingPhotoId}
                />
              </>
            )}
        </section>
      )}
    </div>
  )
}

export function SellerSalesOverview({ onUnauthorized }) {
  const [metrics, setMetrics] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    const token = localStorage.getItem('jwt_token')

    axios.get(`${BACKEND_URL.replace(/\/$/, '')}/api/auth/seller-metrics`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setMetrics(response.data)
    }).catch((error) => {
      if (isMounted) {
        if (error.response?.status === 401) {
          onUnauthorized?.()
          return
        }
        setErrorMessage(error.response?.data?.message || 'Could not load your completed sales.')
      }
    }).finally(() => {
      if (isMounted) setIsLoading(false)
    })

    return () => { isMounted = false }
  }, [onUnauthorized])

  const salesByProduct = metrics?.salesByProduct || []
  const grossSales = Number(metrics?.grossSales || 0)
  const chartColors = ['#4d59be', '#e87963', '#499b77', '#e9ad4b', '#4f91b2', '#9662a5', '#e36e83', '#5c687f']
  const chartSegments = salesByProduct.reduce((chart, product, index) => {
    const productSales = Math.max(0, Number(product.sales) || 0)
    if (!productSales || !grossSales) return chart

    const end = chart.offset + (productSales / grossSales) * 360
    return {
      offset: end,
      segments: [
        ...chart.segments,
        `${chartColors[index % chartColors.length]} ${chart.offset}deg ${end}deg`
      ]
    }
  }, { offset: 0, segments: [] }).segments

  const pieStyle = chartSegments.length
    ? { background: `conic-gradient(${chartSegments.join(', ')})` }
    : undefined

  return (
    <section className="seller-sales-overview" id="activity" aria-labelledby="seller-sales-title">
      <div className="seller-sales-heading">
        <div>
          <span className="role-kicker">Completed sales</span>
          <h2 id="seller-sales-title">Your sales performance</h2>
          <p>Only M-Pesa payments confirmed as completed are included.</p>
        </div>
      </div>
      {errorMessage
        ? <p className="product-feedback product-feedback-error" role="alert">{errorMessage}</p>
        : isLoading
          ? <p className="product-empty-state">Loading your sales statistics…</p>
          : (
            <>
              <div className="seller-sales-summary">
                <article className="seller-sales-stat">
                  <span>Total sales</span>
                  <strong>KES {grossSales.toLocaleString()}</strong>
                  <small>From your completed orders</small>
                </article>
                <article className="seller-sales-stat">
                  <span>Completed orders</span>
                  <strong>{Number(metrics?.completedOrders || 0).toLocaleString()}</strong>
                  <small>Payments confirmed by M-Pesa</small>
                </article>
                <article className="seller-sales-stat">
                  <span>Items sold</span>
                  <strong>{Number(metrics?.unitsSold || 0).toLocaleString()}</strong>
                  <small>Items in completed orders</small>
                </article>
              </div>

              <div className="seller-sales-breakdown">
                <div className="seller-sales-chart-copy">
                  <h3>Sales by product</h3>
                  <p>Share of your completed sales revenue</p>
                </div>
                {salesByProduct.length
                  ? (
                    <div className="seller-sales-chart">
                      <div
                        className="seller-sales-pie"
                        style={pieStyle}
                        role="img"
                        aria-label={`Sales share by product. Total completed sales: KES ${grossSales.toLocaleString()}.`}
                      >
                        <div className="seller-sales-pie-center">
                          <span>Total sales</span>
                          <strong>KES {grossSales.toLocaleString()}</strong>
                        </div>
                      </div>
                      <ul className="seller-sales-legend">
                        {salesByProduct.map((product, index) => (
                          <li key={product.productId || `${product.productName}-${index}`}>
                            <span
                              className="seller-sales-legend-dot"
                              style={{ backgroundColor: chartColors[index % chartColors.length] }}
                              aria-hidden="true"
                            />
                            <span className="seller-sales-legend-name">{product.productName}</span>
                            <span className="seller-sales-legend-value">
                              KES {Number(product.sales || 0).toLocaleString()}
                            </span>
                            <small>{Number(product.unitsSold || 0).toLocaleString()} sold</small>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                  : <p className="seller-sales-empty">No completed sales yet. Confirmed orders will appear here.</p>}
              </div>
            </>
          )}
    </section>
  )
}

export function BuyerPurchaseActivity({ onUnauthorized }) {
  const [purchases, setPurchases] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [resendingId, setResendingId] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    const token = localStorage.getItem('jwt_token')

    axios.get(`${BACKEND_URL.replace(/\/$/, '')}/api/mpesa/purchases/mine`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((response) => {
      if (isMounted) setPurchases(response.data.purchases || [])
    }).catch((error) => {
      if (isMounted) {
        if (error.response?.status === 401) {
          onUnauthorized?.()
          return
        }
        setErrorMessage(error.response?.data?.message || 'Could not load your completed purchases.')
      }
    }).finally(() => {
      if (isMounted) setIsLoading(false)
    })

    return () => { isMounted = false }
  }, [onUnauthorized])

  async function resendReceipt(purchaseId) {
    setErrorMessage('')
    setResendingId(purchaseId)

    try {
      const token = localStorage.getItem('jwt_token')
      const response = await axios.post(
        `${BACKEND_URL.replace(/\/$/, '')}/api/mpesa/purchases/${encodeURIComponent(purchaseId)}/receipt`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      )
      setPurchases((currentPurchases) => currentPurchases.map((purchase) => (
        purchase._id === purchaseId
          ? { ...purchase, receiptEmailStatus: response.data.receiptEmailStatus }
          : purchase
      )))
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not resend your purchase receipt.')
    } finally {
      setResendingId('')
    }
  }

  const totalSpent = purchases.reduce((total, purchase) => {
    const amount = Number(purchase.amount)
    return Number.isFinite(amount) ? total + amount : total
  }, 0)

  return (
    <section className="buyer-purchase-activity" id="activity" aria-labelledby="buyer-activity-title">
      <div className="buyer-purchase-activity-heading">
        <div>
          <span className="role-kicker">Your orders</span>
          <h2 id="buyer-activity-title">Completed purchases</h2>
        </div>
      </div>
      {!isLoading && !errorMessage && (
        <div className="buyer-spending-summary" aria-label="Spending summary">
          <div>
            <span>Total spent recorded</span>
            <strong>KES {totalSpent.toLocaleString()}</strong>
            <small>Across completed purchases on your account</small>
          </div>
          <div>
            <span>Products bought</span>
            <strong>{purchases.reduce((count, purchase) => count + getPurchaseItems(purchase).length, 0).toLocaleString()}</strong>
            <small>Items across completed purchases</small>
          </div>
          <div>
            <span>Completed transactions</span>
            <strong>{purchases.length.toLocaleString()}</strong>
            <small>Only completed payments are included</small>
          </div>
        </div>
      )}
      {errorMessage
        ? <p className="product-feedback product-feedback-error" role="alert">{errorMessage}</p>
        : isLoading
          ? <p className="product-empty-state">Loading your purchase activity…</p>
          : purchases.length === 0
            ? <p className="product-empty-state">No completed purchases yet. Paid and completed orders will appear here.</p>
            : (
              <div className="buyer-purchase-list">
                {purchases.map((purchase) => {
                  const items = getPurchaseItems(purchase)
                  return (
                    <article className="buyer-purchase-row" key={purchase._id}>
                      <div className="buyer-purchase-details">
                        <strong>{items.length} {items.length === 1 ? 'product' : 'products'}</strong>
                        {items.map((item) => (
                          <span className="buyer-purchase-item-meta" key={item.key}>
                            {item.name} · Seller: {item.sellerName || 'Unavailable'} · Shop: {item.shopName || 'Unavailable'}
                          </span>
                        ))}
                        <span>
                          {purchase.mpesaReceiptNumber
                            ? `M-Pesa receipt: ${purchase.mpesaReceiptNumber}`
                            : 'Payment completed'}
                        </span>
                        <time dateTime={purchase.transactionDate || purchase.createdAt}>
                          {new Date(purchase.transactionDate || purchase.createdAt).toLocaleString()}
                        </time>
                        <span className={`buyer-purchase-receipt buyer-purchase-receipt-${purchase.receiptEmailStatus || 'pending'}`}>
                          {purchase.receiptEmailStatus === 'sent'
                            ? 'Email receipt sent'
                            : purchase.receiptEmailStatus === 'failed'
                              ? 'Receipt email failed'
                              : purchase.receiptEmailStatus === 'sending'
                                ? 'Sending receipt email…'
                                : 'Receipt email pending'}
                        </span>
                        {purchase.receiptEmailStatus === 'failed' && (
                          <button
                            className="buyer-purchase-resend"
                            type="button"
                            onClick={() => resendReceipt(purchase._id)}
                            disabled={resendingId === purchase._id}
                          >
                            {resendingId === purchase._id ? 'Resending…' : 'Resend receipt'}
                          </button>
                        )}
                      </div>
                      <div className="buyer-purchase-summary">
                        <strong>KES {Number(purchase.amount).toLocaleString()}</strong>
                        <span>Paid · Completed</span>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
    </section>
  )
}

export function BuyerMarketplace({ onAddToCart, onBuy, cartProductIds = [] }) {
  const [products, setProducts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedMarket, setSelectedMarket] = useState('')

  useEffect(() => {
    let isMounted = true

    axios.get(API_URL)
      .then((response) => {
        if (isMounted) setProducts(response.data.products || [])
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Could not load marketplace products.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => { isMounted = false }
  }, [])

  const normalizedSearch = searchTerm.trim().toLowerCase()
  const filteredProducts = products.filter((product) => {
    const matchesSearch = !normalizedSearch || getProductSearchText(product).includes(normalizedSearch)
    const productMarket = product.seller?.sellerApplication?.market || ''
    const matchesMarket = !selectedMarket || productMarket === selectedMarket
    return matchesSearch && matchesMarket
  })

  return (
    <section className="product-panel buyer-marketplace">
      <div className="product-panel-heading">
        <div>
          <span className="role-kicker">Discover local goods</span>
          <h2>Marketplace</h2>
        </div>
      </div>
      <div className="marketplace-filters" id="marketplace-search">
        <label>
          <span>Search shops, products, blocks, zones, or Kakuma part</span>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="e.g. shop name, Block 5, Zone 2"
          />
        </label>
        <label>
          <span>Choose a market</span>
          <select value={selectedMarket} onChange={(event) => setSelectedMarket(event.target.value)}>
            <option value="">All markets</option>
            {MARKETS.map((market) => <option key={market} value={market}>{market}</option>)}
          </select>
        </label>
      </div>
      {errorMessage
        ? <p className="product-feedback product-feedback-error" role="alert">{errorMessage}</p>
        : isLoading
          ? <p className="product-empty-state">Loading marketplace…</p>
          : <ProductCards
            products={filteredProducts}
            emptyMessage={products.length
              ? 'No shops or products match these filters.'
              : 'No products are listed yet. Check back soon.'}
            onBuy={onBuy}
            onAddToCart={onAddToCart}
            cartProductIds={cartProductIds}
          />}
    </section>
  )
}
