/* ============================================================
   PETSHOP — Shared JavaScript (app.js)
   Handles: nav scroll, mobile menu, cart, toast, auth state
   ============================================================ */

/* ── Utility: $ shorthand ── */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

/* ════════════════════════════════════════════
   NAV — Scroll effect + mobile menu
════════════════════════════════════════════ */
(function initNav() {
  const nav = $('.nav');
  const hamburger = $('.hamburger');
  const mobileMenu = $('.mobile-menu');

  if (!nav) return;

  // Scroll class
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 20);
  });

  // Mobile menu toggle
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      mobileMenu.classList.toggle('open');
      // Animate hamburger bars
      const bars = $$('span', hamburger);
      const isOpen = mobileMenu.classList.contains('open');
      if (isOpen) {
        bars[0].style.cssText = 'transform:rotate(45deg) translate(5px,5px)';
        bars[1].style.cssText = 'opacity:0';
        bars[2].style.cssText = 'transform:rotate(-45deg) translate(5px,-5px)';
      } else {
        bars.forEach(b => b.style.cssText = '');
      }
    });
    // Close on link click
    $$('a', mobileMenu).forEach(a => a.addEventListener('click', () => {
      mobileMenu.classList.remove('open');
      $$('span', hamburger).forEach(b => b.style.cssText = '');
    }));
  }

  // Active link highlight
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  $$('.nav-links a, .mobile-menu a').forEach(a => {
    if (a.getAttribute('href') === currentPage) a.classList.add('active');
  });
})();

