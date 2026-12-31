let cartService;
const maxCartQuantity = 2147483647;

class ShoppingCartService {
    cart = { items: [], total: 0 };
    cartSession = null;
    cartView = null;
    cartReady = false;
    pendingMessage = '';
    checkoutMessage = '';
    checkoutMessageShown = false;
    placedOrderId = null;
    thankYouShown = false;
    placingOrder = false;
    focusControl = '';
    queuedAdds = [];
    quote = null;
    quoteVersion = 0;
    quoteLoading = false;
    quoteFailed = false;
    discountCode = '';
    codeDraft = '';
    codeMessage = '';
    currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    syncSession()
    {
        const session = userService.getCurrentUser();
        if (this.cartSession !== session)
        {
            this.cartSession = session;
            this.cartView = null;
            this.cart = { items: [], total: 0 };
            this.cartReady = false;
            this.pendingMessage = '';
            this.clearCheckoutMessage();
            this.placedOrderId = null;
            this.queuedAdds = [];
            this.resetQuote();
            this.resetCode();
        }
        return session;
    }

    setCart(data)
    {
        this.cart = { items: Object.values(data.items), total: data.total };
        this.cartReady = true;
        this.resetQuote();
        this.updateCartDisplay();
    }

    async runCartRequest(pendingMessage, request, onSuccess, onError)
    {
        const session = this.syncSession();
        if (!userService.isLoggedIn() || this.pendingMessage) return;

        this.pendingMessage = pendingMessage;
        if (this.cartReady) this.disableCart();
        else this.renderCart();

        try
        {
            const response = await request();
            if (userService.getCurrentUser() === session) onSuccess(response);
        }
        catch (error)
        {
            if (userService.getCurrentUser() === session) await onError(error);
        }
        finally
        {
            if (userService.getCurrentUser() === session)
            {
                this.pendingMessage = '';
                const nextAdd = this.queuedAdds.shift();
                if (nextAdd) this.addToCart(nextAdd.productId, nextAdd.button);
                else this.renderCart();
            }
        }
    }

    addToCart(productId, button)
    {
        this.syncSession();
        if (!userService.isLoggedIn())
        {
            // After signing in, open the product they wanted.
            showLoginForm(() => showProduct(productId));
            return;
        }

        this.setAddButton(button, 'Adding…');
        button.disabled = true;

        if (this.pendingMessage)
        {
            this.queuedAdds.push({ productId, button });
            return;
        }

        return this.runCartRequest(
            'Adding to bag…',
            () => axios.post(`${config.baseUrl}/cart/products/${productId}`, undefined, { headers: userService.getHeader() }),
            response => {
                this.clearCheckoutMessage();
                this.placedOrderId = null;
                this.setCart(response.data);
                this.showAdded(button);
                this.bounceCount();
            },
            () => {
                this.resetAddButton(button);
                templateBuilder.append('error', { error: 'Add to bag failed.' }, 'errors');
            }
        );
    }

    // Cards have an icon button with a label that opens beside it. The product page has a text button.
    setAddButton(button, text)
    {
        clearTimeout(button.addedTimer);
        const label = button.querySelector('.button-label');
        (label ?? button).textContent = text;
        button.classList.toggle('open', Boolean(label && text));
        button.disabled = false;
        button.classList.remove('added');
    }

    resetAddButton(button)
    {
        this.setAddButton(button, button.querySelector('.button-label') ? '' : 'Add to bag');
    }

    showAdded(button)
    {
        this.setAddButton(button, button.querySelector('.button-label') ? 'Added to bag' : 'Added to bag ✓');
        button.classList.add('added');
        window.sparkleBurst?.(button);
        button.addedTimer = setTimeout(() => this.resetAddButton(button), 2000);
    }

