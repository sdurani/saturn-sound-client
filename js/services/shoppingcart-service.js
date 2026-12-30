let cartService;
const maxCartQuantity = 2147483647;

class ShoppingCartService {
    cart = { items: [], total: 0 };
    cartSession = null;
    cartView = null;
    cartReady = false;
    pendingMessage = '';
    checkoutMessage = '';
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
        this.renderCart();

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
            'Adding to cart…',
            () => axios.post(`${config.baseUrl}/cart/products/${productId}`, undefined, { headers: userService.getHeader() }),
            response => {
                this.checkoutMessage = '';
                this.setCart(response.data);
                this.showAdded(button);
            },
            () => {
                this.setAddButton(button, 'Add to cart');
                templateBuilder.append('error', { error: 'Add to cart failed.' }, 'errors');
            }
        );
    }

    setAddButton(button, text)
    {
        clearTimeout(button.addedTimer);
        button.textContent = text;
        button.disabled = false;
        button.classList.remove('added');
    }

    showAdded(button)
    {
        this.setAddButton(button, 'Added to cart ✓');
        button.classList.add('added');
        button.addedTimer = setTimeout(() => this.setAddButton(button, 'Add to cart'), 2000);
    }

    updateQuantity(productId, quantity)
    {
        this.syncSession();
        if (!this.cartReady || !Number.isInteger(quantity) || quantity < 1 || quantity > maxCartQuantity) return;

        const url = `${config.baseUrl}/cart/products/${productId}`;
        return this.runCartRequest(
            'Updating quantity…',
            () => axios.put(url, { quantity }, { headers: userService.getHeader() }),
            response => this.setCart(response.data),
            () => templateBuilder.append('error', { error: 'Quantity update failed. Try again.' }, 'errors')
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
            'Loading cart…',
            () => this.getCart(),
            response => this.setCart(response.data),
            () => {
                this.cartReady = false;
                templateBuilder.append('error', { error: 'Load cart failed.' }, 'errors');
            }
        );
    }

    loadCartPage()
    {
        this.syncSession();
        if (!userService.isLoggedIn()) return;

        const main = document.getElementById('main');
        const spacer = document.createElement('div');
        spacer.className = 'filter-box';

        const content = document.createElement('div');
        content.id = 'content';
        content.className = 'content-form';
        this.cartView = content;

        main.replaceChildren(spacer, content);
        if (this.pendingMessage) this.renderCart();
        else return this.loadCart();
    }

    renderCart()
    {
        if (!this.cartView?.isConnected || !userService.isLoggedIn() ||
            this.cartSession !== userService.getCurrentUser()) return;

        const header = document.createElement('div');
        header.className = 'cart-header';

        const heading = document.createElement('h1');
        heading.textContent = 'Cart';
        header.appendChild(heading);

        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'btn btn-danger';
        clear.textContent = 'Clear';
        clear.addEventListener('click', () => this.clearCart());

        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        status.textContent = [this.checkoutMessage, this.pendingMessage].filter(Boolean).join(' ');

        this.cartView.replaceChildren(header, status);

        if (!this.cartReady)
        {
            if (!this.pendingMessage)
            {
                status.textContent = [this.checkoutMessage, 'Could not load your cart.'].filter(Boolean).join(' ');
                const retry = document.createElement('button');
                retry.type = 'button';
                retry.className = 'btn btn-outline-secondary';
                retry.textContent = 'Retry loading cart';
                retry.addEventListener('click', () => this.loadCart());
                this.cartView.appendChild(retry);
            }
            return;
        }

        if (!this.cart.items.length)
        {
            const empty = document.createElement('p');
            empty.textContent = 'Your cart is empty.';
            this.cartView.appendChild(empty);
            return;
        }

        clear.disabled = Boolean(this.pendingMessage);
        header.appendChild(clear);

        const layout = document.createElement('div');
        layout.className = 'cart-layout';

        const itemList = document.createElement('section');
        itemList.className = 'cart-item-list';
        itemList.setAttribute('aria-label', 'Items in your cart');
        for (const item of this.cart.items) this.buildItem(item, itemList);

        const summary = document.createElement('aside');
        summary.className = 'order-summary';
        summary.setAttribute('aria-labelledby', 'order-summary-heading');

        const summaryHeading = document.createElement('h2');
        summaryHeading.id = 'order-summary-heading';
        summaryHeading.textContent = 'Order summary';

        const total = document.createElement('p');
        total.className = 'cart-total';
        total.textContent = `Subtotal: ${this.currency.format(this.cart.total)}`;

        const shipping = document.createElement('p');
        shipping.className = 'summary-row';
        const shippingLabel = document.createElement('span');
        shippingLabel.textContent = 'Shipping';
        const shippingValue = document.createElement('span');
        shippingValue.className = 'summary-shipping';
        shippingValue.textContent = 'Calculated at checkout';
        shipping.append(shippingLabel, shippingValue);

        const checkout = document.createElement('button');
        checkout.type = 'button';
        checkout.className = 'btn btn-primary';
        checkout.textContent = 'Checkout';
        checkout.disabled = Boolean(this.pendingMessage);
        checkout.addEventListener('click', () => this.checkout());
        summary.append(summaryHeading, total, shipping, checkout);
        layout.append(itemList, summary);
        this.cartView.appendChild(layout);
    }

    async checkout()
    {
        const session = this.syncSession();
        if (!this.cartReady || !this.cart.items.length || this.pendingMessage) return;

        this.checkoutMessage = '';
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
                    this.checkoutMessage = 'Checkout was rejected. Review your shipping profile and reload your cart.';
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
                            templateBuilder.append('error', { error: 'Load cart failed.' }, 'errors');
                        }
                    }
                }
            }
        );
    }

    clearCart()
    {
        return this.runCartRequest(
            'Clearing cart…',
            () => axios.delete(`${config.baseUrl}/cart`, { headers: userService.getHeader() }),
            response => {
                this.checkoutMessage = '';
                this.setCart(response.data);
            },
            () => templateBuilder.append('error', { error: 'Empty cart failed.' }, 'errors')
        );
    }

    updateCartDisplay()
    {
        const badge = document.getElementById('cart-items');
        if (!badge) return;

        const count = this.cart.items.reduce((total, item) => total + item.quantity, 0);
        badge.textContent = count ? `(${count})` : '';
    }

    buildQuantityForm(item)
    {
        const productId = item.product.productId;
        const disabled = !this.cartReady || Boolean(this.pendingMessage);
        const form = document.createElement('form');
        form.className = 'd-flex flex-wrap align-items-center gap-2 my-2';

        const label = document.createElement('label');
        label.textContent = 'Quantity';
        label.htmlFor = `cart-quantity-${productId}`;

        const input = document.createElement('input');
        input.id = label.htmlFor;
        input.type = 'number';
        input.min = '1';
        input.max = String(maxCartQuantity);
        input.step = '1';
        input.required = true;
        input.value = item.quantity;
        input.disabled = disabled;
        input.className = 'form-control form-control-sm w-auto';
        input.setAttribute('aria-label', `Quantity for ${item.product.name}`);

        const save = document.createElement('button');
        save.type = 'submit';
        save.className = 'btn btn-outline-primary btn-sm';
        save.textContent = 'Update';
        save.disabled = disabled;

        form.addEventListener('submit', event => {
            event.preventDefault();
            this.updateQuantity(productId, input.valueAsNumber);
        });
        form.append(label, input, save);
        return form;
    }

    buildItem(item, parent)
    {
        let outerDiv = document.createElement("div");
        outerDiv.classList.add("cart-item");

        let div = document.createElement("div");
        outerDiv.appendChild(div);
        let h4 = document.createElement("h4")
        h4.innerText = item.product.name;
        div.appendChild(h4);

        let photoDiv = document.createElement("div");
        photoDiv.classList.add("photo")
        let img = document.createElement("img");
        img.alt = item.product.name;
        photoDiv.appendChild(img);
        productService.loadCover(img, item.product.imageUrl);
        let priceH4 = document.createElement("h4");
        priceH4.classList.add("price");
        priceH4.innerText = this.currency.format(item.product.price);
        photoDiv.appendChild(priceH4);
        outerDiv.appendChild(photoDiv);

        let descriptionDiv = document.createElement("div");
        descriptionDiv.innerText = item.product.description;
        outerDiv.appendChild(descriptionDiv);

        const unitPriceLabel = document.createElement('p');
        unitPriceLabel.textContent = `${item.quantity} × ${this.currency.format(item.product.price)}`;
        outerDiv.append(this.buildQuantityForm(item), unitPriceLabel);
        parent.appendChild(outerDiv);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    cartService = new ShoppingCartService();
    if (userService.isLoggedIn()) cartService.loadCart();
});