/* ════════════════════════════════════════════
   TOAST NOTIFICATION
════════════════════════════════════════════ */
let toastTimer = null;
function showToast(message, icon = '🐾') {
  let toast = $('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
  clearTimeout(toastTimer);
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}
window.showToast = showToast; // expose globally

/* ════════════════════════════════════════════
   CART — LocalStorage-based cart
════════════════════════════════════════════ */
const Cart = {
  key: 'petshop_cart',

  get() {
    try { return JSON.parse(localStorage.getItem(this.key)) || []; }
    catch { return []; }
  },

  save(items) {
    localStorage.setItem(this.key, JSON.stringify(items));
    this.updateUI();
  },

  add(item, startX, startY, qtyToAdd = 1) {
    if (!Auth.isLoggedIn()) {
      showToast('Please login or signup to add items.', '🔒');
      setTimeout(() => window.location.href = 'auth.html', 1500);
      return;
    }
    const items = this.get();
    const idx = items.findIndex(i => i.id === item.id);
    if (idx > -1) {
      items[idx].qty = (items[idx].qty || 1) + parseInt(qtyToAdd, 10);
    } else {
      items.push({ ...item, qty: parseInt(qtyToAdd, 10) });
    }
    this.save(items);
    showToast(`${qtyToAdd}x ${item.name} added to cart! 🛍️`, '✅');
    
    if (startX !== undefined && startY !== undefined) {
      this.flyAnimation(startX, startY, item.img || '🛍️');
    }
  },

  updateQty(id, newQty) {
    let items = this.get();
    const idx = items.findIndex(i => i.id === id);
    if (idx > -1) {
      const q = parseInt(newQty, 10);
      if (q <= 0) {
        items.splice(idx, 1);
      } else {
        items[idx].qty = q;
      }
      this.save(items);
    }
  },

  flyAnimation(startX, startY, iconHtml) {
    const cartBtn = document.querySelector('.btn-cart');
    if (!cartBtn) return;
    
    // Create flying element
    const flyEl = document.createElement('div');
    flyEl.className = 'flying-item';
    flyEl.innerHTML = iconHtml;
    flyEl.style.left = startX + 'px';
    flyEl.style.top = startY + 'px';
    document.body.appendChild(flyEl);
    
    // Get target coords (middle of the cart button)
    const rect = cartBtn.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    const targetY = rect.top + rect.height / 2;
    
    // Force reflow
    flyEl.offsetHeight; 
    
    // Animate
    flyEl.style.left = targetX + 'px';
    flyEl.style.top = targetY + 'px';
    flyEl.style.transform = 'scale(0.2)';
    flyEl.style.opacity = '0.3';
    
    // Cleanup
    setTimeout(() => {
      flyEl.remove();
      // add a small bump to the cart button
      cartBtn.style.transform = 'scale(1.1)';
      setTimeout(() => cartBtn.style.transform = '', 150);
    }, 600);
  },

  remove(id) {
    const items = this.get().filter(i => i.id !== id);
    this.save(items);
  },

  clear() {
    this.save([]);
  },

  total() {
    return this.get().reduce((s, i) => s + i.price * (i.qty || 1), 0);
  },

  count() {
    return this.get().reduce((s, i) => s + (i.qty || 1), 0);
  },

  updateUI() {
    const badge = $('.cart-count');
    if (badge) {
      const c = this.count();
      badge.textContent = c;
      badge.style.display = c > 0 ? 'flex' : 'none';
    }
  }
};

// Initialize cart UI on load
document.addEventListener('DOMContentLoaded', () => Cart.updateUI());
window.Cart = Cart; // expose globally

/* ════════════════════════════════════════════
   AUTH — Simple session-based auth
════════════════════════════════════════════ */
const Auth = {
  key: 'petshop_user',

  getUser() {
    try { return JSON.parse(localStorage.getItem(this.key)); }
    catch { return null; }
  },

  login(userData) {
    localStorage.setItem(this.key, JSON.stringify(userData));
    this.updateUI();
  },

  logout() {
    localStorage.removeItem(this.key);
    Cart.clear();
    this.updateUI();
    showToast('Logged out successfully', '👋');
    setTimeout(() => window.location.href = 'index.html', 800);
  },

  register(userData) {
    // In a real app, call an API. Here we just log in.
    this.login(userData);
  },

  isLoggedIn() {
    return !!this.getUser();
  },

  updateUI() {
    const user = this.getUser();
    const authBtn = $('.btn-nav-auth');
    if (!authBtn) return;
    if (user) {
      authBtn.textContent = `Hi, ${user.name.split(' ')[0]} 👤`;
      authBtn.onclick = () => {
        if (confirm('Log out?')) Auth.logout();
      };
      authBtn.style.display = '';
    } else {
      authBtn.textContent = 'Login / Register';
      authBtn.onclick = () => window.location.href = 'auth.html';
      authBtn.style.display = '';
    }
  }
};

document.addEventListener('DOMContentLoaded', () => Auth.updateUI());
window.Auth = Auth; // expose globally

/* ════════════════════════════════════════════
   ADD-TO-CART BUTTONS (auto-bind)
════════════════════════════════════════════ */
window.openQuickView = function(data, startX, startY) {
  if (!Auth.isLoggedIn()) {
    showToast('Please login or signup to add items.', '🔒');
    setTimeout(() => window.location.href = 'auth.html', 1500);
    return;
  }
  
  const overlay = document.createElement('div');
  overlay.style.position = 'absolute';
  overlay.style.top = window.scrollY + 'px';
  overlay.style.left = '0';
  overlay.style.width = '100%';
  overlay.style.height = window.innerHeight + 'px';
  overlay.style.backgroundColor = 'rgba(0,0,0,0.6)';
  overlay.style.backdropFilter = 'blur(4px)';
  overlay.style.zIndex = '1000000';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.opacity = '0';
  overlay.style.overflow = 'hidden';
  overlay.style.transition = 'opacity 0.3s ease';
  
  // Anti-scroll loop lock for absolute modal
  document.body.style.overflow = 'hidden';
  
  overlay.innerHTML = `
    <div style="background: white; padding: 30px; border-radius: 20px; max-width: 350px; width: 90%; text-align: center; box-shadow: var(--shadow-card); transform: scale(0.95); transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
      <div style="font-size: 3rem; margin-bottom: 10px;">${data.img || '🛍️'}</div>
      <h3 style="font-family: var(--font-display); color: var(--brown-dark); margin-bottom: 5px;">${data.name}</h3>
      <p style="color: var(--caramel); font-weight: bold; margin-bottom: 20px;">₹${parseFloat(data.price).toLocaleString('en-IN')}</p>
      
      <div id="qv-controls">
        <label style="display:block; font-size: 0.9rem; color: var(--muted); margin-bottom: 10px;">Select Quantity</label>
        <div style="display: flex; align-items: center; justify-content: center; gap: 15px; margin-bottom: 25px;">
          <button onclick="let q=this.nextElementSibling; if(q.value>1) q.value--" style="width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--caramel); background: white; color: var(--caramel); font-size: 1.2rem; cursor: pointer; display:flex; align-items:center; justify-content:center;">-</button>
          <input type="number" id="qtyInputOverlay" value="1" min="1" max="99" style="width: 60px; height: 40px; text-align: center; border: 1px solid rgba(200,132,58,0.2); border-radius: 8px; font-weight: bold; padding: 0;" readonly/>
          <button onclick="let q=this.previousElementSibling; if(q.value<99) q.value++" style="width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--caramel); background: white; color: var(--caramel); font-size: 1.2rem; cursor: pointer; display:flex; align-items:center; justify-content:center;">+</button>
        </div>
        
        <div style="display:flex; gap: 10px;">
          <button onclick="document.body.style.overflow=''; this.closest('div[style*=\\'position: absolute\\']').remove()" class="btn-secondary" style="flex:1; justify-content:center; padding: 12px;">Cancel</button>
          <button id="confirmAddBtn" class="btn-primary" style="flex:1; justify-content:center; padding: 12px;">Add</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(overlay);
  
  const confirmBtn = overlay.querySelector('#confirmAddBtn');
  
  confirmBtn.onclick = () => {
    const qty = parseInt(overlay.querySelector('#qtyInputOverlay').value, 10);
    
    // Add to cart silently
    Cart.add({
      id: data.id,
      name: data.name,
      price: parseFloat(data.price),
      img: data.img || '🛍️'
    }, startX, startY, qty);
    
    // Swap content to success message
    const controls = overlay.querySelector('#qv-controls');
    controls.style.opacity = '0';
    setTimeout(() => {
        controls.innerHTML = `
          <div style="margin-top: 15px; animation: scaleIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
            <div style="font-size: 3.5rem; margin-bottom: 15px;">✅</div>
            <h3 style="color: #28a745; margin-bottom: 5px; font-family: var(--font-display);">Added to Cart!</h3>
            <p style="color: var(--muted); font-size: 0.95rem; font-weight: 500;">${qty} item(s) added successfully.</p>
          </div>
        `;
        controls.style.opacity = '1';
    }, 150);
    
    setTimeout(() => {
      overlay.style.opacity = '0';
      overlay.children[0].style.transform = 'scale(0.9)';
      setTimeout(() => {
        document.body.style.overflow = '';
        overlay.remove();
      }, 300);
    }, 1600);
  };
  
  setTimeout(() => {
    overlay.style.opacity = '1';
    overlay.children[0].style.transform = 'scale(1)';
  }, 10);
};

document.addEventListener('DOMContentLoaded', () => {
  $$('[data-add-cart]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      window.openQuickView(btn.dataset, e.clientX, e.clientY);
    });
  });
});

/* ════════════════════════════════════════════
   NEWSLETTER FORM
════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  $$('.footer-newsletter').forEach(form => {
    const btn = $('button', form);
    const inp = $('input', form);
    if (!btn || !inp) return;
    btn.addEventListener('click', () => {
      if (!inp.value.includes('@')) {
        showToast('Please enter a valid email', '⚠️');
        return;
      }
      showToast('You\'re subscribed! 🎉', '📧');
      inp.value = '';
    });
  });
});

/* ════════════════════════════════════════════
   SCROLL REVEAL (lightweight IntersectionObserver)
════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  const els = $$('[data-reveal]');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  els.forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(28px)';
    el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    el.style.transitionDelay = el.dataset.reveal || '0s';
    io.observe(el);
  });
});

/* ════════════════════════════════════════════
   CUTE NAVBAR CONSTANT ICONS (JS ANIMATION)
════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  $$('.nav-links a').forEach((link, index) => {
    // Alternate between heart and paw based on the link index
    const iconChar = (index % 2 === 0) ? '❤️' : '🐾';
    
    const p = document.createElement('span');
    p.className = 'orbit-icon';
    p.innerText = iconChar;
    
    // Add varying speeds off-sync so they look organic
    p.style.animationDuration = `${3 + (index * 0.2)}s`;
    
    link.appendChild(p);
  });
});

/* ════════════════════════════════════════════
   CART MODAL / SIDEBAR
════════════════════════════════════════════ */
window.openCart = function() {
  let modal = document.getElementById('cartModal');
  if (!modal) {
    const html = `
      <style>#cartItems::-webkit-scrollbar { display: none; }</style>
      <div id="cartModal" class="modal-overlay" onclick="if(event.target===this) closeCart()" style="position:fixed; inset:0; background:rgba(0,0,0,0.6); backdrop-filter:blur(4px); z-index:1000000; display:flex; align-items:flex-start; padding-top: 8vh; justify-content:center; opacity:0; transition:opacity 0.3s; pointer-events:none;">
        <div class="modal" style="background:white; padding:30px; border-radius:20px; max-width:500px; width:90%; max-height:85vh; display:flex; flex-direction:column; transform:scale(0.95); transition:transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); position:relative; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="font-family: var(--font-display); margin: 0; color: var(--brown-dark);">Your Cart 🛒</h2>
            <button class="modal-close" style="background:none; border:none; font-size:1.5rem; cursor:pointer; color:var(--muted);" onclick="closeCart()">✕</button>
          </div>
          <div id="cartItems" style="flex: 1; overflow-y: auto; scrollbar-width: none; -ms-overflow-style: none; display: flex; flex-direction: column; gap: 15px; margin-bottom: 20px; padding-right: 5px;"></div>
          <div id="cartFooter" style="border-top: 1px solid rgba(200,132,58,0.2); padding-top: 15px; font-weight: bold; display: flex; justify-content: space-between; font-size: 1.15em; color: var(--brown-dark);">
            <span>Total:</span>
            <span id="cartTotal">₹0</span>
          </div>
          <button id="cartCheckoutBtn" onclick="checkoutCart()" class="btn-primary" style="width: 100%; margin-top: 15px; justify-content: center; padding:14px; font-size:1.05rem;">Proceed to Checkout</button>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
    modal = document.getElementById('cartModal');
  }
  
  // Render items
  const items = Cart.get();
  const container = document.getElementById('cartItems');
  const cartFooter = document.getElementById('cartFooter');
  const cartCheckoutBtn = document.getElementById('cartCheckoutBtn');

  if (!Auth.isLoggedIn()) {
    container.innerHTML = `
      <div style="text-align:center; padding: 30px 10px;">
        <div style="font-size: 3rem; margin-bottom: 10px;">🔒</div>
        <p style="color: var(--charcoal); font-weight: 600; margin-bottom: 20px;">Please login to view your cart</p>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <button onclick="window.location.href='auth.html'" class="btn-primary" style="width:100%; justify-content:center;">Login</button>
          <button onclick="closeCart()" class="btn-secondary" style="width:100%; justify-content:center;">Continue Shopping</button>
        </div>
      </div>
    `;
    cartFooter.style.display = 'none';
    cartCheckoutBtn.style.display = 'none';
  } else if (items.length === 0) {
    container.innerHTML = '<p style="text-align:center; color: var(--muted); margin-top: 30px;">Your cart is empty.</p>';
    cartFooter.style.display = 'flex';
    cartCheckoutBtn.style.display = 'flex';
  } else {
    cartFooter.style.display = 'flex';
    cartCheckoutBtn.style.display = 'flex';
    container.innerHTML = items.map(item => `
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(200,132,58,0.1); padding-bottom: 15px;">
        <div style="display: flex; align-items: center; gap: 12px; flex: 1;">
          <div style="width: 44px; height: 44px; border-radius: 10px; background: var(--blush); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; flex-shrink: 0;">${item.img || '🛍️'}</div>
          <div>
            <div style="font-weight: 600; font-size: 0.95rem; color: var(--brown-dark);">${item.name}</div>
            <div style="font-size: 0.85rem; color: var(--muted); margin-bottom: 6px;">₹${item.price.toLocaleString('en-IN')}</div>
            <div style="display: flex; align-items: center; gap: 8px;">
               <button onclick="Cart.updateQty('${item.id}', ${(item.qty || 1) - 1}); setTimeout(openCart, 10);" style="width: 24px; height: 24px; border-radius: 5px; border: 1px solid rgba(200,132,58,0.3); background: white; color: var(--brown); cursor: pointer; display:flex; align-items:center; justify-content:center; font-weight:bold;">-</button>
               <span style="font-size: 0.85rem; font-weight: bold; width: 20px; text-align: center;">${item.qty || 1}</span>
               <button onclick="Cart.updateQty('${item.id}', ${(item.qty || 1) + 1}); setTimeout(openCart, 10);" style="width: 24px; height: 24px; border-radius: 5px; border: 1px solid rgba(200,132,58,0.3); background: white; color: var(--brown); cursor: pointer; display:flex; align-items:center; justify-content:center; font-weight:bold;">+</button>
            </div>
          </div>
        </div>
        <button onclick="Cart.remove('${item.id}'); setTimeout(openCart, 10);" style="background: none; border: none; color: #e05c5c; font-size: 1.2rem; cursor: pointer; padding: 5px; transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">🗑️</button>
      </div>
    `).join('');
  }
  document.getElementById('cartTotal').textContent = '₹' + Cart.total().toLocaleString('en-IN');
  
  modal.style.pointerEvents = 'all';
  modal.style.opacity = '1';
  setTimeout(() => modal.querySelector('.modal').style.transform = 'scale(1)', 10);
};