    updateQuantity(productId, quantity)
    {
        this.syncSession();
        if (!this.cartReady || !Number.isInteger(quantity) || quantity < 1 || quantity > maxCartQuantity) return;

        const url = `${config.baseUrl}/cart/products/${productId}`;
        return this.runCartRequest(
            'Updating quantity…',
            () => axios.put(url, { quantity }, { headers: userService.getHeader() }),
            response => {
                this.clearCheckoutMessage();
                const before = this.countItems();
                this.setCart(response.data);
                if (this.countItems() > before) this.bounceCount();
                showToast('Updated successfully');
            },
            () => templateBuilder.append('error', { error: 'Quantity update failed. Try again.' }, 'errors')
        );
    }

    removeProduct(productId)
    {
        const url = `${config.baseUrl}/cart/products/${productId}`;
        return this.runCartRequest(
            'Removing item…',
            () => axios.delete(url, { headers: userService.getHeader() }),
            response => {
                this.clearCheckoutMessage();
                this.setCart(response.data);
                showToast('Removed successfully');
            },
            () => templateBuilder.append('error', { error: 'Remove failed. Try again.' }, 'errors')
        );
    }

    getCart()
    {
        return axios.get(`${config.baseUrl}/cart`, { headers: userService.getHeader() });
    }

    loadCart()
    {
        this.syncSession();
        if (!userService.isLoggedIn() || this.pendingMessage) return;

        this.cartReady = false;
        return this.runCartRequest(
            'Loading your bag…',
            () => this.getCart(),
            response => this.setCart(response.data),
            () => {
                this.cartReady = false;
                templateBuilder.append('error', { error: 'Could not load your bag.' }, 'errors');
            }
        );
    }

    loadCartPage()
    {
        this.syncSession();
        if (!userService.isLoggedIn()) return;

        // The thank you note is for the order just placed, not for every later visit.
        if (this.thankYouShown)
        {
            this.placedOrderId = null;
            this.thankYouShown = false;
        }

        // A checkout message is only for the visit it appeared on.
        if (this.checkoutMessageShown) this.clearCheckoutMessage();

        const main = document.getElementById('main');
        this.cartView = this.createElement('div', 'cart-page');
        main.replaceChildren(this.cartView);
        if (this.pendingMessage) this.renderCart();
        else return this.loadCart();
    }

    renderCart()
    {
        if (!this.cartView?.isConnected || !userService.isLoggedIn() ||
            this.cartSession !== userService.getCurrentUser()) return;

        const heading = this.createElement('div', 'cart-heading');
        heading.append(this.createElement('h1', 'page-title', 'Your bag'));
        this.cartView.replaceChildren(heading);

        if (!this.cartReady)
        {
            if (this.pendingMessage) this.showCartMessage(this.pendingMessage);
            else this.showCartMessage('Could not load your bag.', 'Retry', () => this.loadCart());
            return;
        }

        if (!this.cart.items.length)
        {
            if (this.placedOrderId) this.showThankYou();
            else this.showCartMessage('Your bag is empty.', 'Shop vinyl', () => loadShop('vinyl'));
            return;
        }

        if (this.checkoutMessage)
        {
            this.showCartMessage();
            this.checkoutMessageShown = true;
        }

        const itemList = this.createElement('section', 'cart-items');
        for (const item of this.cart.items) itemList.append(this.buildItem(item));
        heading.append(this.createButton('link-button', 'Empty bag', () => this.clearCart()));

        const layout = this.createElement('div', 'cart-layout');
        layout.append(itemList, this.buildSummary());
        this.cartView.append(layout);

        if (this.pendingMessage) this.disableCart();
        else this.restoreFocus();

        if (!this.quote && !this.quoteLoading && !this.quoteFailed) this.refreshQuote();
    }

    // A changed bag needs a new price, so any answer still on its way is out of date.
    resetQuote()
    {
        this.quote = null;
        this.quoteVersion++;
        this.quoteLoading = false;
        this.quoteFailed = false;
    }

    clearCheckoutMessage()
    {
        this.checkoutMessage = '';
        this.checkoutMessageShown = false;
    }

