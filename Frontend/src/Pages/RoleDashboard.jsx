import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { SokoLinkLogo } from '../components/Brand.jsx'
import { BuyerMarketplace, BuyerPurchaseActivity, SellerProductManager, SellerSalesOverview } from '../components/Products.jsx'
import MarketplaceAssistant from '../components/MarketplaceAssistant.jsx'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import './RoleDashboard.css'

const dashboardContent = {
  buyer: {
    heading: 'Your marketplace',
    description: 'Discover trusted local businesses and manage your purchases.',
  },
  seller: {
    heading: 'Your seller workspace',
    description: 'Manage your shop and stay on top of customer activity.',
  },
}

export default function RoleDashboard({ role, page = 'overview', PaymentForm }) {
  const navigate = useNavigate()
  const location = useLocation()
  const content = dashboardContent[role]
  const navItems = role === 'seller'
    ? [
      { id: 'overview', to: '/seller/dashboard', icon: '▦', label: 'Overview' },
      { id: 'products', to: '/seller/products', icon: '▣', label: 'My products' },
      { id: 'add-product', to: '/seller/add-product', icon: '+', label: 'Add product' },
      { id: 'profile', to: '/profile', icon: '◎', label: 'My Profile' },
      { id: 'activity', to: '/seller/dashboard#activity', icon: '◷', label: 'Activity' },
    ]
    : [
      { id: 'overview', to: '/buyer/dashboard', icon: '▦', label: 'Overview' },
      { id: 'marketplace', to: '/buyer/marketplace', icon: '⌕', label: 'Marketplace' },
      { id: 'profile', to: '/profile', icon: '◎', label: 'My Profile' },
      { id: 'activity', to: '/buyer/dashboard#activity', icon: '◷', label: 'Activity' },
    ]
  const activeNavigationItem = role === 'buyer'
    ? page === 'marketplace'
      ? 'marketplace'
      : page === 'profile'
        ? 'profile'
        : location.hash === '#activity' ? 'activity' : 'overview'
    : page === 'products' || page === 'add-product'
      ? page
      : page === 'profile'
        ? 'profile'
        : location.hash === '#activity' ? 'activity' : 'overview'
  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user_data') || 'null')
    } catch (error) {
      console.error('Could not read the signed-in user:', error)
      return null
    }
  })
  const sellerDisplayName = user?.sellerApplication?.shopName?.trim() || user?.name?.trim() || 'Seller'
  const cartStorageKey = `sokolink-buyer-cart:${user?.id || user?._id || 'account'}`
  const [cartProducts, setCartProducts] = useState(() => {
    if (role !== 'buyer') return []
    try {
      const savedCart = JSON.parse(localStorage.getItem(cartStorageKey) || '[]')
      return Array.isArray(savedCart)
        ? savedCart.map((product) => {
          const quantity = Math.max(1, Math.min(99, Math.trunc(Number(product.quantity) || 1)))
          return { ...product, quantity }
        })
        : []
    } catch (error) {
      console.error('Could not read the saved cart:', error)
      return []
    }
  })
  const [cartMessage, setCartMessage] = useState('')
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isBuyerMenuOpen, setIsBuyerMenuOpen] = useState(false)
  const [isSellerMenuOpen, setIsSellerMenuOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth > 620
  )
  const [checkoutProducts, setCheckoutProducts] = useState(null)
  const [orderSuccessful, setOrderSuccessful] = useState(false)
  const cartButtonRef = useRef(null)
  const buyerMenuToggleRef = useRef(null)
  const sellerMenuToggleRef = useRef(null)
  const buyerTopbarRef = useRef(null)
  const dialogCloseRef = useRef(null)
  const isBuyerDialogOpen = role === 'buyer' && (isCartOpen || checkoutProducts !== null)
  const cartItemCount = cartProducts.reduce((total, product) => total + (Number(product.quantity) || 1), 0)

  useEffect(() => {
    if (role !== 'buyer') return
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cartProducts))
    } catch (error) {
      console.error('Could not save the cart:', error)
    }
  }, [cartProducts, cartStorageKey, role])

  useEffect(() => {
    if (!isBuyerDialogOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogCloseRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsCartOpen(false)
        setCheckoutProducts(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isBuyerDialogOpen])

  useEffect(() => {
    if (!isBuyerMenuOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsBuyerMenuOpen(false)
        buyerMenuToggleRef.current?.focus()
      }
    }

    function handlePointerDown(event) {
      if (!buyerTopbarRef.current?.contains(event.target)) {
        setIsBuyerMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('pointerdown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isBuyerMenuOpen])

  useEffect(() => {
    if (role !== 'seller' || !isSellerMenuOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape' && window.innerWidth <= 620) {
        setIsSellerMenuOpen(false)
        sellerMenuToggleRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isSellerMenuOpen, role])
  const [showSellerApprovalNotice, setShowSellerApprovalNotice] = useState(() => {
    try {
      const savedUser = JSON.parse(localStorage.getItem('user_data') || 'null')
      const userId = savedUser?.id || savedUser?._id
      return role === 'seller'
        && savedUser?.sellerApplication?.status === 'approved'
        && localStorage.getItem(`seller-approval-notice:${userId}`) !== 'dismissed'
    } catch (error) {
      console.error('Could not read seller approval notice state:', error)
      return false
    }
  })

  const signOut = useCallback(() => {
    localStorage.removeItem('jwt_token')
    localStorage.removeItem('user_data')
    navigate('/login', { replace: true })
  }, [navigate])

  function addToCart(product) {
    setCartMessage('')
    if (cartProducts.some((item) => item._id === product._id)) return
    if (cartProducts.length >= 20) {
      setCartMessage('Your cart can contain up to 20 different products.')
      return
    }
    setCartProducts((currentCart) => [...currentCart, { ...product, quantity: 1 }])
  }

  function removeFromCart(productId) {
    setCartProducts((currentCart) => currentCart.filter((product) => product._id !== productId))
  }

  function updateCartQuantity(productId, quantity) {
    const nextQuantity = Math.max(1, Math.min(99, Math.trunc(quantity)))
    setCartProducts((currentCart) => currentCart.map((product) => (
      product._id === productId ? { ...product, quantity: nextQuantity } : product
    )))
  }

  function openCart() {
    setOrderSuccessful(false)
    setCheckoutProducts(null)
    setIsCartOpen(true)
  }

  function beginCheckout(products) {
    if (!products.length) return
    setCartMessage('')
    setOrderSuccessful(false)
    setIsCartOpen(false)
    setCheckoutProducts([...products])
  }

  function closeBuyerDialog() {
    setIsCartOpen(false)
    setCheckoutProducts(null)
    setOrderSuccessful(false)
    cartButtonRef.current?.focus()
  }

  const handlePaymentComplete = useCallback(() => {
    setOrderSuccessful(true)
    const purchasedProductIds = new Set((checkoutProducts || []).map((product) => product._id))
    setCartProducts((currentCart) => currentCart.filter((product) => !purchasedProductIds.has(product._id)))
  }, [checkoutProducts])

  function dismissSellerApprovalNotice() {
    const userId = user?.id || user?._id
    if (userId) {
      try {
        localStorage.setItem(`seller-approval-notice:${userId}`, 'dismissed')
      } catch (error) {
        console.error('Could not save seller approval notice state:', error)
      }
    }
    setShowSellerApprovalNotice(false)
  }

  return (
    <main className={`role-dashboard role-dashboard-${role}${role === 'seller' && !isSellerMenuOpen ? ' seller-menu-closed' : ''}`}>
      {role === 'seller' && (
        <aside className={`role-sidebar${isSellerMenuOpen ? ' is-open' : ''}`}>
          <div className="role-sidebar-context">
            <span>SELLER WORKSPACE</span>
            <strong>Shop management</strong>
          </div>
          <ProfileAvatar user={user} role={role} />
          <nav className="role-nav" id="seller-dashboard-navigation" aria-label={`${role} dashboard navigation`}>
            <span className="role-nav-heading">SHOP TOOLS</span>
            {navItems.map((item) => (
              <Link
                className={`role-nav-link${activeNavigationItem === item.id ? ' active' : ''}`}
                to={item.to}
                key={item.id}
                aria-current={activeNavigationItem === item.id ? 'page' : undefined}
                onClick={() => {
                  if (window.innerWidth <= 620) setIsSellerMenuOpen(false)
                }}
              >
                <span aria-hidden="true">{item.icon}</span> {item.label}
                {item.id === 'products' && <span className="role-nav-arrow" aria-hidden="true">→</span>}
              </Link>
            ))}
          </nav>
          <button className="role-signout" type="button" onClick={signOut}>Sign out <span aria-hidden="true">↗</span></button>
        </aside>
      )}

      <section className="role-main" id="overview">
        <header className="role-topbar" ref={role === 'buyer' ? buyerTopbarRef : undefined}>
          {role === 'buyer'
            ? <SokoLinkLogo className="buyer-topbar-brand" />
            : <SokoLinkLogo className="seller-topbar-brand" />}
          {role === 'buyer' && (
            <nav
              className={`buyer-topbar-nav${isBuyerMenuOpen ? ' is-open' : ''}`}
              id="buyer-dashboard-navigation"
              aria-label="Buyer dashboard navigation"
            >
              <button
                ref={cartButtonRef}
                className="buyer-topbar-cart"
                type="button"
                onClick={() => { setIsBuyerMenuOpen(false); openCart() }}
                aria-haspopup="dialog"
                aria-expanded={isBuyerDialogOpen}
                aria-label={`Open shopping cart, ${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'}`}
                title="Open shopping cart"
              >
                <svg className="buyer-topbar-cart-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 7H6" />
                  <circle cx="9" cy="19" r="1.25" />
                  <circle cx="18" cy="19" r="1.25" />
                </svg>
                <span>{cartItemCount}</span>
              </button>
              {navItems.filter((item) => item.id !== 'overview').map((item) => (
                <Link
                  className={`buyer-topbar-link${activeNavigationItem === item.id ? ' active' : ''}`}
                  to={item.to}
                  key={item.id}
                  aria-current={activeNavigationItem === item.id ? 'page' : undefined}
                  onClick={(event) => {
                    setIsBuyerMenuOpen(false)
                    if (item.id === 'marketplace' && page === 'marketplace') {
                      event.preventDefault()
                      document.getElementById('marketplace-search')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                  }}
                >
                  {item.label}
                </Link>
              ))}
              <button className="buyer-topbar-signout" type="button" onClick={() => { setIsBuyerMenuOpen(false); signOut() }}>Sign out</button>
            </nav>
          )}
          {role === 'buyer' && (
            <button
              ref={buyerMenuToggleRef}
              className={`buyer-menu-toggle${isBuyerMenuOpen ? ' is-open' : ''}`}
              type="button"
              aria-label={isBuyerMenuOpen ? 'Close dashboard menu' : 'Open dashboard menu'}
              aria-expanded={isBuyerMenuOpen}
              aria-controls="buyer-dashboard-navigation"
              onClick={() => setIsBuyerMenuOpen((isOpen) => !isOpen)}
            >
              <span />
              <span />
              <span />
            </button>
          )}
          {role === 'seller' && (
            <button
              ref={sellerMenuToggleRef}
              className={`seller-menu-toggle${isSellerMenuOpen ? ' is-open' : ''}`}
              type="button"
              aria-label={isSellerMenuOpen ? 'Close seller menu' : 'Open seller menu'}
              aria-expanded={isSellerMenuOpen}
              aria-controls="seller-dashboard-navigation"
              onClick={() => setIsSellerMenuOpen((isOpen) => !isOpen)}
            >
              <span />
              <span />
              <span />
            </button>
          )}
          <span className="role-status"><i /> Account active</span>
        </header>

        <div className="role-content">
          {showSellerApprovalNotice && (
            <section className="seller-approval-notice" role="status">
              <span className="seller-approval-notice-icon" aria-hidden="true">✓</span>
              <div>
                <strong>Your seller account is approved</strong>
                <p>Your application has been approved. You can now manage your shop from this seller dashboard.</p>
              </div>
              <button type="button" onClick={dismissSellerApprovalNotice} aria-label="Dismiss approval notice">×</button>
            </section>
          )}
          <div className="role-page-heading">
            <div>
              <span className="role-kicker">
                {page === 'marketplace' ? 'buyer marketplace' : role === 'seller' && page !== 'overview' ? 'seller shop' : `${role} dashboard`}
              </span>
              <h1>
                {page === 'marketplace'
                  ? 'Explore the marketplace'
                  : page === 'products'
                    ? 'My products'
                    : page === 'add-product'
                      ? 'Add a product'
                      : content.heading}
              </h1>
              <p>
                {page === 'marketplace'
                  ? 'Discover products from local businesses and find something you love.'
                  : page === 'products'
                    ? 'Manage the products listed in your shop.'
                    : page === 'add-product'
                      ? 'Publish a product to your SokoLink shop.'
                      : content.description}
              </p>
            </div>
            {role === 'buyer' && page !== 'marketplace' && (
              <div className="role-page-actions">
                <Link className="role-action" to="/become-a-seller">Grow with SokoLink <span>→</span></Link>
              </div>
            )}
          </div>

          {page === 'marketplace' ? (
            <>
              <MarketplaceAssistant />
              <BuyerMarketplace
                onAddToCart={addToCart}
                onBuy={(product) => beginCheckout([product])}
                cartProductIds={cartProducts.map((product) => product._id)}
              />
            </>
          ) : role === 'seller' && (page === 'products' || page === 'add-product') ? (
            <SellerProductManager view={page} />
          ) : (
            <>
              <div className="role-welcome-card">
                <div>
                  <span className="role-welcome-kicker">
                    {role === 'seller' ? `Welcome to SokoLink, ${sellerDisplayName}` : 'Welcome to SokoLink'}
                  </span>
                  <h2>Good business starts with a good connection.</h2>
                  <p>Your SokoLink account is ready. We’ll keep your marketplace activity and updates together in one place.</p>
                </div>
                <span className="role-welcome-art" aria-hidden="true">✳</span>
              </div>

              {role === 'buyer'
                ? (
                  <>
                    <MarketplaceAssistant />
                    <BuyerMarketplace
                      onAddToCart={addToCart}
                      onBuy={(product) => beginCheckout([product])}
                      cartProductIds={cartProducts.map((product) => product._id)}
                    />
                    <BuyerPurchaseActivity onUnauthorized={signOut} />
                  </>
                )
                : <SellerSalesOverview onUnauthorized={signOut} />}

            </>
          )}

          <footer className="role-footer">© {new Date().getFullYear()} SokoLink · Better business, together.</footer>
        </div>
      </section>
      {isBuyerDialogOpen && (
        <div
          className="buyer-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeBuyerDialog()
          }}
        >
          <section
            className={`buyer-dialog${checkoutProducts ? ' buyer-dialog-checkout' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="buyer-dialog-title"
          >
            <div className="buyer-dialog-heading">
              <div>
                <span className="role-kicker">
                  {orderSuccessful ? 'Purchase confirmed' : checkoutProducts ? 'Secure checkout' : 'Your selections'}
                </span>
                <h2 id="buyer-dialog-title">
                  {orderSuccessful ? 'Order successful' : checkoutProducts ? 'Complete your order' : 'Shopping cart'}
                </h2>
              </div>
              <button
                ref={dialogCloseRef}
                className="buyer-dialog-close"
                type="button"
                onClick={closeBuyerDialog}
                aria-label={checkoutProducts ? 'Close checkout' : 'Close cart'}
              >
                ×
              </button>
            </div>
            {checkoutProducts === null
              ? (
                cartProducts.length
                  ? (
                    <>
                      <ul className="buyer-cart-items">
                        {cartProducts.map((product) => (
                          <li key={product._id}>
                            <div className="buyer-cart-product">
                              <span>{product.name}</span>
                              <small>KES {Number(product.price).toLocaleString()} each</small>
                            </div>
                            <div className="buyer-cart-quantity" aria-label={`Quantity for ${product.name}`}>
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(product._id, (Number(product.quantity) || 1) - 1)}
                                disabled={(Number(product.quantity) || 1) <= 1}
                                aria-label={`Decrease ${product.name} quantity`}
                              >
                                -
                              </button>
                              <span aria-live="polite">{Number(product.quantity) || 1}</span>
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(product._id, (Number(product.quantity) || 1) + 1)}
                                disabled={(Number(product.quantity) || 1) >= 99}
                                aria-label={`Increase ${product.name} quantity`}
                              >
                                +
                              </button>
                            </div>
                            <strong>KES {(Number(product.price) * (Number(product.quantity) || 1)).toLocaleString()}</strong>
                            <button type="button" onClick={() => removeFromCart(product._id)} aria-label={`Remove ${product.name} from cart`}>
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                      <div className="buyer-dialog-total">
                        <span>Subtotal ({cartItemCount} {cartItemCount === 1 ? 'item' : 'items'})</span>
                        <strong>KES {cartProducts.reduce((total, product) => total + ((Number(product.price) || 0) * (Number(product.quantity) || 1)), 0).toLocaleString()}</strong>
                      </div>
                      {cartMessage && <p className="product-feedback product-feedback-error" role="alert">{cartMessage}</p>}
                      <div className="buyer-dialog-actions">
                        <button className="product-checkout-cancel" type="button" onClick={closeBuyerDialog}>Continue shopping</button>
                        <button className="product-buy-button" type="button" onClick={() => beginCheckout(cartProducts)}>Proceed to checkout</button>
                      </div>
                    </>
                  )
                  : (
                    <div className="buyer-cart-empty">
                      <strong>Your cart is empty</strong>
                      <p>Add products from the marketplace and they’ll show up here.</p>
                      <button className="product-buy-button" type="button" onClick={closeBuyerDialog}>Continue shopping</button>
                    </div>
                  )
              )
              : (
                <div className="product-checkout-layout">
                  <div className="product-checkout-order">
                    <h4>Order summary <span>{checkoutProducts.reduce((total, product) => total + (Number(product.quantity) || 1), 0)}</span></h4>
                    <ul>
                      {checkoutProducts.map((product) => (
                        <li key={product._id}>
                          <span>{product.name} × {Number(product.quantity) || 1}</span>
                          <strong>KES {(Number(product.price) * (Number(product.quantity) || 1)).toLocaleString()}</strong>
                        </li>
                      ))}
                    </ul>
                    <div className="product-checkout-total">
                      <span>Total due</span>
                      <strong>
                        KES {checkoutProducts.reduce((total, product) => total + ((Number(product.price) || 0) * (Number(product.quantity) || 1)), 0).toLocaleString()}
                      </strong>
                    </div>
                  </div>
                  {orderSuccessful
                    ? (
                      <div className="buyer-order-success" role="status">
                        <span aria-hidden="true">✓</span>
                        <div>
                          <strong>Your order is recorded</strong>
                          <p>Payment is confirmed and your order was successfully saved in SokoLink.</p>
                        </div>
                      </div>
                    )
                    : <PaymentForm
                      key={checkoutProducts.map((product) => product._id).join(':')}
                      products={checkoutProducts}
                      onPaymentComplete={handlePaymentComplete}
                    />}
                  <div className="buyer-dialog-actions buyer-dialog-checkout-actions">
                    {orderSuccessful
                      ? <button className="product-buy-button" type="button" onClick={closeBuyerDialog}>Done</button>
                      : (
                        <>
                          <button
                            className="product-checkout-cancel"
                            type="button"
                            onClick={() => { setOrderSuccessful(false); setCheckoutProducts(null); setIsCartOpen(true) }}
                          >
                            Back to cart
                          </button>
                          <button className="buyer-dialog-text-button" type="button" onClick={closeBuyerDialog}>Cancel checkout</button>
                        </>
                      )}
                  </div>
                </div>
              )}
          </section>
        </div>
      )}
    </main>
  )
}