window.closeCart = function() {
  const modal = document.getElementById('cartModal');
  if(modal) {
    modal.style.pointerEvents = 'none';
    modal.querySelector('.modal').style.transform = 'scale(0.95)';
    modal.style.opacity = '0';
  }
};

window.checkoutCart = function() {
  if (Cart.get().length === 0) {
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.backgroundColor = 'rgba(0,0,0,0.6)';
    overlay.style.backdropFilter = 'blur(4px)';
    overlay.style.zIndex = '1000000';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'flex-start';
    overlay.style.paddingTop = '12vh';
    overlay.style.justifyContent = 'center';
    overlay.style.paddingLeft = '20px';
    overlay.style.paddingRight = '20px';
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 0.4s ease';
    
    const popup = document.createElement('div');
    popup.style.background = 'white';
    popup.style.padding = '40px';
    popup.style.borderRadius = '24px';
    popup.style.maxWidth = '400px';
    popup.style.textAlign = 'center';
    popup.style.boxShadow = '0 20px 40px rgba(0,0,0,0.3)';
    popup.style.transform = 'translateY(30px) scale(0.95)';
    popup.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    
    popup.innerHTML = `
      <div style="font-size: 3.5rem; margin-bottom: 20px;">🛒</div>
      <h2 style="font-family: var(--font-display, sans-serif); color: var(--brown-dark, #5a3e2b); margin-bottom: 15px;">Cart is Empty!</h2>
      <p style="color: var(--muted, #8c7b70); font-size: 1.05rem; line-height: 1.5; margin-bottom: 25px;">
        Your cart is empty. Please add at least 1 product to proceed.
      </p>
      <button onclick="this.closest('div[style*=\\'position: fixed\\']').remove(); closeCart();" class="btn-primary" style="width: 100%; justify-content: center; border-radius: 50px;">Okay</button>
    `;
    
    overlay.appendChild(popup);
    document.body.appendChild(overlay);
    
    setTimeout(() => {
      overlay.style.opacity = '1';
      popup.style.transform = 'translateY(0) scale(1)';
    }, 10);
    return;
  }

  // Ensure logged in
  if (!Auth.isLoggedIn()) {
    showToast('Please login to checkout', '🔒');
    setTimeout(() => window.location.href = 'auth.html', 1500);
    return;
  }

  // CLOSE CART BAR
  closeCart();

  // OPEN ADVANCED CHECKOUT OVERLAY
  const overlay = document.createElement('div');
  overlay.className = 'checkout-overlay';
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.backgroundColor = 'rgba(0,0,0,0.6)';
  overlay.style.backdropFilter = 'blur(4px)';
  overlay.style.zIndex = '1000000';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'flex-start';
  overlay.style.justifyContent = 'center';
  overlay.style.paddingTop = '8vh';
  overlay.style.paddingBottom = '2vh';
  overlay.style.paddingLeft = '20px';
  overlay.style.paddingRight = '20px';
  overlay.style.opacity = '0';
  overlay.style.transition = 'opacity 0.4s ease';

  overlay.innerHTML = `
    <style>.checkout-wrapper::-webkit-scrollbar { display: none; }</style>
    <div class="checkout-wrapper" style="background: white; padding: 30px; border-radius: 20px; max-width: 500px; width: 100%; max-height: 85vh; overflow-y: auto; scrollbar-width: none; -ms-overflow-style: none; box-shadow: 0 20px 40px rgba(0,0,0,0.3); transform: scale(0.95); transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <h2 style="font-family: var(--font-display, sans-serif); color: var(--brown-dark, #5a3e2b); margin:0;">Secure Checkout</h2>
        <button type="button" onclick="this.closest('.checkout-overlay').remove()" style="background:none; border:none; font-size: 1.5rem; cursor:pointer; color:var(--muted);">✕</button>
      </div>
      
      <form id="checkoutForm" onsubmit="event.preventDefault(); submitCheckout();">
        <h3 style="font-size: 1.1rem; color: var(--caramel); margin-bottom: 10px; border-bottom: 1px solid rgba(200,132,58,0.2); padding-bottom: 5px;">Shipping Details</h3>
        
        <label style="display:block; font-size: 0.85rem; font-weight: bold; color: var(--brown-dark); margin-bottom: 5px;">Full Name *</label>
        <input type="text" required style="width: 100%; padding: 10px; border: 1px solid rgba(200,132,58,0.3); border-radius: 8px; margin-bottom: 15px; outline: none;" placeholder="John Doe">
        
        <label style="display:block; font-size: 0.85rem; font-weight: bold; color: var(--brown-dark); margin-bottom: 5px;">Mobile No *</label>
        <input type="tel" required pattern="[0-9]{10}" style="width: 100%; padding: 10px; border: 1px solid rgba(200,132,58,0.3); border-radius: 8px; margin-bottom: 15px; outline: none;" placeholder="10-digit mobile number">
        
        <label style="display:block; font-size: 0.85rem; font-weight: bold; color: var(--brown-dark); margin-bottom: 5px;">Delivery Address *</label>
        <textarea required rows="2" style="width: 100%; padding: 10px; border: 1px solid rgba(200,132,58,0.3); border-radius: 8px; margin-bottom: 15px; outline: none;" placeholder="123 Street Name, City, State ZIP"></textarea>
        
        <label style="display:block; font-size: 0.85rem; font-weight: bold; color: var(--brown-dark); margin-bottom: 5px;">Promo Code (Optional)</label>
        <input type="text" style="width: 100%; padding: 10px; border: 1px solid rgba(200,132,58,0.3); border-radius: 8px; margin-bottom: 25px; outline: none;" placeholder="e.g. PAW30">
        
        <h3 style="font-size: 1.1rem; color: var(--caramel); margin-bottom: 10px; border-bottom: 1px solid rgba(200,132,58,0.2); padding-bottom: 5px;">Payment Method</h3>
        
        <label style="display:block; font-size: 0.85rem; font-weight: bold; color: var(--brown-dark); margin-bottom: 5px;">Select Mode of Payment *</label>
        <select required id="paymentMode" onchange="togglePaymentFields(this.value)" style="width: 100%; padding: 12px 15px; border: 2px solid rgba(200,132,58,0.2); border-radius: 10px; margin-bottom: 15px; outline: none; background: url('data:image/svg+xml;utf8,<svg fill=\\'%235a3e2b\\' height=\\'24\\' viewBox=\\'0 0 24 24\\' width=\\'24\\' xmlns=\\'http://www.w3.org/2000/svg\\'><path d=\\'M7 10l5 5 5-5z\\'/></svg>') no-repeat right 10px center / 24px 24px var(--cream); appearance: none; -moz-appearance: none; -webkit-appearance: none; cursor: pointer; font-family: inherit; font-size: 0.95rem; color: var(--brown-dark); font-weight: 600; transition: all 0.2s ease; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
          <option value="">-- Select Payment Method --</option>
          <option value="card" style="background: white;">💳 Credit / Debit Card</option>
          <option value="upi" style="background: white;">📱 UPI Transfer</option>
          <option value="cod" style="background: white;">💵 Cash on Delivery (COD)</option>
        </select>
        
        <!-- CARD DETAILS -->
        <div id="cardDetails" style="display:none; background: var(--cream); padding: 15px; border-radius: 8px; margin-bottom: 20px;">
          <label style="display:block; font-size: 0.85rem; color: var(--brown-dark); margin-bottom: 5px;">Card Number</label>
          <input type="text" class="card-req" placeholder="XXXX XXXX XXXX XXXX" style="width: 100%; padding: 8px; margin-bottom: 10px; border: 1px solid rgba(200,132,58,0.2); border-radius: 6px;">
          <div style="display:flex; gap: 10px;">
            <div style="flex:1;">
              <label style="display:block; font-size: 0.85rem; color: var(--brown-dark); margin-bottom: 5px;">Expiry (MM/YY)</label>
              <input type="text" class="card-req" placeholder="12/28" style="width: 100%; padding: 8px; border: 1px solid rgba(200,132,58,0.2); border-radius: 6px;">
            </div>
            <div style="flex:1;">
              <label style="display:block; font-size: 0.85rem; color: var(--brown-dark); margin-bottom: 5px;">CVV</label>
              <input type="password" class="card-req" placeholder="123" maxlength="3" style="width: 100%; padding: 8px; border: 1px solid rgba(200,132,58,0.2); border-radius: 6px;">
            </div>
          </div>
        </div>
        
        <!-- UPI DETAILS -->
        <div id="upiDetails" style="display:none; background: var(--cream); padding: 15px; border-radius: 8px; margin-bottom: 20px;">
          <label style="display:block; font-size: 0.85rem; color: var(--brown-dark); margin-bottom: 5px;">UPI ID / VPA</label>
          <input type="text" class="upi-req" placeholder="yourname@upi" style="width: 100%; padding: 8px; border: 1px solid rgba(200,132,58,0.2); border-radius: 6px;">
        </div>
        
        <!-- COD DETAILS -->
        <div id="codDetails" style="display:none; background: #d4edda; color: #155724; padding: 15px; border-radius: 8px; margin-bottom: 20px; text-align: center; border: 1px solid #c3e6cb;">
          ✅ You can simply hand cash to our delivery agent upon arrival.
        </div>
        
        <button type="submit" class="btn-primary" style="width: 100%; justify-content: center; padding: 14px; font-size: 1.05rem;">Place Order (₹<span id="finalCheckoutAmt">${Cart.total().toLocaleString('en-IN')}</span>)</button>
      </form>
    </div>
  `;
  document.body.appendChild(overlay);
  
  setTimeout(() => {
    overlay.style.opacity = '1';
    overlay.children[0].style.transform = 'scale(1)';
  }, 10);
};