    resetCode()
    {
        this.discountCode = '';
        this.codeDraft = '';
        this.codeMessage = '';
    }

    // Asks the API what the bag costs with shipping, and with a discount code if there is one.
    async refreshQuote(code = this.discountCode)
    {
        const version = ++this.quoteVersion;
        this.quoteLoading = true;
        this.quoteFailed = false;

        try
        {
            const { data } = await axios.get(`${config.baseUrl}/orders/quote`, {
                headers: userService.getHeader(),
                params: code ? { code } : {}
            });
            if (version !== this.quoteVersion) return;

            this.quote = data;
            this.discountCode = data.discountCode ?? '';
            this.codeMessage = code && !data.discountCode ? "That code didn't work." : '';
        }
        catch (error)
        {
            if (version !== this.quoteVersion) return;

            console.log(error);
            this.quoteFailed = true;
        }

        this.quoteLoading = false;
        this.showSummary();
    }

    // Redraws only the order summary, so the rest of the bag stays put.
    showSummary()
    {
        const summary = this.cartView?.querySelector('.order-summary');
        if (!summary) return;

        const focused = summary.contains(document.activeElement);
        summary.replaceWith(this.buildSummary());
        if (this.pendingMessage) this.disableCart();
        else if (focused) this.cartView.querySelector('.code-input, .remove-code')?.focus();
    }

    disableCart()
    {
        if (!this.cartView?.isConnected) return;

        for (const button of this.cartView.querySelectorAll('button')) button.disabled = true;
        const checkout = this.cartView.querySelector('.checkout-button');
        if (checkout && this.placingOrder) checkout.textContent = 'Placing your order…';
    }

    // Redrawing the cart replaces its buttons, so return keyboard focus to the one just used.
    restoreFocus()
    {
        if (!this.focusControl) return;

        const button = this.cartView.querySelector(`[data-control="${this.focusControl}"]`);
        // At the lowest quantity the minus button is disabled, so move to plus.
        if (button?.disabled) button.parentElement.querySelector('button:not(:disabled)')?.focus();
        else button?.focus();
        this.focusControl = '';
    }

    showCartMessage(message, buttonText, onClick)
    {
        const notice = this.createElement('div', 'cart-message');
        for (const text of [this.checkoutMessage, message].filter(Boolean))
        {
            notice.append(this.createElement('p', '', text));
        }
        if (buttonText) notice.append(this.createButton('btn pill-button', buttonText, onClick));
        this.cartView.append(notice);
    }

    showThankYou()
    {
        const note = this.createElement('div', 'cart-message thank-you');

        // People who turn motion off get a still picture of the puppy.
        const picture = this.createElement('picture', '');
        const still = this.createElement('source', '');
        still.media = '(prefers-reduced-motion: reduce)';
        still.srcset = './images/thank-you-puppy-still.png';
        const puppy = this.createElement('img', '');
        puppy.src = './images/thank-you-puppy.gif';
        puppy.alt = 'A happy French bulldog puppy on a swing';
        puppy.width = 200;
        puppy.height = 268;
        picture.append(still, puppy);

        note.append(
            picture,
            this.createElement('h2', '', 'Thank you!'),
            this.buildThankYouLine(),
            this.createButton('btn pill-button', 'Keep browsing', () => loadShop())
        );
        this.cartView.append(note);
        this.thankYouShown = true;
    }

    buildThankYouLine()
    {
        const line = this.createElement('p', '', `Order #${this.placedOrderId} is in. We're packing it up with a little `);

        // The Saturn stays on the same line as the last word.
        const ending = this.createElement('span', 'last-word', 'stardust.');
        const saturn = this.createElement('img', 'spinning-saturn');
        saturn.src = './images/logo.svg';
        saturn.alt = '';
        ending.append(saturn);
        line.append(ending);
        return line;
    }

    createElement(tag, className, text = '')
    {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }

