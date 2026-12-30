let cartService;
const maxCartQuantity = 2147483647;

class ShoppingCartService {
    cart = { items: [], total: 0 };
    cartSession = null;
    cartView = null;
    cartReady = false;
    pendingMessage = '';
    checkoutMessage = '';
    placingOrder = false;
    focusControl = '';
    queuedAdds = [];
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
            this.checkoutMessage = '';
            this.queuedAdds = [];
        }
        return session;
    }

    setCart(data)
    {
        this.cart = { items: Object.values(data.items), total: data.total };
        this.cartReady = true;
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
            showLoginForm();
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
                this.checkoutMessage = '';
                this.setCart(response.data);
                this.showAdded(button);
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
                this.setCart(response.data);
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

        this.cartView.replaceChildren(this.createElement('h1', 'page-title', 'Your bag'));

        if (!this.cartReady)
        {
            if (this.pendingMessage) this.showCartMessage(this.pendingMessage);
            else this.showCartMessage('Could not load your bag.', 'Retry', () => this.loadCart());
            return;
        }

        if (!this.cart.items.length)
        {
            this.showCartMessage('Your bag is empty.', 'Shop vinyl', loadShop);
            return;
        }

        if (this.checkoutMessage) this.showCartMessage();

        const itemList = this.createElement('section', 'cart-items');
        for (const item of this.cart.items) itemList.append(this.buildItem(item));
        itemList.append(this.createButton('link-button', 'Empty bag', () => this.clearCart()));

        const layout = this.createElement('div', 'cart-layout');
        layout.append(itemList, this.buildSummary());
        this.cartView.append(layout);

        if (this.pendingMessage) this.disableCart();
        else this.restoreFocus();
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
            this.buildSummaryRow('Subtotal', this.createElement('strong', '', this.currency.format(this.cart.total))),
            this.buildSummaryRow('Shipping', this.createElement('span', '', 'Calculated at checkout')),
            this.createButton('btn pill-button checkout-button', 'Checkout', () => this.checkout())
        );
        return summary;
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

        this.checkoutMessage = '';
        this.placingOrder = true;
        await this.runCartRequest(
            'Placing your order…',
            () => axios.post(`${config.baseUrl}/orders`, undefined, {
                headers: userService.getHeader(),
                timeout: 15000
            }),
            response => {
                if (response.status !== 201 || !Number.isInteger(response.data?.orderId) ||
                    response.data.orderId <= 0) throw new Error('Missing order confirmation.');

                this.setCart({ items: {}, total: 0 });
                this.checkoutMessage = `Order #${response.data.orderId} placed.`;
            },
            async error => {
                const status = error.response?.status;
                if (status === 400)
                {
                    this.checkoutMessage = 'Checkout was rejected. Check your shipping address and reload your bag.';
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
                this.checkoutMessage = '';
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

        const count = this.cart.items.reduce((total, item) => total + item.quantity, 0);
        badge.textContent = count || '';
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