window.togglePaymentFields = function(val) {
  const card = document.getElementById('cardDetails');
  const upi = document.getElementById('upiDetails');
  const cod = document.getElementById('codDetails');
  
  card.style.display = (val === 'card') ? 'block' : 'none';
  upi.style.display = (val === 'upi') ? 'block' : 'none';
  cod.style.display = (val === 'cod') ? 'block' : 'none';
  
  // Toggle basic HTML5 required fields
  document.querySelectorAll('.card-req').forEach(el => el.required = (val === 'card'));
  document.querySelectorAll('.upi-req').forEach(el => el.required = (val === 'upi'));
};

window.submitCheckout = function() {
  document.querySelector('.checkout-overlay')?.remove();
  
  // SUCCESS OVERLAY
  const successOverlay = document.createElement('div');
  successOverlay.style.position = 'fixed';
  successOverlay.style.inset = '0';
  successOverlay.style.backgroundColor = 'rgba(0,0,0,0.8)';
  successOverlay.style.zIndex = '2000000';
  successOverlay.style.display = 'flex';
  successOverlay.style.alignItems = 'flex-start';      // Changed from center
  successOverlay.style.justifyContent = 'center';
  successOverlay.style.paddingTop = '15vh';            // Dropdown from the top
  successOverlay.style.paddingLeft = '20px';
  successOverlay.style.paddingRight = '20px';
  successOverlay.style.opacity = '0';
  successOverlay.style.transition = 'opacity 0.4s ease';
  
  successOverlay.innerHTML = `
    <style>.success-wrapper::-webkit-scrollbar { display: none; }</style>
    <div class="success-wrapper" style="scrollbar-width: none; -ms-overflow-style: none; overflow-y: auto; background: white; padding: 50px 30px; border-radius: 20px; max-width: 400px; width: 100%; max-height: 85vh; text-align: center; transform: translateY(50px); transition: transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
      <div style="font-size: 4rem; margin-bottom: 20px; animation: float-hero 3s infinite ease-in-out;">🎉📦</div>
      <h2 style="font-family: var(--font-display, sans-serif); color: var(--brown-dark, #5a3e2b); margin-bottom: 15px;">Order Confirmed!</h2>
      <p style="color: var(--muted, #8c7b70); font-size: 1.05rem; line-height: 1.6; margin-bottom: 30px;">
        Your order has been successfully placed and will reach you shortly.
      </p>
      <button onclick="this.closest('div[style*=\\'position: fixed\\']').remove();" class="btn-primary" style="width: 100%; justify-content: center;">Continue Shopping 🐾</button>
    </div>
  `;
  
  document.body.appendChild(successOverlay);
  
  setTimeout(() => {
    successOverlay.style.opacity = '1';
    successOverlay.children[0].style.transform = 'translateY(0)';
    Cart.clear();
  }, 10);
};