    createButton(className, text, onClick)
    {
        const button = this.createElement('button', className, text);
        button.type = 'button';
        button.addEventListener('click', onClick);
        return button;
    }

    buildSummary()
    {
        const summary = this.createElement('aside', 'order-summary');
        summary.append(
            this.createElement('h2', '', 'Order summary'),
            this.buildSummaryRow('Subtotal', this.createElement('strong', '', this.currency.format(this.cart.total)))
        );

        const { quote } = this;
        if (quote?.discountCode)
        {
            const percent = Math.round(quote.discountRate * 100);
            const row = this.buildSummaryRow(
                `${quote.discountName} (${percent}%)`,
                this.createElement('strong', '', `−${this.currency.format(quote.discountAmount)}`)
            );
            row.classList.add('summary-discount');
            row.firstChild.append(this.createButton('link-button summary-link remove-code', 'Remove', () => {
                this.resetCode();
                this.resetQuote();
                this.showSummary();
                this.refreshQuote();
            }));
            summary.append(row);
        }

        summary.append(...this.buildShipping());
        if (quote && quote.shippingAmount !== null)
        {
            const total = this.buildSummaryRow('Total', this.createElement('strong', '', this.currency.format(quote.total)));
            total.classList.add('summary-total');
            summary.append(total);
        }

        if (!this.discountCode) summary.append(this.buildDiscountCode());
        summary.append(this.createButton('btn pill-button checkout-button', 'Checkout', () => this.checkout()));
        return summary;
    }

    buildShipping()
    {
        const { quote } = this;
        if (!quote)
        {
            const waiting = this.quoteFailed ? 'Calculated at checkout' : 'Working it out…';
            return [this.buildSummaryRow('Shipping', this.createElement('span', '', waiting))];
        }

        const hasAddress = quote.shippingAmount !== null;
        const value = hasAddress
            ? this.createElement('strong', '', this.currency.format(quote.shippingAmount))
            : this.createElement('span', '', 'Needs your state');
        const row = this.buildSummaryRow('Shipping', value);
        row.firstChild.append(this.createButton('link-button summary-link',
            hasAddress ? 'Change address' : 'Add your address', editProfile));
        return [row];
    }

    buildDiscountCode()
    {
        const box = this.createElement('div', 'discount');
        const form = this.createElement('form', 'code-form');
        const input = this.createElement('input', 'code-input');
        input.type = 'text';
        input.placeholder = 'Discount code';
        input.setAttribute('aria-label', 'Discount code');
        input.autocomplete = 'off';
        input.maxLength = 40;
        input.value = this.codeDraft;
        input.addEventListener('input', () => this.codeDraft = input.value);
        const apply = this.createElement('button', 'code-apply', 'Apply');
        apply.type = 'submit';
        form.append(input, apply);
        form.addEventListener('submit', event => {
            event.preventDefault();
            const code = this.codeDraft.trim();
            if (code) this.refreshQuote(code);
        });

        const message = this.createElement('p', 'code-message', this.codeMessage);
        message.setAttribute('role', 'status');
        box.append(form, message);
        return box;
    }

    buildSummaryRow(label, value)
    {
        const row = this.createElement('p', 'summary-row');
        row.append(this.createElement('span', '', label), value);
        return row;
    }