/* ════════════════════════════════════════════
   INTERACTIVE ANIMATIONS
════════════════════════════════════════════ */

// 1. PAGE LOADING CURTAIN
window.addEventListener('load', () => {
  // Add curtain on initial load
  setTimeout(() => document.body.classList.add('loaded'), 50);
  
  // Intercept link clicks for page transitions
  document.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      const target = a.getAttribute('target');
      
      // Skip if it's an external link, a hash link, or open in new tab
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || target === '_blank') return;
      
      e.preventDefault();
      
      // Initiate exit animation
      document.body.classList.remove('loaded');
      
      // Wait for animation then navigate
      setTimeout(() => {
        window.location.href = href;
      }, 400);
    });
  });
});


// 3. PARALLAX SCROLLING (Hero Elements)
document.addEventListener('scroll', () => {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  
  const scrollY = window.scrollY;
  
  // Apply speeds to elements
  const shape1 = document.querySelector('.shape-1');
  const shape2 = document.querySelector('.shape-2');
  const blob = document.querySelector('.hero-blob');
  const heroText = document.querySelector('.hero-text');
  
  if (shape1) shape1.style.transform = `translateY(${scrollY * 0.1}px) rotate(${scrollY * 0.05}deg)`;
  if (shape2) shape2.style.transform = `translateY(${scrollY * -0.15}px)`;
  if (blob) blob.style.transform = `translateY(${scrollY * -0.08}px)`;
  if (heroText) heroText.style.transform = `translateY(${scrollY * 0.12}px)`; // slight float down
});

// ==========================================
// CHARITY DONATION HANDLER
// ==========================================
window.handleDonation = function(event) {
  event.preventDefault();
  
  const nameInput = document.getElementById('donorName');
  const name = nameInput ? nameInput.value : 'Friend';
  
  // Create Modal Overlay
  const overlay = document.createElement('div');
  overlay.className = 'donation-overlay';
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.backgroundColor = 'rgba(0,0,0,0.6)';
  overlay.style.backdropFilter = 'blur(4px)';
  overlay.style.zIndex = '1000000';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.padding = '20px';
  overlay.style.opacity = '0';
  overlay.style.transition = 'opacity 0.4s ease';
  
  const modal = document.createElement('div');
  modal.style.background = 'white';
  modal.style.padding = '50px 40px';
  modal.style.borderRadius = '24px';
  modal.style.maxWidth = '500px';
  modal.style.textAlign = 'center';
  modal.style.boxShadow = '0 20px 40px rgba(0,0,0,0.3)';
  modal.style.transform = 'translateY(30px) scale(0.95)';
  modal.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  
  modal.innerHTML = `
    <div style="font-size: 4rem; margin-bottom: 20px;">🐾💖</div>
    <h2 style="font-family: var(--font-display, sans-serif); color: #5a3e2b; font-size: 2.2rem; margin-bottom: 15px;">Thank You, ${name}!</h2>
    <p style="color: #8c7b70; font-size: 1.15rem; line-height: 1.6; margin-bottom: 30px; font-style: italic; border-left: 4px solid #e5b322; padding-left: 15px; text-align: left;">
      "You have done a good work today by donating to an animal in need. Your generosity brings hope and comfort to those who cannot speak for themselves."
    </p>
    <button onclick="this.closest('.donation-overlay').remove(); document.getElementById('donationForm').reset(); document.getElementById('pickupAddressBox')?.classList.remove('active');" style="background:#e5b322; color:white; border:none; padding:14px 32px; border-radius:50px; font-size:1.05rem; font-weight:bold; cursor:pointer;">Return to Charity</button>
  `;
  
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  
  // Trigger animation
  setTimeout(() => {
    overlay.style.opacity = '1';
    modal.style.transform = 'translateY(0) scale(1)';
  }, 10);
};