    async checkout()
    {
        const session = this.syncSession();
        if (!this.cartReady || !this.cart.items.length || this.pendingMessage) return;

        this.clearCheckoutMessage();
        this.placingOrder = true;
        await this.runCartRequest(
            'Placing your order…',
            () => axios.post(`${config.baseUrl}/orders`, undefined, {
                headers: userService.getHeader(),
                params: this.discountCode ? { code: this.discountCode } : {},
                timeout: 15000
            }),
            response => {
                if (response.status !== 201 || !Number.isInteger(response.data?.orderId) ||
                    response.data.orderId <= 0) throw new Error('Missing order confirmation.');

                this.setCart({ items: {}, total: 0 });
                this.resetCode();
                this.placedOrderId = response.data.orderId;
            },
            async error => {
                const status = error.response?.status;
                if (status === 400)
                {
                    this.checkoutMessage = 'Add your full shipping address to check out.';
                }
                else if (status === 401 || status === 403)
                {
                    this.checkoutMessage = 'Sign in again to place your order.';
                }
                else
                {
                    this.checkoutMessage = 'Order confirmation is unavailable. Check whether the order was placed before trying again.';
                    this.cartReady = false;
                    try
                    {
                        const response = await this.getCart();
                        if (userService.getCurrentUser() === session) this.setCart(response.data);
                    }
                    catch
                    {
                        if (userService.getCurrentUser() === session)
                        {
                            templateBuilder.append('error', { error: 'Could not load your bag.' }, 'errors');
                        }
                    }
                }
            }
        );
        this.placingOrder = false;
    }

    clearCart()
    {
        return this.runCartRequest(
            'Emptying your bag…',
            () => axios.delete(`${config.baseUrl}/cart`, { headers: userService.getHeader() }),
            response => {
                this.clearCheckoutMessage();
                this.setCart(response.data);
                showToast('Bag emptied successfully');
            },
            () => templateBuilder.append('error', { error: 'Could not empty your bag.' }, 'errors')
        );
    }

    updateCartDisplay()
    {
        const badge = document.getElementById('cart-items');
        if (!badge) return;

        badge.textContent = this.countItems() || '';
    }

    countItems()
    {
        return this.cart.items.reduce((total, item) => total + item.quantity, 0);
    }

    // A little hop on the number beside the bag, to show something went in.
    bounceCount()
    {
        const badge = document.getElementById('cart-items');
        if (!badge) return;

        badge.classList.remove('bounce');
        void badge.offsetWidth; // lets the animation start again
        badge.classList.add('bounce');
    }

    buildItem(item)
    {
        const { product } = item;
        const { artist, title } = productService.splitName(product.name);
        const row = this.createElement('article', 'cart-item');

        const cover = this.buildProductLink(product, 'cart-cover');
        const image = this.createElement('img', '');
        image.alt = product.name;
        cover.append(image);
        cover.tabIndex = -1;

        const heading = this.createElement('h2', '');
        heading.append(this.buildProductLink(product, '', title));

        const details = this.createElement('div', 'cart-details');
        if (artist) details.append(this.createElement('p', 'artist', artist));
        details.append(heading, this.buildQuantity(item));

        row.append(
            cover,
            details,
            this.createElement('strong', 'line-total', this.currency.format(item.lineTotal)),
            this.createButton('link-button', 'Remove', () => this.removeProduct(product.productId))
        );
        productService.loadCover(image, product.imageUrl);
        return row;
    }

    buildProductLink(product, className, text)
    {
        const link = this.createElement('a', className, text);
        link.href = '#';
        link.addEventListener('click', event => {
            event.preventDefault();
            showProduct(product.productId);
        });
        return link;
    }

    buildQuantity(item)
    {
        const quantity = this.createElement('div', 'quantity', 'Quantity:');
        const decrease = this.buildQuantityButton(item, '−', -1);
        const increase = this.buildQuantityButton(item, '+', 1);
        decrease.disabled = item.quantity <= 1;
        increase.disabled = item.quantity >= maxCartQuantity;
        quantity.append(decrease, this.createElement('span', '', item.quantity), increase);
        return quantity;
    }

    buildQuantityButton(item, symbol, change)
    {
        const { productId } = item.product;
        const button = this.createButton('quantity-button', symbol, () => {
            this.focusControl = button.dataset.control;
            this.updateQuantity(productId, item.quantity + change);
        });
        button.dataset.control = `${productId}${symbol}`;
        return button;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    cartService = new ShoppingCartService();
    if (userService.isLoggedIn()) cartService.loadCart();
});