/* ════════════════════════════════════════════
   CONTACT MANAGER - stores messages and allows export
════════════════════════════════════════════ */
const ContactManager = {
  key: 'petshop_contacts',

  get() {
    try { return JSON.parse(localStorage.getItem(this.key)) || []; }
    catch { return []; }
  },

  save(messages) {
    localStorage.setItem(this.key, JSON.stringify(messages));
  },

  addMessage(name, email, subject, message) {
    const messages = this.get();
    messages.push({
      date: new Date().toLocaleString(),
      name,
      email,
      subject,
      message
    });
    this.save(messages);
  },

  downloadCSV() {
    const messages = this.get();
    if (messages.length === 0) {
      showToast('No messages to download.', '⚠️');
      return;
    }
    
    // Create CSV header
    let csvContent = "Date,Name,Email,Subject,Message\n";
    
    // Add rows
    messages.forEach(m => {
      // Escape commas and quotes for CSV
      const row = [
        `"${m.date}"`,
        `"${m.name.replace(/"/g, '""')}"`,
        `"${m.email.replace(/"/g, '""')}"`,
        `"${m.subject.replace(/"/g, '""')}"`,
        `"${m.message.replace(/"/g, '""')}"`
      ];
      csvContent += row.join(",") + "\n";
    });
    
    // Trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "Contact_Messages.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

window.handleContactSubmit = function(event) {
  event.preventDefault();
  
  const form = event.target;
  const name = form.querySelector('#name').value;
  const email = form.querySelector('#email').value;
  const subject = form.querySelector('#subject').value;
  const message = form.querySelector('#message').value;
  
  ContactManager.addMessage(name, email, subject, message);
  
  showToast('Message Sent successfully!', '✉️');
  form.reset();
};
window.ContactManager = ContactManager; // expose globally